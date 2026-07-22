export async function buildOperationalHealth(db, metrics, { now = new Date(), clock = process.hrtime.bigint } = {}) {
  const dbStarted = clock();
  await db.$queryRaw`SELECT 1`;
  const databaseLatencyMs = Number(clock() - dbStarted) / 1e6;
  const staleThreshold = new Date(now.getTime() - 15 * 60_000);
  const [pendingNotifications, failedNotifications, staleNotifications, breachedTickets, openShifts, activePauses, lots, migrations] = await Promise.all([
    db.notificationDelivery.count({ where: { status: "PENDING" } }),
    db.notificationDelivery.count({ where: { status: "FAILED" } }),
    db.notificationDelivery.count({ where: { status: "PROCESSING", lastAttemptAt: { lt: staleThreshold } } }),
    db.supportTicket.count({ where: { status: { notIn: ["RESOLVED", "CLOSED"] }, slaDueAt: { lt: now } } }),
    db.cashShift.count({ where: { status: "OPEN" } }),
    db.operationalPause.count({ where: { endedAt: null, startsAt: { lte: now }, OR: [{ endsAt: null }, { endsAt: { gt: now } }] } }),
    db.inventoryLot.findMany({ select: { quantityOnHand: true, reservedQuantity: true } }),
    db.$queryRaw`SELECT COUNT(*) AS total FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`,
  ]);

  const inventoryExceptions = lots.filter((lot) => Number(lot.quantityOnHand) < 0
    || Number(lot.reservedQuantity) < 0
    || Number(lot.reservedQuantity) > Number(lot.quantityOnHand)).length;
  const alerts = [];
  if (failedNotifications) alerts.push({ nivel: "warning", codigo: "NOTIFICATION_FAILED", cantidad: failedNotifications });
  if (staleNotifications) alerts.push({ nivel: "critical", codigo: "NOTIFICATION_STALE", cantidad: staleNotifications });
  if (breachedTickets) alerts.push({ nivel: "warning", codigo: "SUPPORT_SLA_BREACHED", cantidad: breachedTickets });
  if (inventoryExceptions) alerts.push({ nivel: "critical", codigo: "INVENTORY_INVARIANT", cantidad: inventoryExceptions });
  if (databaseLatencyMs > 250) alerts.push({ nivel: "warning", codigo: "DATABASE_LATENCY", cantidad: Number(databaseLatencyMs.toFixed(2)) });
  const memory = process.memoryUsage();
  return {
    estado: alerts.some((alert) => alert.nivel === "critical") ? "critical" : alerts.length ? "warning" : "ok",
    revisadoEn: now.toISOString(),
    aplicacion: {
      uptimeSegundos: Math.round(process.uptime()),
      solicitudes: metrics.requests,
      errores5xx: metrics.errors,
      promedioMs: metrics.requests ? Number((metrics.totalDurationMs / metrics.requests).toFixed(2)) : 0,
      estadosHttp: metrics.status,
      memoriaMb: Number((memory.rss / 1024 / 1024).toFixed(2)),
    },
    baseDeDatos: { motor: "postgresql", latenciaMs: Number(databaseLatencyMs.toFixed(2)), migracionesAplicadas: Number(migrations[0]?.total || 0) },
    colas: { pendientes: pendingNotifications, fallidas: failedNotifications, bloqueadas: staleNotifications },
    operacion: { ticketsSlaVencido: breachedTickets, turnosCajaAbiertos: openShifts, pausasActivas: activePauses, excepcionesInventario: inventoryExceptions },
    alertas: alerts,
  };
}
