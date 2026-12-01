import { enCola } from "../../../utils/http/sincronizarEnSegundoPlano";
import {
  esErrorDeConexion,
  MENSAJE_NO_SE_PUDO_CONECTAR,
  obtenerMensajeErrorRed,
} from "../../../utils/ConeccionAInternet/ConeccionAInternet";
import { deviceApi, getDeviceAuthHeaders } from "../../../utils/http/deviceApi";
import { Database } from "./database";

const ZONA_MEXICO = "America/Mexico_City";

const partesEnZona = (fecha, timeZone) => {
  const partes = {};
  for (const parte of new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(fecha)) {
    if (parte.type !== "literal") partes[parte.type] = parte.value;
  }
  return {
    year: Number(partes.year),
    month: Number(partes.month),
    day: Number(partes.day),
    hour: Number(partes.hour) % 24,
    minute: Number(partes.minute),
    second: Number(partes.second),
  };
};

/** Día elegido en Ciudad de México, a las 00:00:00.000Z. */
const expenseDateCiudadDeMexico = (fecha) => {
  const ahora = new Date();
  const origen = fecha ? new Date(fecha) : ahora;
  const base = Number.isNaN(origen.getTime()) ? ahora : origen;
  const dia = partesEnZona(base, ZONA_MEXICO);
  const y = String(dia.year).padStart(4, "0");
  const m = String(dia.month).padStart(2, "0");
  const d = String(dia.day).padStart(2, "0");
  return `${y}-${m}-${d}T00:00:00.000Z`;
};

const mensajeErrorApi = (error) => {
  const message = error?.response?.data?.message;
  if (Array.isArray(message)) return message.filter(Boolean).join("\n");
  if (typeof message === "string" && message.trim()) return message;
  return null;
};

export class integracionGastos {
  /**
   * Sube al servidor todos los REGISTRO_GASTO con SINCRONIZADO = 0.
   * Flujo:
   *  1. Obtiene los headers de autenticación (deviceKey / qrCode).
   *  2. Obtiene los registros pendientes con sus UUIDs de categoría y concepto.
   *  3. Mapea al formato del endpoint /devices/synchronize-expenses.
   *  4. Hace POST con el array de records.
   *  5. Marca los registros enviados como SINCRONIZADO = 1 en la BD local.
   *
   * @returns {{ sincronizados: number }}
   */
  static sincronizarGastos = async () => {
    const headers = await getDeviceAuthHeaders();

    let pendientes = await Database.getRegistrosPendientes();
    if (pendientes.length === 0) {
      return { sincronizados: 0 };
    }

    // Si en el panel movieron un concepto a otro grupo, la tablet aún tiene el
    // grupo viejo y el servidor descartaría el gasto: primero se baja el catálogo.
    try {
      await integracionGastos.actualizarCatalogo();
      pendientes = await Database.getRegistrosPendientes();
    } catch (e) {
      // Sin catálogo nuevo se intenta con el que hay.
    }

    const records = pendientes.map((r) => ({
      expenseGroupId: r.GRUPO_UUID,
      expenseConceptId: r.CONCEPTO_UUID,
      // formatea el monto a 2 decimales como string, p.ej. "123.40" y tipo numérico en la API
      amount: parseFloat(parseFloat(r.MONTO).toFixed(2)),
      description: r.NOTA ?? "",
      expenseDate: expenseDateCiudadDeMexico(r.FECHA),
    }));

    let respuesta = null;
    try {
      respuesta = await deviceApi.post(
        "/devices/synchronize-expenses",
        { records },
        { headers },
      );
    } catch (error) {
      if (esErrorDeConexion(error)) {
        throw new Error(obtenerMensajeErrorRed(error, MENSAJE_NO_SE_PUDO_CONECTAR));
      }
      const detalle = mensajeErrorApi(error);
      if (detalle && /No valid expense records|do not match/i.test(detalle)) {
        throw new Error(
          `${pendientes.length} gasto(s) tienen un concepto que ya no existe o se movió en el panel. Edítalos, elige otro concepto y vuelve a sincronizar.`,
        );
      }
      if (detalle) throw new Error(detalle);
      throw new Error(error?.message || MENSAJE_NO_SE_PUDO_CONECTAR);
    }

    // El servidor descarta los gastos cuyo grupo/concepto ya no existe en la
    // sucursal (p. ej. se borró o se movió en el panel). Antes se marcaban como
    // enviados y se perdían sin aviso: ahora se quedan pendientes.
    const descartados = new Set(
      (respuesta?.data?.data?.discardedRecords ?? [])
        .map((d) => Number(d?.index))
        .filter((i) => Number.isInteger(i)),
    );
    const ids = pendientes
      .filter((_, i) => !descartados.has(i))
      .map((r) => r.ID);
    await Database.marcarRegistrosSincronizados(ids);

    return { sincronizados: ids.length, descartados: descartados.size };
  };

  /**
   * Descarga grupos y conceptos desde /devices/expenses-groups-concepts
   * y actualiza CATEGORIA_GASTO y CONCEPTO_GASTO con el arreglo `data`.
   */
  static actualizarCatalogo = async () => {
    const headers = await getDeviceAuthHeaders();
    const response = await deviceApi.get("/devices/expenses-groups-concepts", {
      headers,
    });

    const catalogo = response?.data?.data;
    if (!Array.isArray(catalogo)) {
      throw new Error("La respuesta no incluye el catálogo de gastos.");
    }

    return Database.guardarCatalogo(catalogo);
  };
}

// Una sincronización a la vez por módulo (botón manual + subida automática).
integracionGastos.sincronizarGastos = enCola("gastos", integracionGastos.sincronizarGastos);
