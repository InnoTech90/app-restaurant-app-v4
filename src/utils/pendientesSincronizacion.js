import { Database as ClientesDatabase } from "../screens/(auth)/Clientes/Database";
import { Database as GastosDatabase } from "../screens/(auth)/Gastos/database";
import InventariosDatabase from "../screens/(auth)/Inventarios/database";
import { descartarComandasAtendidas } from "../screens/(auth)/PedidoEnLinea/flujo";
import VentasDatabase from "../screens/(auth)/Ventas/database";
import { withDb } from "./db";

// Con mala señal no se hace esperar al usuario: se cuenta con lo que haya.
const ESPERA_REVISION_PEDIDOS_MS = 5000;

/**
 * Los pedidos en línea cobrados o cancelados en otro lado dejaban su comanda
 * abierta en este dispositivo y contaban como "comandas abiertas" sin que
 * hubiera ninguna mesa ocupada.
 */
const revisarPedidosEnLinea = async () => {
  let espera;
  try {
    await Promise.race([
      descartarComandasAtendidas(),
      new Promise((resolve) => {
        espera = setTimeout(resolve, ESPERA_REVISION_PEDIDOS_MS);
      }),
    ]);
  } catch (error) {
    console.warn("No se revisaron los pedidos en línea:", error?.message);
  } finally {
    clearTimeout(espera);
  }
};

const plural = (cantidad) => (cantidad === 1 ? "" : "s");

/** Mesas y pedidos en línea por separado, para saber dónde buscarlos. */
const textosComandasAbiertas = ({ comandasAbiertas, pedidosEnLinea }) => {
  const textos = [];
  if (comandasAbiertas > 0) {
    textos.push(
      `${comandasAbiertas} comanda${plural(comandasAbiertas)} abierta${plural(comandasAbiertas)} en mesas`,
    );
  }
  if (pedidosEnLinea > 0) {
    textos.push(
      `${pedidosEnLinea} pedido${plural(pedidosEnLinea)} en línea sin cobrar`,
    );
  }
  return textos;
};

export const obtenerPendientesSincronizacion = async () => {
  await revisarPedidosEnLinea();

  const [
    bloqueosVentas,
    gastosPendientes,
    clientesPendientes,
    inventarioPendientes,
    comandasAbiertas,
    cajaAbierta,
    ventasAnteriores,
    cortesPendientes,
  ] = await Promise.all([
    VentasDatabase.getBloqueosCierreSesion(),
    GastosDatabase.getRegistrosPendientes(),
    ClientesDatabase.getClientesPendientes(),
    InventariosDatabase.getCantidadPendientes(),
    withDb("Pendientes.getComandasAbiertas", async (db) => {
      return db.getFirstAsync(
        `SELECT
           COALESCE(SUM(ID_PEDIDO_DIGITAL IS NULL), 0) AS mesas,
           COALESCE(SUM(ID_PEDIDO_DIGITAL IS NOT NULL), 0) AS enLinea
         FROM COMANDA
         WHERE ACTIVO = 1 AND ESTATUS IN (0, 4)`,
      );
    }),
    withDb("Pendientes.getCajaAbierta", async (db) => {
      const row = await db.getFirstAsync(
        `SELECT ID
         FROM HISTORIAL_CAJA
         WHERE ESTATUS = 1
         ORDER BY FECHA DESC
         LIMIT 1`,
      );
      return row ? 1 : 0;
    }),
    withDb("Pendientes.getVentasAnteriores", async (db) => {
      const row = await db.getFirstAsync(
        `SELECT COUNT(*) AS total
         FROM COMANDA
         WHERE ACTIVO = 0
           AND ESTATUS > 0
           AND date(FECHA, 'localtime') < date('now', 'localtime')`,
      );
      return Number(row?.total ?? 0);
    }),
    withDb("Pendientes.getCortesSinSincronizar", async (db) => {
      const row = await db.getFirstAsync(
        `SELECT
           (SELECT COUNT(*) FROM HISTORIAL_CAJA
            WHERE SINCRONIZADO = 0
               OR (ESTATUS = 0 AND CIERRE_SINCRONIZADO = 0)) +
           (SELECT COUNT(*) FROM MOVIMIENTO_CAJA M
            INNER JOIN HISTORIAL_CAJA C ON C.ID = M.ID_CAJA
            WHERE M.SINCRONIZADO = 0) AS total`,
      );
      return Number(row?.total ?? 0);
    }),
  ]);

  return {
    ventas: Number(bloqueosVentas?.sinSincronizar ?? 0),
    ventasPendientes: Number(bloqueosVentas?.pendientes ?? 0),
    gastos: gastosPendientes?.length ?? 0,
    clientes: clientesPendientes?.length ?? 0,
    inventario: Number(inventarioPendientes ?? 0),
    comandasAbiertas: Number(comandasAbiertas?.mesas ?? 0),
    pedidosEnLinea: Number(comandasAbiertas?.enLinea ?? 0),
    cajaAbierta: Number(cajaAbierta ?? 0),
    ventasAnteriores: Number(ventasAnteriores ?? 0),
    cortesPendientes: Number(cortesPendientes ?? 0),
  };
};

