export const ORDER_STATUS_LABELS = Object.freeze({
  PENDING: "Pendiente",
  PREPARING: "En preparación",
  READY: "Listo para entregar",
  DELIVERED: "Entregado",
  CANCELLED: "Cancelado",
});

export const PAYMENT_STATUS_LABELS = Object.freeze({
  PENDING: "Pendiente",
  PAID: "Pagado",
  PARTIALLY_REFUNDED: "Reembolso parcial",
  REFUNDED: "Reembolsado",
  FAILED: "Fallido",
  CANCELLED: "Cancelado",
});

const ORDER_STATUS_ALIASES = Object.freeze({
  Pendiente: "PENDING",
  "En preparación": "PREPARING",
  "Listo para entregar": "READY",
  Entregado: "DELIVERED",
  Cancelado: "CANCELLED",
  PENDING: "PENDING",
  PREPARING: "PREPARING",
  READY: "READY",
  DELIVERED: "DELIVERED",
  CANCELLED: "CANCELLED",
});

const ORDER_TRANSITIONS = Object.freeze({
  PENDING: Object.freeze(["PREPARING", "CANCELLED"]),
  PREPARING: Object.freeze(["READY", "CANCELLED"]),
  READY: Object.freeze(["DELIVERED", "CANCELLED"]),
  DELIVERED: Object.freeze([]),
  CANCELLED: Object.freeze([]),
});

export function normalizeOrderStatus(value) {
  return ORDER_STATUS_ALIASES[String(value || "").trim()] || null;
}

export function canTransitionOrder(from, to) {
  return Boolean(ORDER_TRANSITIONS[from]?.includes(to));
}

export function orderStatusLabel(status) {
  return ORDER_STATUS_LABELS[status] || status;
}

export function paymentStatusLabel(status) {
  return PAYMENT_STATUS_LABELS[status] || "Pendiente";
}

export function deliveryRequiresPayment(nextStatus) {
  return nextStatus === "DELIVERED";
}
