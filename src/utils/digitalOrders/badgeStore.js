import { useEffect, useState } from "react";
import { DeviceEventEmitter } from "react-native";
import { integracionPedidosEnLinea } from "../../screens/(auth)/PedidoEnLinea/integracion";

/**
 * Estado compartido de los pedidos en línea sin atender. Lo alimentan el
 * socket, las push y una consulta de respaldo; lo leen la campana del
 * encabezado, el menú lateral y la alerta de pedido nuevo.
 */
export const DIGITAL_ORDERS_BADGE_EVENT = "digital-orders-badge-changed";
export const DIGITAL_ORDERS_CAPABILITY_EVENT =
  "digital-orders-capability-changed";

const ESTADO_INICIAL = { recibe: false, pendientes: [], porAvisar: [] };

let estado = ESTADO_INICIAL;
// Pedidos que ya dispararon la alerta: no se vuelven a anunciar.
let avisados = new Set();
// Sube con cada cambio en vivo: una consulta que empezó antes ya es vieja.
let version = 0;
let consulta = null;

const publicar = (cambios) => {
  estado = { ...estado, ...cambios };
  DeviceEventEmitter.emit(DIGITAL_ORDERS_BADGE_EVENT, estado);
};

const encolarNuevos = (pendientes) => {
  const ids = new Set(pendientes.map((p) => p.id));
  const nuevos = pendientes
    .filter((p) => !avisados.has(p.id))
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  nuevos.forEach((p) => avisados.add(p.id));
  return [...estado.porAvisar.filter((p) => ids.has(p.id)), ...nuevos];
};

export function setRecibePedidos(recibe) {
  if (recibe !== estado.recibe) publicar({ recibe });
}

/** Al cerrar sesión o dejar de recibir pedidos. */
export function limpiarPedidosPendientes() {
  avisados = new Set();
  version += 1;
  publicar(ESTADO_INICIAL);
}

/** Pedido recibido por el socket, nuevo o con otro estatus. */
export function aplicarPedido(order) {
  if (!order?.id) return;
  version += 1;
  const otros = estado.pendientes.filter((p) => p.id !== order.id);
  const pendientes = order.status === "pending" ? [order, ...otros] : otros;
  publicar({ pendientes, porAvisar: encolarNuevos(pendientes) });
}

/** Quita el pedido de la alerta; sigue en la campana mientras esté pendiente. */
export function cerrarAvisoPedido(id) {
  publicar({ porAvisar: estado.porAvisar.filter((p) => p.id !== id) });
}

export function cerrarAvisosPedidos() {
  if (estado.porAvisar.length > 0) publicar({ porAvisar: [] });
}

export function notifyDigitalOrdersCapabilityChanged() {
  DeviceEventEmitter.emit(DIGITAL_ORDERS_CAPABILITY_EVENT);
}

const consultarPendientes = async () => {
  for (let intento = 0; intento < 3; intento += 1) {
    const alEmpezar = version;
    const pendientes = await integracionPedidosEnLinea.listar("pending");
    if (!estado.recibe) return;
    if (alEmpezar === version) {
      publicar({ pendientes, porAvisar: encolarNuevos(pendientes) });
      return;
    }
  }
};

export function refreshDigitalOrdersBadge() {
  if (!consulta) {
    consulta = consultarPendientes()
      // Sin internet: se conserva lo que ya se sabía.
      .catch(() => {})
      .finally(() => {
        consulta = null;
      });
  }
  return consulta;
}

export function usePedidosEnLinea() {
  const [valor, setValor] = useState(estado);

  useEffect(() => {
    setValor(estado);
    const sub = DeviceEventEmitter.addListener(
      DIGITAL_ORDERS_BADGE_EVENT,
      setValor,
    );
    return () => sub.remove();
  }, []);

  return valor;
}

export function useDigitalOrdersBadge() {
  return usePedidosEnLinea().pendientes.length;
}
