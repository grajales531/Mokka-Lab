import "dotenv/config";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

process.env.PORT = "0";
const { startServer, stopServer } = await import("../server.js");

const root = path.resolve(import.meta.dirname, "..");
const publicPages = ["/", "/admin/login", "/seguimiento", "/pago/mercado-pago"];
const protectedPages = [
  { route: "/admin", file: "admin.html", redirect: "/admin/login" },
  { route: "/admin/mfa", file: "admin-mfa.html", redirect: "/admin/login" },
];
let server;

try {
  server = await startServer();
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;
  const localAssets = new Set(["/img/user-avatar.svg"]);

  function collectLocalAssets(html, page) {
    for (const match of html.matchAll(/\b(?:src|href)=["']([^"']+)["']/gi)) {
      const value = match[1].trim();
      if (!value || value.startsWith("#") || value.startsWith("data:") || value.startsWith("mailto:") || value.startsWith("tel:")) continue;
      const url = new URL(value, `${baseUrl}${page}`);
      if (url.origin === baseUrl) localAssets.add(`${url.pathname}${url.search}`);
    }
  }

  for (const page of publicPages) {
    const response = await fetch(`${baseUrl}${page}`, { redirect: "manual" });
    assert.equal(response.status, 200, `${page} debe responder 200.`);
    assert.match(response.headers.get("content-type") || "", /text\/html/i, `${page} debe responder HTML.`);
    collectLocalAssets(await response.text(), page);
  }

  for (const page of protectedPages) {
    const response = await fetch(`${baseUrl}${page.route}`, { redirect: "manual" });
    assert.equal(response.status, 302, `${page.route} debe protegerse sin sesión.`);
    assert.equal(new URL(response.headers.get("location"), baseUrl).pathname, page.redirect, `${page.route} debe redirigir al acceso administrativo.`);
    collectLocalAssets(fs.readFileSync(path.join(root, page.file), "utf8"), page.route);
  }

  const failures = [];
  for (const asset of localAssets) {
    const response = await fetch(`${baseUrl}${asset}`);
    if (!response.ok) failures.push(`${asset}: HTTP ${response.status}`);
  }
  assert.deepEqual(failures, [], `Recursos locales rotos:\n${failures.join("\n")}`);
  console.log(`Frontend verificado: ${publicPages.length + protectedPages.length} páginas, protección administrativa y ${localAssets.size} recursos locales correctos.`);
} finally {
  if (server) await stopServer();
}
