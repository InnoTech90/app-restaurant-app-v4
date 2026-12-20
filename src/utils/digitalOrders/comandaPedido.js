import { textoEntrega } from "./formato";

/**
 * Un pedido en línea se cobra como una mesa: se abre una COMANDA sin mesa que
 * guarda el pedido original en PEDIDO_DIGITAL (cliente, entrega, artículos).
 */

/** Pedido guardado en la comanda, o null si es una comanda de mesa. */
export const pedidoDeComanda = (comanda) => {
  if (!comanda?.PEDIDO_DIGITAL) return null;
  try {
    return JSON.parse(comanda.PEDIDO_DIGITAL);
  } catch {
    return null;
  }
};

/** Ocupa el lugar de la mesa en pantallas y tickets. */
export const mesaDePedido = (pedido) =>
  pedido && {
    NOMBRE: pedido.customerName,
    PEDIDO_EN_LINEA: true,
    ENTREGA: textoEntrega(pedido),
  };

export const clienteDePedido = (pedido) =>
  pedido && {
    NOMBRE: pedido.customerName,
    TELEFONO: pedido.customerPhone,
    DIRECCION: pedido.deliveryAddress,
  };

/** Nota con la que la venta llega al panel: ahí no viaja el cliente del pedido. */
export const notaDeVenta = (pedido, nota) =>
  [
    "Pedido en línea",
    pedido.customerName && `Cliente: ${pedido.customerName}`,
    pedido.customerPhone && `Tel: ${pedido.customerPhone}`,
    textoEntrega(pedido),
    pedido.deliveryAddress && `Dir: ${pedido.deliveryAddress}`,
    nota?.trim() && `Nota: ${nota.trim()}`,
  ]
    .filter(Boolean)
    .join(" · ");

/** Artículos que la tablet aún no descarga: usan el nombre que trae el pedido. */
export const conNombresDelPedido = (articulos, pedido) => {
  if (!pedido) return articulos;
  const nombres = new Map(
    (pedido.items || []).map((i) => [String(i.articleId), i.articleName]),
  );
  return articulos.map((renglon) =>
    renglon.articulo
      ? renglon
      : {
          ...renglon,
          articulo: { NOMBRE: nombres.get(String(renglon.ID_ARTICULO)) },
        },
  );
};
