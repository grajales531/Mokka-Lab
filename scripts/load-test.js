import assert from "node:assert/strict";

process.env.PORT = "0";
const { startServer, stopServer } = await import("../server.js");

const total = Math.max(20, Number(process.env.LOAD_REQUESTS || 240));
const concurrency = Math.max(1, Math.min(100, Number(process.env.LOAD_CONCURRENCY || 20)));
const p95LimitMs = Math.max(50, Number(process.env.LOAD_P95_LIMIT_MS || 1000));
const paths = ["/api/salud", "/api/sucursales", "/api/productos"];
const durations = [];
const failures = [];
let cursor = 0;
let server;

try {
  server = await startServer();
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;
  async function worker() {
    while (true) {
      const index = cursor; cursor += 1; if (index >= total) return;
      const started = performance.now();
      try {
        const response = await fetch(`${baseUrl}${paths[index % paths.length]}`, { headers: { Accept: "application/json" } });
        await response.arrayBuffer();
        if (!response.ok) failures.push({ index, path: paths[index % paths.length], status: response.status });
      } catch (error) { failures.push({ index, path: paths[index % paths.length], error: error.message }); }
      durations.push(performance.now() - started);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  durations.sort((a,b)=>a-b);
  const percentile = (value) => Number(durations[Math.min(durations.length-1,Math.ceil(durations.length*value)-1)].toFixed(2));
  const result = { total, concurrency, failures: failures.length, p50Ms: percentile(.5), p95Ms: percentile(.95), p99Ms: percentile(.99), maxMs: Number(durations.at(-1).toFixed(2)) };
  console.log(JSON.stringify(result));
  assert.equal(failures.length, 0, `Fallaron solicitudes: ${JSON.stringify(failures.slice(0,5))}`);
  assert.ok(result.p95Ms <= p95LimitMs, `p95 ${result.p95Ms}ms supera el límite ${p95LimitMs}ms`);
} finally {
  if (server) await stopServer();
}
