import {
  MercadoPagoConfig,
  Payment,
  PaymentRefund,
  Preference,
  WebhookSignatureValidator,
} from "mercadopago";

const PROVIDER = "MERCADO_PAGO";

function trimmed(value) {
  return String(value || "").trim();
}

function normalizedBaseUrl(value) {
  const raw = trimmed(value).replace(/\/$/, "");
  if (!raw) return null;
  try {
    const url = new URL(raw);
    if (url.protocol !== "https:") return null;
    if (["localhost", "127.0.0.1", "::1"].includes(url.hostname)) return null;
    return url.toString().replace(/\/$/, "");
  } catch {
    return null;
  }
}

export function mercadoPagoConfiguration(env = process.env, { isProduction = false } = {}) {
  const accessToken = trimmed(env.MERCADO_PAGO_ACCESS_TOKEN);
  const webhookSecret = trimmed(env.MERCADO_PAGO_WEBHOOK_SECRET);
  const baseUrl = normalizedBaseUrl(env.APP_BASE_URL);
  const requestedMode = trimmed(env.MERCADO_PAGO_MODE || (accessToken ? "sandbox" : "disabled")).toLowerCase();
  const mode = ["disabled", "sandbox", "production"].includes(requestedMode) ? requestedMode : "disabled";
  const enabled = mode !== "disabled" && Boolean(accessToken && baseUrl);

  if (isProduction) {
    if (!["production", "sandbox"].includes(mode)) throw new Error("MERCADO_PAGO_MODE debe ser production o sandbox en producción.");
    if (!accessToken) throw new Error("MERCADO_PAGO_ACCESS_TOKEN es obligatorio en producción.");
    if (!webhookSecret) throw new Error("MERCADO_PAGO_WEBHOOK_SECRET es obligatorio en producción.");
    if (!baseUrl) throw new Error("APP_BASE_URL debe ser una URL HTTPS pública para Mercado Pago.");
  }

  return {
    provider: PROVIDER,
    mode,
    enabled,
    accessToken,
    webhookSecret,
    baseUrl,
    notificationUrl: trimmed(env.MERCADO_PAGO_NOTIFICATION_URL) || (baseUrl ? `${baseUrl}/api/webhooks/mercado-pago` : null),
  };
}

export function mercadoPagoExternalReference(orderId) {
  return `ML-ORDER:${Number(orderId)}`;
}

export function mapMercadoPagoPaymentStatus(status) {
  switch (String(status || "").toLowerCase()) {
    case "approved": return "PAID";
    case "refunded": return "REFUNDED";
    case "partially_refunded": return "PARTIALLY_REFUNDED";
    case "cancelled": return "CANCELLED";
    case "rejected":
    case "charged_back": return "FAILED";
    default: return "PENDING";
  }
}

export function validateMercadoPagoPayment(remotePayment, expected) {
  const externalReference = String(remotePayment?.external_reference || "");
  const amount = Number(remotePayment?.transaction_amount);
  const currency = String(remotePayment?.currency_id || "").toUpperCase();
  if (externalReference !== mercadoPagoExternalReference(expected.orderId)) {
    throw Object.assign(new Error("La referencia externa del pago no coincide con el pedido."), { status: 409 });
  }
  if (!Number.isFinite(amount) || Math.abs(amount - Number(expected.amount)) > 0.009) {
    throw Object.assign(new Error("El importe confirmado por Mercado Pago no coincide con el pedido."), { status: 409 });
  }
  if (currency !== String(expected.currency || "MXN").toUpperCase()) {
    throw Object.assign(new Error("La moneda confirmada por Mercado Pago no coincide con el pedido."), { status: 409 });
  }
  return { externalReference, amount, currency, status: mapMercadoPagoPaymentStatus(remotePayment.status) };
}

export function createMercadoPagoGateway(env = process.env, { isProduction = false, clients = {} } = {}) {
  const configuration = mercadoPagoConfiguration(env, { isProduction });
  const client = configuration.accessToken
    ? new MercadoPagoConfig({ accessToken: configuration.accessToken, options: { timeout: 10_000 } })
    : null;
  const preferenceClient = clients.preference || (client ? new Preference(client) : null);
  const paymentClient = clients.payment || (client ? new Payment(client) : null);
  const refundClient = clients.refund || (client ? new PaymentRefund(client) : null);

  function requireConfigured() {
    if (!configuration.enabled) {
      throw Object.assign(new Error("Mercado Pago aún no está configurado. Agrega las credenciales y una APP_BASE_URL HTTPS pública."), { status: 503 });
    }
  }

  return {
    configuration,
    async createPreference({ order, idempotencyKey }) {
      requireConfigured();
      const result = await preferenceClient.create({
        body: {
          items: [{
            id: String(order.id),
            title: `Pedido Mokka Lab ${order.folio}`.slice(0, 256),
            description: `${order.items.length} producto(s), impuestos, descuentos, entrega y propina incluidos`,
            quantity: 1,
            currency_id: order.currency,
            unit_price: Number(Number(order.total).toFixed(2)),
          }],
          payer: order.email ? { email: order.email } : undefined,
          external_reference: mercadoPagoExternalReference(order.id),
          metadata: { order_id: order.id, folio: order.folio },
          back_urls: {
            success: `${configuration.baseUrl}/pago/mercado-pago?resultado=success`,
            pending: `${configuration.baseUrl}/pago/mercado-pago?resultado=pending`,
            failure: `${configuration.baseUrl}/pago/mercado-pago?resultado=failure`,
          },
          auto_return: "approved",
          notification_url: configuration.notificationUrl,
          statement_descriptor: "MOKKA LAB",
        },
        requestOptions: { idempotencyKey },
      });
      const checkoutUrl = configuration.mode === "sandbox" && result.sandbox_init_point ? result.sandbox_init_point : result.init_point;
      if (!result.id || !checkoutUrl) throw new Error("Mercado Pago no devolvió una preferencia utilizable.");
      return { id: String(result.id), checkoutUrl: String(checkoutUrl) };
    },
    async getPayment(paymentId) {
      requireConfigured();
      return paymentClient.get({ id: String(paymentId) });
    },
    async refundPayment({ paymentId, amount, idempotencyKey, total = false }) {
      requireConfigured();
      const common = { payment_id: String(paymentId), requestOptions: { idempotencyKey } };
      return total ? refundClient.total(common) : refundClient.create({ ...common, body: { amount: Number(amount) } });
    },
    validateWebhook({ xSignature, xRequestId, dataId }) {
      if (!configuration.webhookSecret) {
        if (isProduction) throw Object.assign(new Error("La firma del webhook no puede validarse."), { status: 503 });
        return false;
      }
      WebhookSignatureValidator.validate({
        xSignature: trimmed(xSignature),
        xRequestId: trimmed(xRequestId),
        dataId: trimmed(dataId),
        secret: configuration.webhookSecret,
      });
      return true;
    },
  };
}
