export const dinero = (valor) =>
  `$${Number(valor || 0)
    .toFixed(2)
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;

export const esDomicilio = (order) => order?.fulfillmentType === "delivery";

export const textoEntrega = (order) =>
  esDomicilio(order) ? "A domicilio" : "Recoger";

export const iconoEntrega = (order) =>
  esDomicilio(order) ? "bicycle" : "bag-handle";

export const totalArticulos = (order) =>
  (order?.items || []).reduce((suma, i) => suma + (Number(i.quantity) || 0), 0);

export const textoArticulos = (order) => {
  const n = totalArticulos(order);
  return `${n} ${n === 1 ? "artículo" : "artículos"}`;
};

export const haceCuanto = (fecha) => {
  const minutos = Math.floor((Date.now() - new Date(fecha).getTime()) / 60000);
  if (!Number.isFinite(minutos)) return "";
  if (minutos < 1) return "Ahora";
  if (minutos < 60) return `Hace ${minutos} min`;
  const horas = Math.floor(minutos / 60);
  if (horas < 24) return `Hace ${horas} h`;
  const dias = Math.floor(horas / 24);
  return `Hace ${dias} ${dias === 1 ? "día" : "días"}`;
};
