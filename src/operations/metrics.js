import { createHash, timingSafeEqual } from "node:crypto";

export function createOperationalMetrics(now = new Date()) {
  return { startedAt: now, requests: 0, errors: 0, totalDurationMs: 0, status: { "2xx": 0, "3xx": 0, "4xx": 0, "5xx": 0 } };
}

export function requestMetricsMiddleware(metrics, { logMode = "errors", logger = console } = {}) {
  return (req, res, next) => {
    const started = process.hrtime.bigint();
    res.once("finish", () => {
      const durationMs = Number(process.hrtime.bigint() - started) / 1e6;
      metrics.requests += 1;
      metrics.totalDurationMs += durationMs;
      const statusGroup = `${Math.floor(res.statusCode / 100)}xx`;
      metrics.status[statusGroup] = (metrics.status[statusGroup] || 0) + 1;
      if (res.statusCode >= 500) metrics.errors += 1;
      if (logMode === "all" || (logMode === "errors" && res.statusCode >= 500)) {
        logger.info?.(JSON.stringify({
          type: "http_request",
          correlationId: req.correlationId,
          method: req.method,
          path: req.path.replace(/\d+/g, ":id"),
          status: res.statusCode,
          durationMs: Number(durationMs.toFixed(2)),
          at: new Date().toISOString(),
        }));
      }
    });
    next();
  };
}

function sameSecret(actual, expected) {
  const actualHash = createHash("sha256").update(actual).digest();
  const expectedHash = createHash("sha256").update(expected).digest();
  return timingSafeEqual(actualHash, expectedHash);
}

export function monitoringTokenGuard(token) {
  const expected = String(token || "");
  return (req, res, next) => {
    if (!expected) return res.status(404).json({ error: "Ruta no encontrada." });
    const authorization = String(req.get("Authorization") || "");
    const supplied = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    if (!sameSecret(supplied, expected)) return res.status(401).set("WWW-Authenticate", "Bearer").json({ error: "Token de monitoreo requerido." });
    return next();
  };
}

export function prometheusMetrics(metrics, now = new Date()) {
  const uptimeSeconds = Math.max(0, (now.getTime() - metrics.startedAt.getTime()) / 1000);
  const averageMs = metrics.requests ? metrics.totalDurationMs / metrics.requests : 0;
  return [
    "# HELP mokkalab_up Indica que el proceso de MokaLab está activo.",
    "# TYPE mokkalab_up gauge",
    "mokkalab_up 1",
    "# HELP mokkalab_uptime_seconds Segundos desde el arranque del proceso.",
    "# TYPE mokkalab_uptime_seconds gauge",
    `mokkalab_uptime_seconds ${uptimeSeconds.toFixed(3)}`,
    "# HELP mokkalab_http_requests_total Solicitudes HTTP procesadas por clase de estado.",
    "# TYPE mokkalab_http_requests_total counter",
    ...Object.entries(metrics.status).map(([status, count]) => `mokkalab_http_requests_total{status_class="${status}"} ${count}`),
    "# HELP mokkalab_http_errors_5xx_total Respuestas HTTP 5xx.",
    "# TYPE mokkalab_http_errors_5xx_total counter",
    `mokkalab_http_errors_5xx_total ${metrics.errors}`,
    "# HELP mokkalab_http_duration_average_ms Duración media de las solicitudes en milisegundos.",
    "# TYPE mokkalab_http_duration_average_ms gauge",
    `mokkalab_http_duration_average_ms ${averageMs.toFixed(3)}`,
    "# HELP mokkalab_process_resident_memory_bytes Memoria residente del proceso.",
    "# TYPE mokkalab_process_resident_memory_bytes gauge",
    `mokkalab_process_resident_memory_bytes ${process.memoryUsage().rss}`,
    "",
  ].join("\n");
}
