import assert from "node:assert/strict";

export class ApiSession {
  constructor(baseUrl, { onCorrelationId = () => undefined } = {}) {
    this.baseUrl = baseUrl;
    this.cookie = "";
    this.onCorrelationId = onCorrelationId;
  }

  async request(path, { method = "GET", body, expected = 200, headers: extraHeaders = {} } = {}) {
    const headers = { Accept: "application/json", ...extraHeaders };
    if (body !== undefined) headers["Content-Type"] = "application/json; charset=utf-8";
    if (this.cookie) headers.Cookie = this.cookie;
    const response = await fetch(`${this.baseUrl}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const setCookie = response.headers.get("set-cookie");
    if (setCookie) this.cookie = setCookie.split(";", 1)[0];
    const correlationId = response.headers.get("x-correlation-id");
    if (correlationId) this.onCorrelationId(correlationId);
    const payload = await response.json();
    assert.equal(response.status, expected, `${method} ${path}: ${JSON.stringify(payload)}`);
    return payload;
  }
}
