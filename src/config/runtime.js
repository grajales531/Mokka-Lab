import { emailTransportConfiguration } from "../notifications/email-transport.js";

const REQUEST_LOG_MODES = new Set(["all", "errors", "off"]);

function requiredProductionDatabase(env) {
  const connectionString = String(env.DATABASE_URL || "").trim();
  if (!connectionString) throw new Error("DATABASE_URL de PostgreSQL es obligatoria en producción.");
  let url;
  try { url = new URL(connectionString); }
  catch { throw new Error("DATABASE_URL debe ser una URL PostgreSQL válida en producción."); }
  if (!new Set(["postgres:", "postgresql:"]).has(url.protocol)) {
    throw new Error("DATABASE_URL debe usar el protocolo PostgreSQL en producción.");
  }
}

export function runtimeConfiguration(env = process.env) {
  const isProduction = String(env.NODE_ENV || "development").toLowerCase() === "production";
  const port = Number(env.PORT || 3000);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error("PORT debe ser un entero entre 0 y 65535.");

  const requestLogMode = String(env.REQUEST_LOG_MODE || (isProduction ? "all" : "errors")).toLowerCase();
  if (!REQUEST_LOG_MODES.has(requestLogMode)) throw new Error("REQUEST_LOG_MODE debe ser all, errors u off.");

  emailTransportConfiguration(env, { isProduction });

  if (isProduction) {
    const secret = String(env.SESSION_SECRET || "");
    if (secret.length < 32 || secret === "development-only-session-secret" || /^change_/i.test(secret)) {
      throw new Error("SESSION_SECRET debe ser único y tener al menos 32 caracteres en producción.");
    }

    let appBaseUrl;
    try { appBaseUrl = new URL(String(env.APP_BASE_URL || "")); }
    catch { throw new Error("APP_BASE_URL debe ser una URL HTTPS válida en producción."); }
    if (appBaseUrl.protocol !== "https:") throw new Error("APP_BASE_URL debe usar HTTPS en producción.");
    requiredProductionDatabase(env);
    if (String(env.MONITORING_TOKEN || "").length < 32) throw new Error("MONITORING_TOKEN debe ser único y tener al menos 32 caracteres en producción.");
  }

  return Object.freeze({ isProduction, port, requestLogMode });
}
