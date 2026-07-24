import test from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { calculateCartTotal, calculateCheckoutTotals, discountedPrice, roundMoney } from "../src/domain/money.js";
import {
  canTransitionOrder,
  deliveryRequiresPayment,
  normalizeOrderStatus,
  orderStatusLabel,
  paymentStatusLabel,
} from "../src/domain/order-workflow.js";
import { parseId, parseIdList, validatePassword } from "../src/http/validation.js";
import { CAPABILITIES, capabilitiesForRole, hasCapability } from "../src/security/capabilities.js";
import { auditRecord } from "../src/governance/audit.js";
import { createAccountToken, hashAccountToken } from "../src/identity/account-tokens.js";
import { addressInput, profileUpdateInput } from "../src/identity/profile.js";
import {
  canonicalCategoryName,
  categoryAvailableForContext,
  effectiveProductOffer,
  normalizeChannel,
  normalizeFulfillmentMode,
  productBelongsToCategory,
  projectedProductStock,
  slugifyCategory,
} from "../src/catalog/context.js";
import { MODIFIER_GROUPS, PRODUCT_VARIANTS } from "../src/catalog/default-configuration.js";
import { authoritativeAddonIds, validateAddonSelection } from "../src/catalog/addons.js";
import { rankAutomaticallyFeatured } from "../src/catalog/popularity.js";
import { calculateNutritionSnapshot, normalizeNutritionValues, nutritionProfileDto } from "../src/catalog/nutrition.js";
import { rateLimitFingerprint } from "../src/security/rate-limit.js";
import { detectImageMime, extensionForImageMime, verifyImageUpload } from "../src/security/image-upload.js";
import { securityHeaders, trustedProxyHops } from "../src/security/http-hardening.js";
import { runtimeConfiguration } from "../src/config/runtime.js";
import { buildOperationalHealth } from "../src/operations/health-report.js";
import { createProductImageUpload, productImageStorageConfiguration } from "../src/security/product-image-upload.js";
import { publicImagePolicy, safeProductImageUrl, safeProfilePhotoUrl } from "../src/security/public-images.js";
import { createOperationalMetrics, monitoringTokenGuard, prometheusMetrics } from "../src/operations/metrics.js";
import { capacityWindow, isServiceTimeOpen, resolveRequestedServiceTime } from "../src/domain/fulfillment.js";
import { fullRefundItems, paymentProviderForMethod, paymentStatusAfterRefund, validateRefundAmount } from "../src/payments/ledger.js";
import { createMercadoPagoGateway, mapMercadoPagoPaymentStatus, mercadoPagoConfiguration, mercadoPagoExternalReference, validateMercadoPagoPayment } from "../src/payments/mercado-pago.js";
import { createTrackingToken, hashTrackingToken } from "../src/orders/tracking-token.js";
import { canTransitionProductionTask, normalizeProductionTaskStatus, productionTaskStatusLabel, validateProductionIssue } from "../src/operations/production.js";
import { cashShiftSummary, normalizeRegisterCode, signedCashMovement, validateCashAmount } from "../src/pos/cash-shift.js";
import { isOperationalPauseActive, validateOperationalPause, validateStationCapacity } from "../src/operations/capacity.js";
import { allocateFefo, applyInventoryDelta, convertQuantity, lotAvailableQuantity, validateRecipeComponents } from "../src/inventory/ledger.js";
import { applyLoyaltyDelta, calculateExpiringBatches, calculatePointsEarned, promotionDiscount, promotionIsEligible, selectPromotions } from "../src/promotions/engine.js";
import { canTransitionDelivery, deliveryRecipientSnapshot, evaluateDeliveryCoverage, haversineDistanceKm } from "../src/delivery/workflow.js";
import { defaultSupportPriority, supportSlaDueAt, supportSlaState } from "../src/support/workflow.js";
import { notificationPreferenceAllows, notificationRetryAt, renderNotificationTemplate } from "../src/notifications/queue.js";
import { createEmailTransport, emailTransportConfiguration } from "../src/notifications/email-transport.js";
import { buildSalesReport, reconcileCash } from "../src/analytics/report.js";
import { consumeRecoveryCode, decryptTotpSecret, encryptTotpSecret, generateRecoveryCodes, hashRecoveryCode, totpAuthUri, totpCode, verifyTotp } from "../src/security/totp.js";

test("calcula dinero y descuentos con dos decimales", () => {
  assert.equal(roundMoney(10.005), 10.01);
  assert.equal(discountedPrice({ price: "120.00", discountPercent: 15 }), 102);
  assert.equal(
    calculateCartTotal([{ finalPrice: "90.50", quantity: 2, extras: [{ price: "5.25" }] }]),
    191.5,
  );
});

test("publica nutrición sólo con fuentes verificadas y calcula una instantánea", () => {
  const verifiedAt = new Date("2026-07-17T12:00:00.000Z");
  const profile = { servingDescription: "Bebida preparada", servingQuantity: 355, servingUnit: "ml", caloriesKcal: 100, proteinG: 2, carbohydratesG: 20, sugarsG: 15, fatG: 1, saturatedFatG: 0.5, fiberG: null, sodiumMg: 40, caffeineMg: 80, sourceUrl: "https://example.org/ficha", methodology: "Ficha técnica", countryCode: "MX", verifiedAt };
  assert.equal(nutritionProfileDto(null).disponible, false);
  assert.equal(nutritionProfileDto(profile).nutrientes.caffeineMg, 80);
  const snapshot = calculateNutritionSnapshot([{ product: { id: 1, name: "Café", nutritionProfile: profile }, quantity: 2, variant: { nutritionDelta: { caloriesKcal: 10 } }, modifiers: [{ quantity: 1, option: { nutritionDelta: { sugarsG: 2 } } }], extras: [] }]);
  assert.equal(snapshot.disponible, true);
  assert.equal(snapshot.nutrientes.caloriesKcal, 220);
  assert.equal(snapshot.nutrientes.sugarsG, 34);
  assert.equal(calculateNutritionSnapshot([{ product: { id: 2, name: "Sin ficha", nutritionProfile: null }, quantity: 1 }]).disponible, false);
  assert.throws(() => normalizeNutritionValues({ caloriesKcal: -1 }), /no negativo/);
});

