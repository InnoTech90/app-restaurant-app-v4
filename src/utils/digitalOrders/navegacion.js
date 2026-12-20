/** Abre la lista de pedidos, también desde la comanda de uno de ellos. */
export const irAPedidosEnLinea = (router, segments) => {
  if (segments.includes("PedidoEnLinea")) router.dismissTo("/PedidoEnLinea");
  else router.navigate("/PedidoEnLinea");
};
