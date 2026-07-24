import assert from "node:assert/strict";

export async function verifyPlatform({ baseUrl, session, monitoringToken }) {
  const homeResponse = await fetch(baseUrl);
  assert.equal(homeResponse.status, 200);
  assert.match(homeResponse.headers.get("content-security-policy") || "", /script-src-attr 'none'/);
  assert.equal(homeResponse.headers.get("x-content-type-options"), "nosniff");
  assert.equal(homeResponse.headers.get("cross-origin-opener-policy"), "same-origin-allow-popups");

  const health = await session.request("/api/salud");
  assert.equal(health.baseDeDatos, "postgresql");
  const versionedHealth = await session.request("/api/v1/salud");
  assert.equal(versionedHealth.baseDeDatos, "postgresql");
  const liveness = await session.request("/api/salud/vivo");
  assert.equal(liveness.proceso, "activo");
  await session.request("/api/metricas", { expected: 401 });
  const metricsResponse = await fetch(`${baseUrl}/api/metricas`, { headers: { Authorization: `Bearer ${monitoringToken}` } });
  assert.equal(metricsResponse.status, 200);
  assert.match(await metricsResponse.text(), /mokkalab_http_requests_total/);
  const apiIndex = await session.request("/api/v1");
  assert.equal(apiIndex.version, "1");
  const openapi = await session.request("/api/v1/openapi.json");
  assert.equal(openapi.openapi, "3.1.0");
  assert.ok(Object.keys(openapi.paths).length >= 100, "OpenAPI debe inventariar las rutas versionadas.");
}