test("calcula cobertura y protege la instantánea del destinatario", () => {
  const branch = { latitude: 20.9674, longitude: -89.5926 };
  const nearby = { latitude: 20.9700, longitude: -89.5900 };
  assert.ok(haversineDistanceKm(branch, nearby) < 1);
  assert.equal(evaluateDeliveryCoverage(branch, nearby, 8).status, "COVERED");
  assert.equal(evaluateDeliveryCoverage(branch, { latitude: null, longitude: null }, 8).status, "REVIEW_REQUIRED");
  assert.equal(canTransitionDelivery("ASSIGNED", "PICKED_UP"), true);
  assert.equal(canTransitionDelivery("ASSIGNED", "DELIVERED"), false);
  assert.equal(deliveryRecipientSnapshot({ recipientName: "Cliente", phone: "999" }, false), null);
});

test("clasifica prioridad y vencimiento SLA de soporte", () => {
  const createdAt = new Date("2026-07-17T10:00:00.000Z");
  assert.equal(defaultSupportPriority("PAYMENT"), "HIGH");
  assert.equal(supportSlaDueAt("HIGH", createdAt).toISOString(), "2026-07-17T14:00:00.000Z");
  assert.equal(supportSlaState({ status: "OPEN", slaDueAt: "2026-07-17T14:00:00.000Z" }, new Date("2026-07-17T15:00:00.000Z")), "BREACHED");
});

test("renderiza avisos y respeta preferencias y reintentos", () => {
  assert.deepEqual(renderNotificationTemplate({ subjectTemplate: "Pedido {{folio}}", bodyTemplate: "Estado: {{estado}}" }, { folio: "ML-42", estado: "Listo" }), { subject: "Pedido ML-42", body: "Estado: Listo" });
  const preference = { inAppEnabled: true, emailEnabled: false, orderUpdates: true, deliveryUpdates: true, supportUpdates: false, marketing: false };
  assert.equal(notificationPreferenceAllows(preference, "ORDER_CREATED", "IN_APP"), true);
  assert.equal(notificationPreferenceAllows(preference, "ORDER_CREATED", "EMAIL"), false);
  assert.equal(notificationPreferenceAllows(preference, "SUPPORT_REPLY", "IN_APP"), false);
  assert.equal(notificationRetryAt(2, new Date("2026-07-17T10:00:00.000Z")).toISOString(), "2026-07-17T10:04:00.000Z");
});

test("configura correo SMTP de forma neutral y segura", async () => {
  assert.throws(() => emailTransportConfiguration({ NOTIFICATION_EMAIL_MODE: "log" }, { isProduction: true }), /no puede usarse en producción/);
  assert.throws(() => emailTransportConfiguration({ NOTIFICATION_EMAIL_MODE: "smtp", SMTP_HOST: "smtp.example.test", SMTP_FROM: "hola@example.test", SMTP_PORT: "0" }), /SMTP_PORT/);
  const entries = [];
  const transport = createEmailTransport({ env: { NOTIFICATION_EMAIL_MODE: "log" }, logger: { info: (entry) => entries.push(entry) } });
  const sent = await transport.send({ deliveryId: 42, destination: "cliente@example.test", subject: "Pedido\r\nmalicioso", body: "Listo" });
  assert.match(sent.messageId, /^log-[a-f0-9]{24}$/);
  assert.equal(entries.length, 1);
  assert.equal(entries[0].includes("cliente@example.test"), false);
  transport.close();
});

test("concilia ventas netas, reembolsos y caja", () => {
  const report = buildSalesReport([{ status:"DELIVERED", channel:"WEB", fulfillmentMode:"PICKUP", createdAt:"2026-07-17T10:00:00Z", promisedAt:"2026-07-17T11:00:00Z", discountTotal:10, taxTotal:12, tipAmount:8, deliveryFee:0, payment:{status:"PARTIALLY_REFUNDED",amount:110,refunds:[{status:"SUCCEEDED",amount:20}]}, events:[{type:"ORDER_STATUS_CHANGED",toStatus:"DELIVERED",createdAt:"2026-07-17T10:50:00Z"}] }]);
  assert.equal(report.netRevenue, 90);
  assert.equal(report.refunds, 20);
  assert.equal(report.averageTicket, 90);
  assert.equal(report.onTimeDelivered, 1);
  assert.deepEqual(reconcileCash({cashPayments:110,cashRefunds:20,ledgerSales:110,ledgerRefunds:20}),{expected:90,ledger:90,difference:0,reconciled:true});
});

