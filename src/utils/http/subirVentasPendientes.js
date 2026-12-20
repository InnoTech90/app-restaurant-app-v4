// Subida automática de ventas (pagadas y canceladas).
//
// Las ventas se guardan primero en la tablet. En cuanto hay internet se suben solas:
//  - al cobrar o cancelar (si hay conexión en ese momento),
//  - al recuperar la conexión (NetInfo),
//  - al volver a abrir la app y cada minuto mientras queden pendientes
//    (por si el servidor no respondía cuando volvió la red).
// El botón "Sincronizar" de Ventas sigue disponible para forzarlo.
import NetInfo from "@react-native-community/netinfo";
import { AppState, DeviceEventEmitter } from "react-native";
import VentasDatabase from "../../screens/(auth)/Ventas/database";
import { integracionVentas } from "../../screens/(auth)/Ventas/integracion";
import {
  esErrorDeConexion,
  verificarConexionInternet,
} from "../ConeccionAInternet/ConeccionAInternet";
import { SINCRONIZACION_AUTOMATICA_EVENT } from "./sincronizarEnSegundoPlano";

const INTERVALO_REINTENTO_MS = 60 * 1000;

let enCurso = null;

/**
 * Sube todas las ventas pendientes si hay internet. Nunca lanza error ni muestra
 * avisos: lo que no suba queda pendiente para el siguiente intento.
 * Devuelve cuántas se subieron (0 si no había nada o no hubo conexión).
 */
export const subirVentasPendientes = () => {
  // Si ya hay una subida corriendo, se reutiliza en lugar de encimar otra
  if (enCurso) return enCurso;
  enCurso = (async () => {
    try {
      if (!(await verificarConexionInternet())) return 0;
      const ids = await VentasDatabase.getIdsVentasPendientes();
      if (ids.length === 0) return 0;
      const resultado = await integracionVentas.sincronizarVentas(ids, {
        devolverVentas: false,
      });
      if (resultado?.sincronizadas > 0) {
        DeviceEventEmitter.emit(SINCRONIZACION_AUTOMATICA_EVENT, {
          modulo: "ventas",
          resultado,
        });
      }
      return resultado?.sincronizadas ?? 0;
    } catch (error) {
      if (!esErrorDeConexion(error)) {
        console.warn("Subida automática de ventas falló:", error?.message ?? error);
      }
      return 0;
    } finally {
      enCurso = null;
    }
  })();
  return enCurso;
};

/**
 * Empieza a vigilar la conexión. Se llama una vez con la sesión iniciada;
 * devuelve la función que la detiene (al cerrar sesión).
 */
export const iniciarSubidaAutomaticaVentas = () => {
  let conectado = null;

  const subNet = NetInfo.addEventListener((estado) => {
    const ahora = estado.isConnected === true && estado.isInternetReachable !== false;
    // Solo al pasar de sin conexión a con conexión (y la primera lectura)
    if (ahora && conectado !== true) subirVentasPendientes();
    conectado = ahora;
  });

  const subApp = AppState.addEventListener("change", (estado) => {
    if (estado === "active") subirVentasPendientes();
  });

  const intervalo = setInterval(subirVentasPendientes, INTERVALO_REINTENTO_MS);

  return () => {
    subNet();
    subApp.remove();
    clearInterval(intervalo);
  };
};
