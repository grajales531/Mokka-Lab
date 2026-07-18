const SLA_HOURS = Object.freeze({ LOW: 72, NORMAL: 24, HIGH: 4, URGENT: 2 });

export function supportSlaDueAt(priority, createdAt = new Date()) {
  const hours = SLA_HOURS[priority];
  if (!hours) throw new RangeError("Prioridad de soporte no vÃ¡lida.");
  return new Date(createdAt.getTime() + hours * 60 * 60_000);
}

export function defaultSupportPriority(type) {
  return new Set(["PAYMENT", "DELIVERY", "ORDER_ISSUE"]).has(type) ? "HIGH" : "NORMAL";
}

export function supportSlaState(ticket, now = new Date()) {
  if (new Set(["RESOLVED", "CLOSED"]).has(ticket.status)) return "COMPLETED";
  return new Date(ticket.slaDueAt) < now ? "BREACHED" : "ON_TIME";
}
