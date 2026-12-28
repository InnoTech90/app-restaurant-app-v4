import PedidoEnLineaDatabase from "./database";
import { integracionPedidosEnLinea } from "./integracion";

// El servidor no deja saltarse pasos.
const SIGUIENTE = { pending: "preparing", preparing: "ready", ready: "completed" };

const enCurso = new Map();

const avanzarHastaCompletado = async (id) => {
  let pedido = await integracionPedidosEnLinea.detalle(id);
  while (SIGUIENTE[pedido?.status]) {
    pedido = await integracionPedidosEnLinea.actualizarEstatus(
      id,
      SIGUIENTE[pedido.status],
    );
  }
  return pedido;
};

/** Marca como completado en el servidor un pedido ya cobrado. */
export const completarPedido = (id) => {
  if (!enCurso.has(id)) {
    enCurso.set(
      id,
      avanzarHastaCompletado(id).finally(() => enCurso.delete(id)),
    );
  }
  return enCurso.get(id);
};

/** Cancela el pedido en el servidor; falla si ya se completó. */
export const cancelarPedido = async (id) => {
  const pedido = await integracionPedidosEnLinea.detalle(id);
  if (!pedido || pedido.status === "cancelled") return;
  if (pedido.status === "completed") {
    throw new Error("Este pedido ya se cobró en otro dispositivo.");
  }
  await integracionPedidosEnLinea.actualizarEstatus(id, "cancelled");
};

/**
 * Quita la comanda abierta de un pedido que ya no está en curso: se cobró o se
 * canceló en otro lado, o ya no existe en el servidor.
 */
const descartarSiYaSeAtendio = async (comanda) => {
  const pedido = await integracionPedidosEnLinea.detalle(
    comanda.ID_PEDIDO_DIGITAL,
  );
  if (!pedido || ["completed", "cancelled"].includes(pedido.status)) {
    await PedidoEnLineaDatabase.descartarComanda(comanda.ID);
  }
};

/**
 * Revisa las comandas abiertas de pedidos en línea sin tener que entrar a esa
 * pantalla. Se llama antes de avisar de "comandas abiertas". Sin internet no
 * cambia nada.
 */
export const descartarComandasAtendidas = async () => {
  const comandas = await PedidoEnLineaDatabase.getComandas();
  await Promise.all(
    comandas
      .filter((comanda) => Number(comanda.ACTIVO) === 1)
      .map((comanda) =>
        descartarSiYaSeAtendio(comanda).catch((error) =>
          console.warn("Pedido en línea sin revisar:", error?.message),
        ),
      ),
  );
};

/**
 * Pone de acuerdo las comandas de este dispositivo con los pedidos activos del
 * servidor: completa los que se cobraron sin internet y quita las comandas de
 * los que se cobraron o cancelaron en otro dispositivo.
 * @returns {Promise<{ comandas: Map<string, object>, completados: Set<string> }>}
 */
export const conciliarPedidos = async (activos) => {
  const ids = new Set(activos.map((p) => p.id));
  const comandas = new Map();
  const completados = new Set();

  for (const comanda of await PedidoEnLineaDatabase.getComandas([...ids])) {
    const id = comanda.ID_PEDIDO_DIGITAL;
    try {
      if (Number(comanda.ACTIVO) === 0) {
        if (Number(comanda.ESTATUS) === 1) {
          await completarPedido(id);
          completados.add(id);
        }
      } else if (ids.has(id)) {
        comandas.set(id, comanda);
      } else {
        await descartarSiYaSeAtendio(comanda);
      }
    } catch (error) {
      // Se reintenta la próxima vez que se abra la lista.
      console.warn("Pedido en línea sin conciliar:", error?.message);
    }
  }
  return { comandas, completados };
};
