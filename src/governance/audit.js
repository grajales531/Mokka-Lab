export function auditRecord(req, event) {
  const { action, entityType, entityId, reason, metadata, result = "SUCCESS" } = event;
  return {
    actorUserId: event.actorUserId ?? req.session?.userId ?? null,
    actorRole: event.actorRole ?? req.session?.userRole ?? null,
    action,
    entityType,
    entityId: entityId === undefined || entityId === null ? null : String(entityId),
    result,
    reason: reason ? String(reason) : null,
    correlationId: req.correlationId,
    metadata: metadata || undefined,
  };
}

export async function recordAudit(database, req, event) {
  return database.auditEvent.create({ data: auditRecord(req, event) });
}