test("genera, valida y cifra TOTP administrativo", () => {
  const secret="GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
  assert.equal(totpCode(secret,59000,{digits:8}),"94287082");
  const current=totpCode(secret,new Date("2026-07-17T10:00:00Z"));
  assert.equal(verifyTotp(secret,current,new Date("2026-07-17T10:00:00Z")),true);
  const encrypted=encryptTotpSecret(secret,"secreto-maestro-de-prueba");
  assert.notEqual(encrypted,secret);
  assert.equal(decryptTotpSecret(encrypted,"secreto-maestro-de-prueba"),secret);
  assert.match(totpAuthUri({secret,account:"admin"}),/^otpauth:\/\/totp\//);
  const recoveryCodes=generateRecoveryCodes();
  assert.equal(recoveryCodes.length,8);
  assert.equal(new Set(recoveryCodes).size,8);
  assert.ok(recoveryCodes.every((code)=>/^[A-F0-9]{4}(?:-[A-F0-9]{4}){4}$/.test(code)));
  const recoveryHashes=recoveryCodes.map((code)=>hashRecoveryCode(code,"secreto-maestro-de-prueba"));
  const remaining=consumeRecoveryCode(recoveryHashes,recoveryCodes[0].toLowerCase(),"secreto-maestro-de-prueba");
  assert.equal(remaining.length,7);
  assert.equal(consumeRecoveryCode(remaining,recoveryCodes[0],"secreto-maestro-de-prueba"),null);
});

test("rechaza importes y descuentos inválidos", () => {
  assert.throws(() => roundMoney(Number.NaN), TypeError);
  assert.throws(() => discountedPrice({ price: -1, discountPercent: 0 }), RangeError);
  assert.throws(() => discountedPrice({ price: 10, discountPercent: 101 }), RangeError);
});

test("desglosa checkout con impuesto incluido, delivery y propina", () => {
  const totals = calculateCheckoutTotals(
    [{ unitPrice: 100, finalPrice: 90, quantity: 2, extras: [], modifiers: [] }],
    { pricesIncludeTax: true, taxRate: 16, tipPercent: 10, fulfillmentMode: "DELIVERY", deliveryFee: 35, freeDeliveryFrom: 350 },
  );
  assert.deepEqual(totals, { itemsSubtotal: 180, discountTotal: 20, taxTotal: 24.83, deliveryFee: 35, tipTotal: 18, total: 233 });
  assert.throws(() => calculateCheckoutTotals([], { tipPercent: 101 }), /propina/);
});

test("normaliza y limita transiciones del pedido", () => {
  assert.equal(normalizeOrderStatus("En preparación"), "PREPARING");
  assert.equal(normalizeOrderStatus("UNKNOWN"), null);
  assert.equal(canTransitionOrder("PENDING", "PREPARING"), true);
  assert.equal(canTransitionOrder("PENDING", "DELIVERED"), false);
  assert.equal(canTransitionOrder("DELIVERED", "CANCELLED"), false);
  assert.equal(deliveryRequiresPayment("DELIVERED"), true);
  assert.equal(orderStatusLabel("READY"), "Listo para entregar");
  assert.equal(paymentStatusLabel("PAID"), "Pagado");
});

test("valida IDs, listas y contraseñas", () => {
  assert.equal(parseId("15"), 15);
  assert.throws(() => parseId("15abc"), /no es válido/);
  assert.throws(() => parseId("0"), /no es válido/);
  assert.deepEqual(parseIdList("3, 2,3,invalido,0"), [3, 2]);
  assert.equal(validatePassword("12345678"), true);
  assert.equal(validatePassword("1234567"), false);
});

test("define capacidades por rol sin conceder backoffice al cliente", () => {
  assert.equal(hasCapability("CUSTOMER", CAPABILITIES.BACKOFFICE_ACCESS), false);
  assert.equal(hasCapability("CASHIER", CAPABILITIES.BACKOFFICE_ACCESS), true);
  assert.equal(hasCapability("KITCHEN", CAPABILITIES.BACKOFFICE_ACCESS), true);
  assert.equal(hasCapability("INVENTORY", CAPABILITIES.BACKOFFICE_ACCESS), true);
  assert.equal(hasCapability("PURCHASING", CAPABILITIES.BACKOFFICE_ACCESS), true);
  assert.equal(hasCapability("MANAGER", CAPABILITIES.PRODUCTS_MANAGE), true);
  assert.equal(hasCapability("CASHIER", CAPABILITIES.PAYMENTS_COLLECT_CASH), true);
  assert.equal(hasCapability("CASHIER", CAPABILITIES.PAYMENTS_REFUND), false);
  assert.equal(hasCapability("MANAGER", CAPABILITIES.PAYMENTS_REFUND), true);
  assert.equal(hasCapability("KITCHEN", CAPABILITIES.PAYMENTS_COLLECT_CASH), false);
  assert.equal(hasCapability("PURCHASING", CAPABILITIES.PURCHASES_MANAGE), true);
  assert.equal(hasCapability("PURCHASING", CAPABILITIES.PURCHASES_APPROVE), false);
  assert.equal(hasCapability("MANAGER", CAPABILITIES.PURCHASES_APPROVE), true);
  assert.equal(hasCapability("MANAGER", CAPABILITIES.AUDIT_READ), false);
  assert.equal(hasCapability("MANAGER", CAPABILITIES.USERS_MANAGE), false);
  assert.equal(hasCapability("CASHIER", CAPABILITIES.SETTINGS_MANAGE), false);
  assert.equal(hasCapability("MANAGER", CAPABILITIES.SETTINGS_MANAGE), true);
  assert.equal(hasCapability("ADMIN", CAPABILITIES.AUDIT_READ), true);
  assert.equal(hasCapability("ADMIN", CAPABILITIES.SETTINGS_MANAGE), true);
  assert.equal(hasCapability("ADMIN", CAPABILITIES.USERS_MANAGE), true);
  assert.ok(capabilitiesForRole("ADMIN").length >= capabilitiesForRole("MANAGER").length);
  assert.equal(hasCapability("KITCHEN", CAPABILITIES.COMPLIANCE_EXECUTE), true);
  assert.equal(hasCapability("KITCHEN", CAPABILITIES.COMPLIANCE_MANAGE), false);
});

test("construye auditoría con actor y correlación sin depender de la interfaz", () => {
  const record = auditRecord(
    { session: { userId: 7, userRole: "ADMIN" }, correlationId: "00000000-0000-0000-0000-000000000001" },
    { action: "PRODUCT_UPDATED", entityType: "Product", entityId: 12, metadata: { fields: ["price"] } },
  );
  assert.equal(record.actorUserId, 7);
  assert.equal(record.entityId, "12");
  assert.equal(record.correlationId, "00000000-0000-0000-0000-000000000001");
  assert.deepEqual(record.metadata, { fields: ["price"] });
});

test("genera tokens de cuenta almacenables únicamente como hash", () => {
  const generated = createAccountToken("PASSWORD_RESET", new Date("2026-07-16T12:00:00Z"));
  assert.notEqual(generated.token, generated.tokenHash);
  assert.equal(generated.tokenHash, hashAccountToken(generated.token));
  assert.equal(generated.expiresAt.toISOString(), "2026-07-16T12:30:00.000Z");
});

test("valida perfil y direcciones de cliente", () => {
  assert.deepEqual(
    profileUpdateInput({ nombre: "Ana", telefono: "+52 55 1234 5678", idioma: "es-MX", marketing: true }, { locale: "es-MX" }),
    { name: "Ana", phone: "+52 55 1234 5678", locale: "es-MX", marketingOptIn: true },
  );
  const address = addressInput({
    etiqueta: "Casa",
    destinatario: "Ana",
    telefono: "+52 55 1234 5678",
    linea1: "Av. Reforma 1",
    ciudad: "Ciudad de México",
    estado: "CDMX",
    codigoPostal: "06600",
    pais: "mx",
  });
  assert.equal(address.countryCode, "MX");
  assert.throws(() => addressInput({}), /obligatorio/);
});

test("normaliza contexto y calcula la oferta efectiva por sucursal", () => {
  assert.equal(normalizeChannel("web"), "WEB");
  assert.equal(normalizeFulfillmentMode("delivery"), "DELIVERY");
  assert.equal(slugifyCategory("Café de Especialidad"), "cafe-de-especialidad");
  assert.throws(() => normalizeChannel("telefono"), /no válido/);

  const result = effectiveProductOffer({
    active: true,
    price: "80.00",
    stock: 9,
    branchOffers: [{ active: true, priceOverride: "85.50", stock: 3 }],
  });
  assert.deepEqual({ price: result.price, stock: result.stock, available: result.available }, { price: 85.5, stock: 3, available: true });
});

test("a product without a contextual branch offer is unavailable", () => {
  const result = effectiveProductOffer({
    active: true,
    price: "75.00",
    stock: 12,
    branchOffers: [],
  });
  assert.deepEqual(
    { price: result.price, stock: result.stock, available: result.available, source: result.stockSource },
    { price: 75, stock: 0, available: false, source: "UNAVAILABLE" },
  );
});

test("legacy product stock projects the highest active contextual offer", () => {
  assert.equal(projectedProductStock([
    { active: true, stock: 3 },
    { active: true, stock: 8 },
    { active: false, stock: 99 },
  ]), 8);
  assert.equal(projectedProductStock([]), 0);
});

test("la categoría relacional manda sobre la proyección textual", () => {
  const product = {
    category: "Texto obsoleto",
    categoryEntity: {
      name: "Bebidas frías",
      slug: "bebidas-frias",
      active: true,
      branchRules: [{ active: true }],
    },
  };
  assert.equal(canonicalCategoryName(product), "Bebidas frías");
  assert.equal(productBelongsToCategory(product, "Bebidas frías"), true);
  assert.equal(categoryAvailableForContext(product), true);
  assert.equal(categoryAvailableForContext({ ...product, categoryEntity: { ...product.categoryEntity, active: false } }), false);
  assert.equal(categoryAvailableForContext({ ...product, categoryEntity: { ...product.categoryEntity, branchRules: [] } }), false);
});

test("valida complementos vendibles con los límites del grupo autoritativo", () => {
  const product = {
    allowedExtrasFrom: [{ extraId: 99 }],
    addonGroups: [{
      group: {
        active: true,
        name: "Toppings",
        minSelections: 1,
        maxSelections: 2,
        required: true,
        items: [{ extraProductId: 25, active: true }, { extraProductId: 26, active: true }, { extraProductId: 27, active: false }],
      },
    }],
  };
  assert.deepEqual(authoritativeAddonIds(product), [25, 26]);
  assert.equal(validateAddonSelection(product, []).valid, false);
  assert.equal(validateAddonSelection(product, [25]).valid, true);
  assert.equal(validateAddonSelection(product, [25, 26, 99]).valid, false);
});

test("clasifica destacados con likes reales y una base histórica explícita", () => {
  const ranking = rankAutomaticallyFeatured([
    { id: 3, popularityBaseline: 1, _count: { likes: 1 } },
    { id: 2, popularityBaseline: 0, _count: { likes: 2 } },
    { id: 1, popularityBaseline: 0, _count: { likes: 0 } },
  ]);
  assert.deepEqual(ranking.map((entry) => entry.id), [2, 3]);
  assert.deepEqual(ranking.map((entry) => entry.score), [2, 2]);
});

test("protege identidades de rate limit y verifica firmas reales de imagen", () => {
  const first = rateLimitFingerprint({ scope: "login", ip: "127.0.0.1", identity: "a@example.test", secret: "secret" });
  const second = rateLimitFingerprint({ scope: "login", ip: "127.0.0.1", identity: "b@example.test", secret: "secret" });
  assert.match(first, /^[a-f0-9]{64}$/);
  assert.notEqual(first, second);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
  assert.equal(detectImageMime(png), "image/png");
  assert.equal(extensionForImageMime("image/jpeg"), ".jpg");
  assert.equal(verifyImageUpload(png, "image/png").valid, true);
  assert.equal(verifyImageUpload(Buffer.from("archivo disfrazado"), "image/png").valid, false);
});

test("publica imágenes remotas sólo desde orígenes de catálogo y perfil confiables", () => {
  const policy = publicImagePolicy({ productPublicBaseUrl: "https://cdn.example.test/products" });
  assert.deepEqual(policy.productOrigins, ["https://images.unsplash.com", "https://cdn.example.test"]);
  assert.ok(policy.cspSources.includes("https://*.googleusercontent.com"));
  assert.match(
    safeProductImageUrl("https://images.unsplash.com/photo-1?auto=format", { allowedOrigins: policy.productOrigins }),
    /^https:\/\/images\.unsplash\.com\//,
  );
  assert.equal(safeProductImageUrl("img/productos/cafe.jpg", { allowedOrigins: policy.productOrigins }), "img/productos/cafe.jpg");
  assert.equal(safeProductImageUrl("https://evil.example/cafe.jpg", { allowedOrigins: policy.productOrigins }), "img/default.svg");
  assert.equal(safeProductImageUrl("/img/../secret.png", { allowedOrigins: policy.productOrigins }), "img/default.svg");
  assert.match(safeProfilePhotoUrl("https://lh3.googleusercontent.com/a/profile=s96-c"), /^https:\/\/lh3\.googleusercontent\.com\//);
  assert.equal(safeProfilePhotoUrl("https://evil.example/avatar.jpg"), "");
});

test("construye cabeceras de producción y limita la confianza en proxies", () => {
  const headers = new Map();
  let continued = false;
  const imagePolicy = publicImagePolicy({ productPublicBaseUrl: "https://cdn.example.test/products" });
  securityHeaders({ isProduction: true, imageSources: imagePolicy.cspSources })({}, { setHeader: (name, value) => headers.set(name, value) }, () => { continued = true; });
  assert.equal(continued, true);
  assert.match(headers.get("Content-Security-Policy"), /upgrade-insecure-requests/);
  assert.match(headers.get("Content-Security-Policy"), /script-src-attr 'none'/);
  assert.match(headers.get("Content-Security-Policy"), /img-src[^;]+https:\/\/cdn\.example\.test/);
  assert.match(headers.get("Content-Security-Policy"), /img-src[^;]+https:\/\/images\.unsplash\.com/);
  assert.match(headers.get("Content-Security-Policy"), /img-src[^;]+https:\/\/\*\.googleusercontent\.com/);
  assert.match(headers.get("Strict-Transport-Security"), /max-age=31536000/);
  assert.equal(trustedProxyHops({ TRUST_PROXY_HOPS: "2" }), 2);
  assert.equal(trustedProxyHops({ TRUST_PROXY_HOPS: "invalid" }), 0);
});

test("rechaza configuraciones inseguras antes de arrancar producción", () => {
  assert.deepEqual(runtimeConfiguration({ PORT: "0", REQUEST_LOG_MODE: "off", NOTIFICATION_EMAIL_MODE: "disabled" }), {
    isProduction: false,
    port: 0,
    requestLogMode: "off",
  });
  assert.throws(() => runtimeConfiguration({ PORT: "70000", NOTIFICATION_EMAIL_MODE: "disabled" }), /PORT/);
  assert.throws(() => runtimeConfiguration({ REQUEST_LOG_MODE: "verbose", NOTIFICATION_EMAIL_MODE: "disabled" }), /REQUEST_LOG_MODE/);
  assert.throws(() => runtimeConfiguration({ NODE_ENV: "production", NOTIFICATION_EMAIL_MODE: "disabled", SESSION_SECRET: "corta" }), /SESSION_SECRET/);
  const base = {
    NODE_ENV: "production",
    NOTIFICATION_EMAIL_MODE: "disabled",
    SESSION_SECRET: "a-secure-and-environment-specific-secret-123",
    DATABASE_URL: "postgresql://app:secret@db/mokka",
    MONITORING_TOKEN: "monitoring-secret-that-is-long-enough-123",
  };
  assert.throws(() => runtimeConfiguration({ ...base, APP_BASE_URL: "http://mokka.test" }), /HTTPS/);
  assert.equal(runtimeConfiguration({ ...base, APP_BASE_URL: "https://mokka.test" }).isProduction, true);
});

test("expone métricas sin datos personales y protege el endpoint con token", () => {
  const metrics = createOperationalMetrics(new Date("2026-07-17T12:00:00.000Z"));
  metrics.requests = 5;
  metrics.errors = 1;
  metrics.totalDurationMs = 125;
  metrics.status["2xx"] = 4;
  metrics.status["5xx"] = 1;
  const output = prometheusMetrics(metrics, new Date("2026-07-17T12:01:00.000Z"));
  assert.match(output, /mokkalab_up 1/);
  assert.match(output, /mokkalab_http_requests_total\{status_class="5xx"\} 1/);
  assert.doesNotMatch(output, /email|nombre|direccion|pedido/i);

  let allowed = false;
  const guard = monitoringTokenGuard("monitoring-secret-that-is-long-enough-123");
  const response = { statusCode: 200, status(code) { this.statusCode = code; return this; }, set() { return this; }, json(body) { this.body = body; return this; } };
  guard({ get: () => "Bearer monitoring-secret-that-is-long-enough-123" }, response, () => { allowed = true; });
  assert.equal(allowed, true);
  guard({ get: () => "Bearer incorrecto" }, response, () => undefined);
  assert.equal(response.statusCode, 401);
});

test("detecta alertas críticas en el estado operativo", async () => {
  const db = {
    $queryRaw: async (strings) => String(strings[0]).includes("COUNT") ? [{ total: 32n }] : [{ ok: 1 }],
    notificationDelivery: { count: async ({ where }) => where.status === "FAILED" ? 2 : where.status === "PROCESSING" ? 1 : 4 },
    supportTicket: { count: async () => 3 },
    cashShift: { count: async () => 1 },
    operationalPause: { count: async () => 0 },
    inventoryLot: { findMany: async () => [{ quantityOnHand: 2, reservedQuantity: 3 }] },
  };
  let tick = 0n;
  const report = await buildOperationalHealth(db, { requests: 10, errors: 1, totalDurationMs: 250, status: { "2xx": 9, "5xx": 1 } }, {
    now: new Date("2026-07-17T12:00:00.000Z"),
    clock: () => { tick += 1_000_000n; return tick; },
  });
  assert.equal(report.estado, "critical");
  assert.equal(report.baseDeDatos.migracionesAplicadas, 32);
  assert.equal(report.operacion.excepcionesInventario, 1);
  assert.deepEqual(report.alertas.map((alert) => alert.codigo), ["NOTIFICATION_FAILED", "NOTIFICATION_STALE", "SUPPORT_SLA_BREACHED", "INVENTORY_INVARIANT"]);
});

test("valida almacenamiento local o S3 sin exponer credenciales al cliente", async () => {
  assert.equal(productImageStorageConfiguration({}, process.cwd()).mode, "local");
  assert.throws(() => productImageStorageConfiguration({ PRODUCT_IMAGE_STORAGE: "s3" }), /requiere/);
  assert.throws(() => productImageStorageConfiguration({
    PRODUCT_IMAGE_STORAGE: "s3",
    PRODUCT_IMAGE_S3_BUCKET: "catalogo",
    PRODUCT_IMAGE_S3_REGION: "us-east-1",
    PRODUCT_IMAGE_PUBLIC_BASE_URL: "http://cdn.example.test",
  }), /HTTPS/);
  const commands = [];
  const storage = createProductImageUpload(process.cwd(), {
    env: {
      PRODUCT_IMAGE_STORAGE: "s3",
      PRODUCT_IMAGE_S3_BUCKET: "catalogo",
      PRODUCT_IMAGE_S3_REGION: "us-east-1",
      PRODUCT_IMAGE_PUBLIC_BASE_URL: "https://cdn.example.test/assets",
    },
    client: { send: async (command) => { commands.push(command); } },
  });
  await storage.deleteImage("https://cdn.example.test/assets/products/producto-prueba.webp");
  await storage.deleteImage("https://otro.example.test/products/no-borrar.webp");
  assert.equal(commands.length, 1);
  assert.equal(commands[0].input.Key, "products/producto-prueba.webp");
});

test("calcula variantes y modificadores sin duplicar grupos configurados", () => {
  assert.equal(
    calculateCartTotal([{ finalPrice: 70, quantity: 2, extras: [], modifiers: [{ priceDelta: 12, quantity: 1 }, { priceDelta: 10, quantity: 1 }] }]),
    184,
  );
  assert.equal(new Set(MODIFIER_GROUPS.map((group) => group.code)).size, MODIFIER_GROUPS.length);
  assert.ok(MODIFIER_GROUPS.every((group) => group.maxSelections >= group.minSelections));
  assert.ok(PRODUCT_VARIANTS.every((definition) => definition.options.filter((option) => option.isDefault).length === 1));
  const configuredGroups = new Set(MODIFIER_GROUPS.map((group) => group.code));
  for (const required of ["milk-choice", "espresso-roast", "syrup-pumps", "cold-foam", "beverage-drizzle", "juice-pulp", "matcha-scoops", "bread-choice", "sauce-serving"]) {
    assert.ok(configuredGroups.has(required), `Falta el grupo profesional ${required}`);
  }
});

test("valida programación por horario, anticipación e intervalos", () => {
  const hours = [
    { weekday: "MONDAY", opensAt: "00:00", closesAt: "22:00", isClosed: false },
    { weekday: "SATURDAY", opensAt: "00:00", closesAt: "20:00", isClosed: false },
  ];
  const options = {
    now: new Date("2026-07-20T15:00:00.000Z"),
    leadTimeMinutes: 35,
    allowScheduledOrders: true,
    maxScheduledDays: 7,
    orderIntervalMinutes: 15,
    timeZone: "America/Mexico_City",
    regularHours: hours,
    specialHours: [],
  };
  const scheduled = resolveRequestedServiceTime("2026-07-20T16:00:00.000Z", options);
  assert.equal(scheduled.scheduled, true);
  assert.equal(scheduled.promisedAt.toISOString(), "2026-07-20T16:00:00.000Z");
  assert.equal(isServiceTimeOpen(new Date("2026-07-20T16:00:00.000Z"), options), true);
  assert.throws(() => resolveRequestedServiceTime("2026-07-20T15:15:00.000Z", options), /anticipación/);
  assert.throws(() => resolveRequestedServiceTime("2026-07-20T16:07:00.000Z", options), /intervalos/);
  assert.throws(() => resolveRequestedServiceTime("2026-07-21T05:00:00.000Z", options), /cerrada/);
  const window = capacityWindow(new Date("2026-07-20T16:07:00.000Z"), 15);
  assert.deepEqual([window.start.toISOString(), window.end.toISOString()], ["2026-07-20T16:00:00.000Z", "2026-07-20T16:15:00.000Z"]);
});

test("calcula el libro de reembolsos sin exceder el pago", () => {
  assert.equal(paymentProviderForMethod("CARD"), "MERCADO_PAGO");
  assert.equal(paymentProviderForMethod("CARD_TEST"), "CARD_TEST");
  assert.equal(paymentProviderForMethod("CASH"), "INTERNAL_CASH");
  const refund = validateRefundAmount(40, 100, 10);
  assert.deepEqual(refund, { amount: 40, remaining: 90, resultingRefundedAmount: 50 });
  assert.equal(paymentStatusAfterRefund(100, 50), "PARTIALLY_REFUNDED");
  assert.equal(paymentStatusAfterRefund(100, 100), "REFUNDED");
  assert.throws(() => validateRefundAmount(91, 100, 10), /saldo disponible/);
  assert.deepEqual(fullRefundItems({ items: [{ id: 2, name: "Latte", quantity: 1, subtotal: 80 }] }, 100), [
    { orderItemId: 2, description: "Latte", quantity: 1, amount: 80 },
    { orderItemId: null, description: "Impuestos, envío, propina y ajustes", quantity: 1, amount: 20 },
  ]);
});

test("valida configuración y confirmaciones de Mercado Pago", () => {
  assert.equal(mercadoPagoConfiguration({}).enabled, false);
  assert.equal(mercadoPagoExternalReference(42), "ML-ORDER:42");
  assert.equal(mapMercadoPagoPaymentStatus("approved"), "PAID");
  assert.equal(mapMercadoPagoPaymentStatus("in_process"), "PENDING");
  assert.equal(mapMercadoPagoPaymentStatus("rejected"), "FAILED");
  assert.deepEqual(validateMercadoPagoPayment({ external_reference: "ML-ORDER:42", transaction_amount: 189.5, currency_id: "MXN", status: "approved" }, { orderId: 42, amount: 189.5, currency: "MXN" }), { externalReference: "ML-ORDER:42", amount: 189.5, currency: "MXN", status: "PAID" });
  assert.throws(() => validateMercadoPagoPayment({ external_reference: "ML-ORDER:99", transaction_amount: 189.5, currency_id: "MXN" }, { orderId: 42, amount: 189.5, currency: "MXN" }), /referencia externa/);
  assert.throws(() => mercadoPagoConfiguration({ MERCADO_PAGO_MODE: "production" }, { isProduction: true }), /ACCESS_TOKEN/);
});

test("crea preferencias y reembolsos Mercado Pago mediante un adaptador inyectable", async () => {
  let preferenceRequest;
  let refundRequest;
  const gateway = createMercadoPagoGateway({ MERCADO_PAGO_MODE: "sandbox", MERCADO_PAGO_ACCESS_TOKEN: "TEST-token", MERCADO_PAGO_WEBHOOK_SECRET: "test-signature-secret", APP_BASE_URL: "https://cafe.example" }, { clients: {
    preference: { create: async (request) => { preferenceRequest = request; return { id: "pref-1", sandbox_init_point: "https://sandbox.mercadopago.example/pref-1" }; } },
    payment: { get: async ({ id }) => ({ id, status: "approved" }) },
    refund: { create: async (request) => { refundRequest = request; return { id: "refund-1", status: "approved" }; }, total: async () => ({ id: "refund-total", status: "approved" }) },
  } });
  const preference = await gateway.createPreference({ order: { id: 8, folio: "ML-8", email: "cliente@example.com", currency: "MXN", total: 250, items: [{ id: 1 }] }, idempotencyKey: "checkout-8" });
  assert.equal(preference.id, "pref-1");
  assert.equal(preferenceRequest.body.external_reference, "ML-ORDER:8");
  assert.equal(preferenceRequest.body.items[0].unit_price, 250);
  assert.equal(preferenceRequest.requestOptions.idempotencyKey, "checkout-8");
  await gateway.refundPayment({ paymentId: "99", amount: 75, idempotencyKey: "refund-8" });
  assert.equal(refundRequest.payment_id, "99");
  assert.equal(refundRequest.body.amount, 75);
  assert.equal(refundRequest.requestOptions.idempotencyKey, "refund-8");
  const dataId = "99", requestId = "request-99", ts = "1700000000000";
  const hash = createHmac("sha256", "test-signature-secret").update(`id:${dataId};request-id:${requestId};ts:${ts};`).digest("hex");
  assert.equal(gateway.validateWebhook({ xSignature: `ts=${ts},v1=${hash}`, xRequestId: requestId, dataId }), true);
  assert.throws(() => gateway.validateWebhook({ xSignature: `ts=${ts},v1=${"0".repeat(64)}`, xRequestId: requestId, dataId }), /Invalid webhook signature/);
});

test("genera tokens opacos y almacena sólo su hash", () => {
  const generated = createTrackingToken(new Date("2026-07-17T00:00:00.000Z"), 24);
  assert.notEqual(generated.token, generated.tokenHash);
  assert.equal(generated.tokenHash, hashTrackingToken(generated.token));
  assert.equal(generated.expiresAt.toISOString(), "2026-07-18T00:00:00.000Z");
  assert.throws(() => createTrackingToken(new Date(), 0), /vigencia/);
});

test("controla tareas e incidencias de producción", () => {
  assert.equal(normalizeProductionTaskStatus("En preparación"), "IN_PROGRESS");
  assert.equal(productionTaskStatusLabel("COMPLETED"), "Terminada");
  assert.equal(canTransitionProductionTask("QUEUED", "IN_PROGRESS"), true);
  assert.equal(canTransitionProductionTask("COMPLETED", "IN_PROGRESS"), true);
  assert.equal(canTransitionProductionTask("COMPLETED", "BLOCKED"), false);
  assert.deepEqual(validateProductionIssue({ tipo: "SUBSTITUTION", descripcion: "Falta leche regular", sustitucion: "Leche de avena", ajustePrecio: 5 }), {
    type: "SUBSTITUTION", description: "Falta leche regular", substitution: "Leche de avena", priceAdjustment: 5,
  });
  assert.throws(() => validateProductionIssue({ tipo: "SUBSTITUTION", descripcion: "Falta leche regular" }), /sustitución/);
});

test("calcula y valida el arqueo de caja", () => {
  assert.equal(normalizeRegisterCode("Caja 1"), "CAJA-1");
  assert.equal(validateCashAmount("250.555"), 250.56);
  assert.deepEqual(signedCashMovement("CASH_OUT", 20), { type: "CASH_OUT", amount: -20 });
  assert.deepEqual(signedCashMovement("ADJUSTMENT", -5), { type: "ADJUSTMENT", amount: -5 });
  assert.deepEqual(cashShiftSummary({ countedCash: 320, movements: [
    { type: "OPENING_FLOAT", amount: 200 }, { type: "CASH_SALE", amount: 150 }, { type: "CASH_OUT", amount: -20 }, { type: "CASH_REFUND", amount: -10 },
  ] }), { expectedCash: 320, countedCash: 320, difference: 0, salesCash: 150, refundsCash: 10 });
  assert.throws(() => validateCashAmount(-1), /monto/);
});

test("valida pausas y capacidad operativa", () => {
  const now = new Date("2026-07-17T12:00:00.000Z");
  assert.equal(isOperationalPauseActive({ startsAt: "2026-07-17T11:00:00.000Z", endsAt: "2026-07-17T13:00:00.000Z", endedAt: null }, now), true);
  assert.equal(isOperationalPauseActive({ startsAt: "2026-07-17T11:00:00.000Z", endedAt: now }, now), false);
  assert.deepEqual(validateOperationalPause({ alcance: "FULFILLMENT", modalidad: "DINE_IN", motivo: "Capacidad temporal completa", terminaEn: "2026-07-17T13:00:00.000Z" }, now), { scope: "FULFILLMENT", fulfillmentMode: "DINE_IN", stationId: null, reason: "Capacidad temporal completa", endsAt: new Date("2026-07-17T13:00:00.000Z") });
  assert.equal(validateStationCapacity(12), 12);
  assert.throws(() => validateStationCapacity(0), /capacidad/);
});

test("convierte unidades, valida recetas y asigna lotes FEFO", () => {
  const gram = { dimension: "MASS", baseFactor: 1 };
  const kilogram = { dimension: "MASS", baseFactor: 1000 };
  assert.equal(convertQuantity(2, kilogram, gram), 2000);
  assert.equal(lotAvailableQuantity({ quantityOnHand: 10, reservedQuantity: 3.25 }), 6.75);
  assert.deepEqual(applyInventoryDelta({ quantityOnHand: 10, reservedQuantity: 2 }, { quantityDelta: -3, reservedDelta: -1 }), { quantityOnHand: 7, reservedQuantity: 1, availableQuantity: 6 });
  assert.deepEqual(allocateFefo([{ id: 2, status: "ACTIVE", expiresAt: "2026-08-01", quantityOnHand: 5, reservedQuantity: 0 }, { id: 1, status: "ACTIVE", expiresAt: "2026-07-20", quantityOnHand: 3, reservedQuantity: 1 }], 4, new Date("2026-07-17")), [{ lotId: 1, quantity: 2 }, { lotId: 2, quantity: 2 }]);
  assert.deepEqual(validateRecipeComponents([{ ingredienteId: 4, cantidad: 18, mermaPorcentaje: 2 }]), [{ ingredientId: 4, quantity: 18, wastePercent: 2 }]);
  assert.throws(() => applyInventoryDelta({ quantityOnHand: 1, reservedQuantity: 0 }, { quantityDelta: -2 }), /inválidas/);
});

test("evalúa promociones combinables y movimientos de fidelización", () => {
  const now = new Date("2026-07-17T12:00:00.000Z");
  const base = { status: "ACTIVE", startsAt: "2026-07-01", endsAt: "2026-08-01", minimumSubtotal: 100, channels: ["WEB"], fulfillmentModes: ["PICKUP"], usageLimit: null, perUserLimit: null };
  const context = { subtotal: 200, eligibleSubtotal: 200, deliveryFee: 30, channel: "WEB", fulfillmentMode: "PICKUP", couponCode: "VERANO" };
  const percentage = { ...base, id: 1, code: "VERANO", type: "PERCENTAGE", value: 10, maximumDiscount: 15, couponRequired: true, stackPolicy: "STACKABLE", priority: 10 };
  const fixed = { ...base, id: 2, code: "FIJO", type: "FIXED_AMOUNT", value: 12, maximumDiscount: null, couponRequired: false, stackPolicy: "STACKABLE", priority: 20 };
  const exclusive = { ...base, id: 3, code: "VIP", type: "FIXED_AMOUNT", value: 20, maximumDiscount: null, couponRequired: false, stackPolicy: "EXCLUSIVE", priority: 1 };
  assert.equal(promotionIsEligible(percentage, context, now), true);
  assert.equal(promotionDiscount(percentage, context), 15);
  assert.deepEqual(selectPromotions([percentage, fixed, exclusive], context, now).map((entry) => [entry.promotion.id, entry.discount]), [[1, 15], [2, 12]]);
  assert.equal(calculatePointsEarned(123.99, 1), 123);
  const expiredAt = new Date("2026-01-01T00:00:00.000Z");
  assert.deepEqual(calculateExpiringBatches([
    { id: 1, type: "ADJUST", pointsDelta: 20, reservedDelta: 0, createdAt: new Date("2025-01-01T00:00:00.000Z") },
    { id: 2, type: "EARN", pointsDelta: 100, reservedDelta: 0, expiresAt: expiredAt, createdAt: new Date("2025-02-01T00:00:00.000Z") },
    { id: 3, type: "REDEEM", pointsDelta: 0, reservedDelta: -45, createdAt: new Date("2025-03-01T00:00:00.000Z") },
    { id: 4, type: "EARN", pointsDelta: 30, reservedDelta: 0, expiresAt: new Date("2027-01-01T00:00:00.000Z"), createdAt: new Date("2025-04-01T00:00:00.000Z") },
  ], new Date("2026-07-01T00:00:00.000Z")), [{ sourceTransactionId: 2, points: 75, expiresAt: expiredAt }]);
  assert.deepEqual(applyLoyaltyDelta({ availablePoints: 100, reservedPoints: 0, lifetimePoints: 100 }, { pointsDelta: -40, reservedDelta: 40 }), { availablePoints: 60, reservedPoints: 40, lifetimePoints: 100 });
  assert.throws(() => applyLoyaltyDelta({ availablePoints: 10, reservedPoints: 0, lifetimePoints: 10 }, { pointsDelta: -11 }), /inválido/);
});
