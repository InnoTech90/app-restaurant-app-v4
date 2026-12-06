// Reglas de los grupos de complementos (GRUPO_COMPLEMENTOS), configuradas en el
// panel del dueño: Requerido, Selección múltiple, Mínimo y Máximo.
//
// - Máximo > 0: tope de porciones del grupo (suma de cantidades). 0/null = sin tope.
// - Requerido: hay que completar el máximo; si no hay máximo, al menos el mínimo (o 1).
// - No requerido con mínimo: se puede omitir, pero si se elige algo debe llegar al mínimo.
// - Sin selección múltiple: solo un complemento distinto del grupo (elegir otro lo reemplaza).

export const MAX_CANTIDAD_COMPLEMENTO = 20;

const esVerdadero = (v) => v === true || Number(v) === 1;

export const reglaGrupo = (grupo) => {
  const min = Math.max(0, Math.floor(Number(grupo?.MIN_SELECCION) || 0));
  const maxRaw = Math.max(0, Math.floor(Number(grupo?.MAX_SELECCION) || 0));
  const max = maxRaw > 0 ? Math.max(maxRaw, min) : null;
  const requerido = esVerdadero(grupo?.REQUERIDO);
  const multiple = esVerdadero(grupo?.MULTIPLE);
  const necesarios = requerido ? (max ?? Math.max(min, 1)) : min;
  return { min, max, requerido, multiple, necesarios };
};

// cantidades: { [uuidComplemento]: cantidad }
export const totalGrupo = (grupo, cantidades) =>
  (grupo?.complementos ?? []).reduce(
    (acc, c) => acc + (Number(cantidades?.[String(c.UUID)]) || 0),
    0,
  );

// Texto corto de la regla: "Obligatorio · elige 12", "Opcional · hasta 3"
export const describirRegla = (grupo) => {
  const { requerido, max, necesarios, min } = reglaGrupo(grupo);
  if (requerido) {
    return `Obligatorio · elige ${necesarios}`;
  }
  if (min > 0 && max) return `Opcional · de ${min} a ${max}`;
  if (min > 0) return `Opcional · mínimo ${min}`;
  if (max) return `Opcional · hasta ${max}`;
  return "Opcional";
};

// Devuelve los grupos que no cumplen su regla (vacío = todo bien).
export const validarComplementos = (grupos, cantidades) => {
  const faltantes = [];
  for (const grupo of grupos ?? []) {
    if (!(grupo?.complementos ?? []).length) continue; // nada que elegir
    const { requerido, necesarios, max } = reglaGrupo(grupo);
    const llevas = totalGrupo(grupo, cantidades);
    const omitido = !requerido && llevas === 0;
    if (!omitido && llevas < necesarios) {
      faltantes.push({ grupo, nombre: grupo.NOMBRE, necesarios, llevas, requerido });
    } else if (max != null && llevas > max) {
      faltantes.push({ grupo, nombre: grupo.NOMBRE, necesarios: max, llevas, requerido, excede: true });
    }
  }
  return faltantes;
};

export const mensajeFaltantes = (faltantes) =>
  faltantes
    .map((f) => {
      if (f.excede) return `• ${f.nombre}: máximo ${f.necesarios} (llevas ${f.llevas}).`;
      const tipo = f.requerido ? "es obligatorio" : "pide un mínimo";
      return `• ${f.nombre} ${tipo}: elige ${f.necesarios} (llevas ${f.llevas}).`;
    })
    .join("\n");

// Convierte la lista [{UUID, cantidad}] de DetalleArticulo en mapa de cantidades.
export const cantidadesDeLista = (lista) =>
  Object.fromEntries(
    (lista ?? [])
      .filter((c) => c?.UUID)
      .map((c) => [String(c.UUID), Number(c.cantidad) || 0]),
  );
