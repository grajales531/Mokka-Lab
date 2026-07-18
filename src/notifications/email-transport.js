import { createHash } from "node:crypto";
import nodemailer from "nodemailer";

const EMAIL_MODES = new Set(["disabled", "log", "smtp"]);

function booleanSetting(value, fallback = false) {
  if (value === undefined || value === null || value === "") return fallback;
  return String(value).toLowerCase() === "true";
}

function requiredHeader(value, name) {
  const normalized = String(value || "").trim();
  if (!normalized || /[\r\n]/.test(normalized)) throw new Error(`${name} no es válido.`);
  return normalized;
}

export function emailTransportConfiguration(env = process.env, { isProduction = false } = {}) {
  const mode = String(env.NOTIFICATION_EMAIL_MODE || (isProduction ? "disabled" : "log")).trim().toLowerCase();
  if (!EMAIL_MODES.has(mode)) throw new Error("NOTIFICATION_EMAIL_MODE debe ser disabled, log o smtp.");
  if (isProduction && mode === "log") throw new Error("NOTIFICATION_EMAIL_MODE=log no puede usarse en producción.");

  const configuration = { mode, configured: mode !== "disabled" };
  if (mode !== "smtp") return configuration;

  const host = requiredHeader(env.SMTP_HOST, "SMTP_HOST");
  const from = requiredHeader(env.SMTP_FROM, "SMTP_FROM");
  const port = Number(env.SMTP_PORT || 587);
  const secure = booleanSetting(env.SMTP_SECURE, port === 465);
  const user = String(env.SMTP_USER || "").trim();
  const password = String(env.SMTP_PASSWORD || "");
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("SMTP_PORT no es válido.");
  if ((user && !password) || (!user && password)) throw new Error("SMTP_USER y SMTP_PASSWORD deben configurarse juntos.");

  return { mode, configured: true, host, port, secure, from, user, password };
}

export function createEmailTransport({ env = process.env, isProduction = false, logger = console } = {}) {
  const configuration = emailTransportConfiguration(env, { isProduction });
  let smtpTransport = null;
  if (configuration.mode === "smtp") {
    smtpTransport = nodemailer.createTransport({
      host: configuration.host,
      port: configuration.port,
      secure: configuration.secure,
      auth: configuration.user ? { user: configuration.user, pass: configuration.password } : undefined,
      disableFileAccess: true,
      disableUrlAccess: true,
      pool: true,
      maxConnections: 3,
      maxMessages: 100,
    });
  }

  return Object.freeze({
    mode: configuration.mode,
    configured: configuration.configured,
    async verify() {
      if (configuration.mode === "disabled") return { configured: false, mode: configuration.mode };
      if (configuration.mode === "log") return { configured: true, mode: configuration.mode };
      await smtpTransport.verify();
      return { configured: true, mode: configuration.mode };
    },
    async send({ deliveryId, destination, subject, body }) {
      const to = requiredHeader(destination, "El destino del correo");
      const safeSubject = String(subject || "MokaLab").replace(/[\r\n]+/g, " ").trim().slice(0, 255) || "MokaLab";
      const text = String(body || "");
      if (configuration.mode === "disabled") throw new Error("Proveedor de correo no configurado.");
      if (configuration.mode === "log") {
        const messageId = `log-${createHash("sha256").update(`${deliveryId}:${to}:${safeSubject}`).digest("hex").slice(0, 24)}`;
        logger.info?.(JSON.stringify({ type: "email_delivery_log", deliveryId, messageId }));
        return { messageId };
      }
      const info = await smtpTransport.sendMail({
        from: configuration.from,
        to,
        subject: safeSubject,
        text,
        headers: { "X-MokaLab-Delivery-Id": String(deliveryId) },
      });
      return { messageId: String(info.messageId || "").slice(0, 191) || null };
    },
    close() {
      smtpTransport?.close();
    },
  });
}