export const hayPendientesParaSincronizacionGeneral = (pendientes) =>
  Number(pendientes?.ventas ?? 0) > 0 ||
  Number(pendientes?.ventasPendientes ?? 0) > 0 ||
  Number(pendientes?.gastos ?? 0) > 0 ||
  Number(pendientes?.clientes ?? 0) > 0 ||
  Number(pendientes?.inventario ?? 0) > 0 ||
  Number(pendientes?.comandasAbiertas ?? 0) > 0 ||
  Number(pendientes?.pedidosEnLinea ?? 0) > 0;

export const hayPendientesInicioDeDia = (pendientes) =>
  hayPendientesParaSincronizacionGeneral(pendientes) ||
  Number(pendientes?.cajaAbierta ?? 0) > 0 ||
  Number(pendientes?.ventasAnteriores ?? 0) > 0;

// Al cerrar sesión se borran los datos del dispositivo: nada puede quedar sin subir.
export const hayPendientesCierreSesion = (pendientes) =>
  hayPendientesParaSincronizacionGeneral(pendientes) ||
  Number(pendientes?.cortesPendientes ?? 0) > 0 ||
  Number(pendientes?.cajaAbierta ?? 0) > 0;

export const construirListaPendientes = (pendientes, opciones = {}) => {
  const incluirVentasAnteriores = opciones.incluirVentasAnteriores !== false;
  const partes = [];

  partes.push(...textosComandasAbiertas(pendientes));
  if (pendientes.cajaAbierta > 0) {
    partes.push("caja abierta sin cerrar");
  }
  if (pendientes.ventas > 0) {
    partes.push(
      `${pendientes.ventas} venta${pendientes.ventas === 1 ? "" : "s"} sin sincronizar`,
    );
  }
  if (pendientes.ventasPendientes > 0) {
    partes.push(
      `${pendientes.ventasPendientes} venta${pendientes.ventasPendientes === 1 ? "" : "s"} pendiente${pendientes.ventasPendientes === 1 ? "" : "s"} de pago`,
    );
  }
  if (pendientes.gastos > 0) {
    partes.push(
      `${pendientes.gastos} gasto${pendientes.gastos === 1 ? "" : "s"} sin sincronizar`,
    );
  }
  if (pendientes.clientes > 0) {
    partes.push(
      `${pendientes.clientes} cliente${pendientes.clientes === 1 ? "" : "s"} sin sincronizar`,
    );
  }
  if (pendientes.inventario > 0) {
    partes.push(
      `${pendientes.inventario} movimiento${pendientes.inventario === 1 ? "" : "s"} de inventario sin sincronizar`,
    );
  }
  if (incluirVentasAnteriores && pendientes.ventasAnteriores > 0) {
    partes.push(
      `${pendientes.ventasAnteriores} venta${pendientes.ventasAnteriores === 1 ? "" : "s"} de días anteriores por limpiar`,
    );
  }

  return partes;
};

export const construirMensajeCierreSesion = (pendientes) => {
  const lista = construirListaPendientes(pendientes, {
    incluirVentasAnteriores: false,
  });
  // Con la caja abierta basta con cerrarla: su corte se sube al hacerlo.
  if (pendientes.cortesPendientes > 0 && !(pendientes.cajaAbierta > 0)) {
    lista.push("cortes o movimientos de caja sin sincronizar (entra a Caja)");
  }
  const bullets = lista.map((item) => `• ${item}`).join("\n");
  return `Resuelve lo siguiente antes de cerrar sesión:\n\n${bullets}`;
};

export const construirMensajePendientes = (pendientes) => {
  const partes = [];

  partes.push(...textosComandasAbiertas(pendientes));
  if (pendientes.ventas > 0) {
    partes.push(
      `${pendientes.ventas} venta${pendientes.ventas === 1 ? "" : "s"} sin sincronizar`,
    );
  }
  if (pendientes.ventasPendientes > 0) {
    partes.push(
      `${pendientes.ventasPendientes} venta${pendientes.ventasPendientes === 1 ? "" : "s"} pendiente${pendientes.ventasPendientes === 1 ? "" : "s"}`,
    );
  }
  if (pendientes.gastos > 0) {
    partes.push(
      `${pendientes.gastos} gasto${pendientes.gastos === 1 ? "" : "s"}`,
    );
  }
  if (pendientes.clientes > 0) {
    partes.push(
      `${pendientes.clientes} cliente${pendientes.clientes === 1 ? "" : "s"}`,
    );
  }
  if (pendientes.inventario > 0) {
    partes.push(
      `${pendientes.inventario} movimiento${pendientes.inventario === 1 ? "" : "s"} de inventario`,
    );
  }

  return `Hay datos pendientes de sincronizar: ${partes.join(", ")}. Sincronízalos primero desde sus secciones antes de actualizar toda la data.`;
};
