import express from "express";
import path from "node:path";

export function registerFrontendRoutes(app, { rootDir, productImageDirectory = path.join(rootDir, "public", "img", "productos"), requireAdmin, noStore }) {
  const send = (file) => (_req, res) => res.sendFile(path.join(rootDir, file));

  app.get("/", send("index.html"));
  app.get("/styles.css", send("styles.css"));
  app.get("/app.js", send("app.js"));
  app.get("/sound-feedback.js", noStore, send("sound-feedback.js"));
  app.get("/seguimiento.js", noStore, send("seguimiento.js"));
  app.get(["/seguimiento", "/seguimiento.html"], noStore, send("seguimiento.html"));
  app.get("/pago/mercado-pago", noStore, send("pago-mercado-pago.html"));
  app.get("/pago-mercado-pago.css", send("pago-mercado-pago.css"));
  app.get("/pago-mercado-pago.js", noStore, send("pago-mercado-pago.js"));
  app.get("/admin.css", send("admin.css"));
  app.get("/admin.js", noStore, send("admin.js"));
  app.get("/admin-login.js", noStore, send("admin-login.js"));
  app.get("/admin-mfa.js", noStore, send("admin-mfa.js"));
  app.use("/img/productos", express.static(productImageDirectory));
  app.use("/img", express.static(path.join(rootDir, "img")));

  app.get("/admin", requireAdmin, noStore, send("admin.html"));
  app.get("/admin.html", requireAdmin, (_req, res) => res.redirect("/admin"));
  app.get("/admin/login", noStore, send("admin-login.html"));
  app.get("/admin/mfa", noStore, (req, res) => req.session?.mfaSetupRequired
    ? res.sendFile(path.join(rootDir, "admin-mfa.html"))
    : res.redirect("/admin/login"));
  app.get("/admin-login.html", (_req, res) => res.redirect("/admin/login"));
}

export function registerPlatformRoutes(app, { rootDir, db, asyncRoute, noStore, monitoringTokenGuard, metrics, prometheusMetrics }) {
  app.get("/api", noStore, (_req, res) => res.json({ nombre: "MokaLab API", version: "1", estado: "estable", documentacion: "/api/v1/openapi.json" }));
  app.get("/api/openapi.json", noStore, (_req, res) => res.sendFile(path.join(rootDir, "docs", "openapi.json")));
  app.get("/api/salud", asyncRoute(async (_req, res) => {
    await db.$queryRaw`SELECT 1`;
    res.json({ estado: "ok", baseDeDatos: "postgresql", fecha: new Date().toISOString() });
  }));
  app.get(["/health", "/health/live", "/healthz", "/api/salud/vivo"], noStore, (_req, res) => res.json({ estado: "ok", proceso: "activo", fecha: new Date().toISOString() }));
  app.get("/api/metricas", monitoringTokenGuard, noStore, (_req, res) => {
    res.type("text/plain; version=0.0.4; charset=utf-8").send(prometheusMetrics(metrics));
  });
}
