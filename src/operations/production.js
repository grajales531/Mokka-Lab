export const PRODUCTION_TASK_LABELS = Object.freeze({
  QUEUED: "En cola",
  IN_PROGRESS: "En preparación",
  BLOCKED: "Bloqueada",
  COMPLETED: "Terminada",
  CANCELLED: "Cancelada",
});

const TASK_ALIASES = Object.freeze({
  QUEUED: "QUEUED",
  IN_PROGRESS: "IN_PROGRESS",
  BLOCKED: "BLOCKED",
  COMPLETED: "COMPLETED",
  CANCELLED: "CANCELLED",
  "En cola": "QUEUED",
  "En preparación": "IN_PROGRESS",
  Bloqueada: "BLOCKED",
  Terminada: "COMPLETED",
  Cancelada: "CANCELLED",
});

const TASK_TRANSITIONS = Object.freeze({
  QUEUED: Object.freeze(["IN_PROGRESS", "BLOCKED", "CANCELLED"]),
  IN_PROGRESS: Object.freeze(["COMPLETED", "BLOCKED", "CANCELLED"]),
  BLOCKED: Object.freeze(["IN_PROGRESS", "CANCELLED"]),
  COMPLETED: Object.freeze(["IN_PROGRESS"]),
  CANCELLED: Object.freeze([]),
});

export function normalizeProductionTaskStatus(value) {
  return TASK_ALIASES[String(value || "").trim()] || null;
}

export function canTransitionProductionTask(from, to) {
  return Boolean(TASK_TRANSITIONS[from]?.includes(to));
}

export function productionTaskStatusLabel(status) {
  return PRODUCTION_TASK_LABELS[status] || status;
}

export function validateProductionIssue(input = {}) {
  const allowedTypes = new Set(["OUT_OF_STOCK", "SUBSTITUTION", "REMAKE", "QUALITY"]);
  const type = String(input.tipo || input.type || "").trim().toUpperCase();
  const description = String(input.descripcion || input.description || "").trim();
  const substitution = String(input.sustitucion || input.substitution || "").trim();
  const priceAdjustment = Number(input.ajustePrecio ?? input.priceAdjustment ?? 0);
  if (!allowedTypes.has(type)) throw new RangeError("El tipo de incidencia no es válido.");
  if (description.length < 5 || description.length > 500) throw new RangeError("Describe la incidencia entre 5 y 500 caracteres.");
  if (type === "SUBSTITUTION" && substitution.length < 2) throw new RangeError("Indica la sustitución propuesta.");
  if (!Number.isFinite(priceAdjustment) || Math.abs(priceAdjustment) > 10000) throw new RangeError("El ajuste de precio no es válido.");
  return { type, description, substitution: substitution || null, priceAdjustment: Number(priceAdjustment.toFixed(2)) };
}
