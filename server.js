import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash, randomUUID } from "node:crypto";
import bodyParser from "body-parser";
import session from "express-session";
import mysqlSessionFactory from "express-mysql-session";
import multer from "multer";
import bcrypt from "bcryptjs";
import { OAuth2Client } from "google-auth-library";
import { prisma, databaseOptions, disconnectDatabase } from "./db/prisma.js";
import { calculateCartTotal, calculateCheckoutTotals, discountedPrice, roundMoney } from "./src/domain/money.js";
import {
  canTransitionOrder,
  deliveryRequiresPayment,
  normalizeOrderStatus,
  orderStatusLabel,
  paymentStatusLabel,
} from "./src/domain/order-workflow.js";
import { parseId, parseIdList, validatePassword } from "./src/http/validation.js";
import { CAPABILITIES, capabilitiesForRole, hasCapability } from "./src/security/capabilities.js";
import { recordAudit } from "./src/governance/audit.js";
import { createAccountToken, hashAccountToken } from "./src/identity/account-tokens.js";
import { addressDto, addressInput, profileDto, profileUpdateInput } from "./src/identity/profile.js";
import { capacityWindow, resolveRequestedServiceTime } from "./src/domain/fulfillment.js";
import { fullRefundItems, paymentProviderForMethod, paymentStatusAfterRefund, validateRefundAmount } from "./src/payments/ledger.js";
import { createMercadoPagoGateway, mercadoPagoExternalReference, validateMercadoPagoPayment } from "./src/payments/mercado-pago.js";
import { createTrackingToken, hashTrackingToken } from "./src/orders/tracking-token.js";
import { canTransitionProductionTask, normalizeProductionTaskStatus, productionTaskStatusLabel, validateProductionIssue } from "./src/operations/production.js";
import { cashShiftSummary, normalizeRegisterCode, signedCashMovement, validateCashAmount } from "./src/pos/cash-shift.js";
import { isOperationalPauseActive, validateOperationalPause, validateStationCapacity } from "./src/operations/capacity.js";
import { allocateFefo, applyInventoryDelta, lotAvailableQuantity, validateRecipeComponents } from "./src/inventory/ledger.js";
import { applyLoyaltyDelta, calculateExpiringBatches, calculatePointsEarned, selectPromotions } from "./src/promotions/engine.js";
import { canTransitionDelivery, deliveryRecipientSnapshot, evaluateDeliveryCoverage } from "./src/delivery/workflow.js";
import { defaultSupportPriority, supportSlaDueAt, supportSlaState } from "./src/support/workflow.js";
import { notificationPreferenceAllows, notificationRetryAt, renderNotificationTemplate } from "./src/notifications/queue.js";
import { createEmailTransport, emailTransportConfiguration } from "./src/notifications/email-transport.js";
import { buildSalesReport, reconcileCash } from "./src/analytics/report.js";
import { consumeRecoveryCode, decryptTotpSecret, encryptTotpSecret, generateRecoveryCodes, generateTotpSecret, hashRecoveryCode, totpAuthUri, verifyTotp } from "./src/security/totp.js";
import {
  branchPaused,
  canonicalCategoryName,
  categoryAvailableForContext,
  effectiveProductOffer,
  normalizeChannel,
  normalizeFulfillmentMode,
  productBelongsToCategory,
  slugifyCategory,
} from "./src/catalog/context.js";
import { syncLegacyProductStockProjection } from "./src/catalog/stock.js";
import { authoritativeAddonGroups, authoritativeAddonIds, syncDefaultAddonGroup, validateAddonSelection } from "./src/catalog/addons.js";
import { rankAutomaticallyFeatured } from "./src/catalog/popularity.js";
import { consumeRateLimit } from "./src/security/rate-limit.js";
import { extensionForImageMime, verifyImageUpload } from "./src/security/image-upload.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";
const mercadoPago = createMercadoPagoGateway(process.env, { isProduction });
const mfaRequired = isProduction || String(process.env.MFA_REQUIRED || "false").toLowerCase() === "true";
const mfaMasterSecret = process.env.SESSION_SECRET || "development-only-session-secret";
const emailTransport = createEmailTransport({ isProduction });
const operationalMetrics = { startedAt: new Date(), requests: 0, errors: 0, totalDurationMs: 0, status: { "2xx": 0, "3xx": 0, "4xx": 0, "5xx": 0 } };

app.disable("x-powered-by");
const trustProxyHops = Math.max(0, Number.parseInt(process.env.TRUST_PROXY_HOPS || "0", 10) || 0);
if (trustProxyHops) app.set("trust proxy", trustProxyHops);
app.use((req, res, next) => {
  if (req.url === "/api/v1") req.url = "/api";
  else if (req.url.startsWith("/api/v1/")) req.url = `/api/${req.url.slice("/api/v1/".length)}`;
  if (req.url === "/api" || req.url.startsWith("/api/")) res.setHeader("API-Version", "1");
  next();
});
app.use((req, res, next) => {
  req.correlationId = randomUUID();
  res.setHeader("X-Correlation-Id", req.correlationId);
  const contentSecurityPolicy = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
    "script-src 'self' https://accounts.google.com https://cdn.jsdelivr.net",
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com data:",
    "img-src 'self' data: blob:",
    "connect-src 'self' https://accounts.google.com",
    "frame-src https://accounts.google.com",
    "manifest-src 'self'",
    "worker-src 'self' blob:",
    ...(isProduction ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
  res.setHeader("Content-Security-Policy", contentSecurityPolicy);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
  res.setHeader("Cross-Origin-Resource-Policy", "same-site");
  res.setHeader("X-Permitted-Cross-Domain-Policies", "none");
  if (isProduction) res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  next();
});

app.use((req, res, next) => {
  const started = process.hrtime.bigint();
  res.once("finish", () => {
    const durationMs = Number(process.hrtime.bigint() - started) / 1e6;
    operationalMetrics.requests += 1;
    operationalMetrics.totalDurationMs += durationMs;
    const statusGroup = `${Math.floor(res.statusCode / 100)}xx`;
    operationalMetrics.status[statusGroup] = (operationalMetrics.status[statusGroup] || 0) + 1;
    if (res.statusCode >= 500) operationalMetrics.errors += 1;
    const logMode = String(process.env.REQUEST_LOG_MODE || (isProduction ? "all" : "errors")).toLowerCase();
    if (logMode === "all" || (logMode === "errors" && res.statusCode >= 500)) console.log(JSON.stringify({ type: "http_request", correlationId: req.correlationId, method: req.method, path: req.path.replace(/\d+/g, ":id"), status: res.statusCode, durationMs: Number(durationMs.toFixed(2)), at: new Date().toISOString() }));
  });
  next();
});

const uploadDir = path.join(__dirname, "public", "img", "productos");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => callback(null, uploadDir),
  filename: (_req, file, callback) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    callback(null, `producto-${uniqueSuffix}${extensionForImageMime(file.mimetype) || ".bin"}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, callback) => {
    const allowed = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);
    callback(allowed.has(file.mimetype) ? null : new Error("Formato de imagen no permitido."), allowed.has(file.mimetype));
  },
});

function productImageUpload(req, res, next) {
  upload.single("imagen")(req, res, (error) => {
    if (error) return next(error);
    if (!req.file) return next();
    try {
      const sample = fs.readFileSync(req.file.path).subarray(0, 64);
      const verification = verifyImageUpload(sample, req.file.mimetype);
      if (!verification.valid) {
        fs.unlinkSync(req.file.path);
        req.file = undefined;
        return next(Object.assign(new Error("El contenido del archivo no coincide con una imagen permitida."), { status: 400 }));
      }
      return next();
    } catch (uploadError) {
      if (req.file?.path && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      req.file = undefined;
      return next(Object.assign(new Error("No fue posible validar la imagen cargada."), { status: 400, cause: uploadError }));
    }
  });
}

app.use(bodyParser.json({ limit: "1mb" }));
app.use(bodyParser.urlencoded({ extended: true }));

app.use((req, res, next) => {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) return next();
  if (req.path === "/api/webhooks/mercado-pago") return next();
  const fetchSite = String(req.get("Sec-Fetch-Site") || "").toLowerCase();
  if (fetchSite === "cross-site") return res.status(403).json({ error: "Solicitud entre sitios bloqueada." });
  const origin = req.get("Origin");
  if (origin) {
    try { if (new URL(origin).host !== req.get("Host")) return res.status(403).json({ error: "Origen de solicitud no autorizado." }); }
    catch { return res.status(403).json({ error: "Origen de solicitud no válido." }); }
  }
  next();
});

const MySQLStore = mysqlSessionFactory(session);
const sessionStore = new MySQLStore({
  ...databaseOptions,
  clearExpired: true,
  checkExpirationInterval: 15 * 60 * 1000,
  expiration: 30 * 60 * 1000,
  createDatabaseTable: true,
  charset: "utf8mb4_bin",
});

app.use(
  session({
    name: "mokka.sid",
    secret: process.env.SESSION_SECRET || "development-only-session-secret",
    store: sessionStore,
    proxy: trustProxyHops > 0,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      sameSite: "lax",
      secure: isProduction,
      maxAge: 30 * 60 * 1000,
    },
  }),
);

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function rateLimit({ windowMs = 15 * 60_000, max = 10, scope }) {
  return asyncRoute(async (req, res, next) => {
    const identity = String(req.body?.email || req.body?.usuario || "anonymous").trim().toLowerCase().slice(0, 191);
    const bucket = await consumeRateLimit(prisma, {
      scope,
      ip: req.ip,
      identity,
      secret: process.env.SESSION_SECRET || "development-only-session-secret",
      windowMs,
      max,
    });
    res.setHeader("RateLimit-Limit", max);
    res.setHeader("RateLimit-Remaining", bucket.remaining);
    res.setHeader("RateLimit-Reset", Math.ceil(bucket.expiresAt.getTime() / 1000));
    if (!bucket.allowed) {
      res.setHeader("Retry-After", bucket.retryAfterSeconds);
      return res.status(429).json({ error: "Demasiados intentos. Espera antes de volver a probar." });
    }
    return next();
  });
}

const limitCustomerAuth = rateLimit({ scope: "customer-auth", max: 12 });
const limitAdminAuth = rateLimit({ scope: "admin-auth", max: 8, windowMs: 30 * 60_000 });
const limitAccountRecovery = rateLimit({ scope: "account-recovery", max: 5, windowMs: 30 * 60_000 });

function generateOrderFolio(date = new Date()) {
  const day = date.toISOString().slice(0, 10).replaceAll("-", "");
  return `ML-${day}-${randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase()}`;
}

function checkoutIdempotency(req, method, tipPercent) {
  const supplied = req.get("Idempotency-Key") || req.body.claveIdempotencia;
  const key = String(supplied || randomUUID()).trim();
  if (key.length < 8 || key.length > 100 || !/^[A-Za-z0-9._:-]+$/.test(key)) {
    throw Object.assign(new Error("La clave de idempotencia no es válida."), { status: 400 });
  }
  const requestHash = createHash("sha256").update(JSON.stringify({
    method,
    tipPercent,
    addressId: req.body.direccionId || null,
    scheduledFor: req.body.programadoPara || null,
    tableReference: String(req.body.referenciaMesa || "").trim(),
    customerNotes: String(req.body.notasPedido || "").trim(),
    couponCode: String(req.body.cupon || "").trim().toUpperCase(),
    redeemPoints: Number(req.body.puntosCanjear || 0),
  })).digest("hex");
  return { key, requestHash };
}

function noStore(_req, res, next) {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  next();
}

function regenerateSession(req) {
  return new Promise((resolve, reject) => req.session.regenerate((error) => error ? reject(error) : resolve()));
}

function saveSession(req) {
  return new Promise((resolve, reject) => req.session.save((error) => error ? reject(error) : resolve()));
}

function requireUser(req, res, next) {
  if (req.session?.userId) return next();
  return res.status(401).json({ error: "Inicia sesión o continúa como invitado." });
}

function requireRegisteredUser(req, res, next) {
  if (req.session?.userId && !req.session.isGuest) return next();
  return res.status(401).json({ error: "Inicia sesión para realizar esta acción." });
}

function requireMfaSetupSession(req, res, next) {
  if (req.session?.userId && req.session?.mfaSetupRequired) return next();
  return res.status(401).json({ error: "La sesión de configuración MFA no está disponible." });
}

function requireCapability(capability) {
  return (req, res, next) => {
    if (mfaRequired && req.session?.isAdmin && !req.session?.mfaVerified) return res.status(403).json({ error: "Completa la verificación MFA para continuar." });
    if (req.session?.isAdmin && hasCapability(req.session.userRole, capability)) return next();
    if (req.accepts("json") && !req.accepts("html")) {
      return res.status(req.session?.userId ? 403 : 401).json({ error: "Acceso administrativo no autorizado." });
    }
    return res.redirect("/admin/login");
  };
}

const requireAdmin = requireCapability(CAPABILITIES.BACKOFFICE_ACCESS);
const requireSettingsManage = requireCapability(CAPABILITIES.SETTINGS_MANAGE);
const requireUsersManage = requireCapability(CAPABILITIES.USERS_MANAGE);
const requireOrdersRead = requireCapability(CAPABILITIES.ORDERS_READ);
const requireOrdersUpdate = requireCapability(CAPABILITIES.ORDERS_UPDATE);
const requireCashCollection = requireCapability(CAPABILITIES.PAYMENTS_COLLECT_CASH);
const requireCashShiftsManage = requireCapability(CAPABILITIES.CASH_SHIFTS_MANAGE);
const requirePosSalesCreate = requireCapability(CAPABILITIES.POS_SALES_CREATE);
const requirePaymentsRefund = requireCapability(CAPABILITIES.PAYMENTS_REFUND);
const requireProductsManage = requireCapability(CAPABILITIES.PRODUCTS_MANAGE);
const requireInventoryUpdate = requireCapability(CAPABILITIES.INVENTORY_UPDATE);
const requirePurchasesManage = requireCapability(CAPABILITIES.PURCHASES_MANAGE);
const requirePurchasesApprove = requireCapability(CAPABILITIES.PURCHASES_APPROVE);
const requirePromotionsManage = requireCapability(CAPABILITIES.PROMOTIONS_MANAGE);
const requireLoyaltyAdjust = requireCapability(CAPABILITIES.LOYALTY_ADJUST);
const requireDeliveryManage = requireCapability(CAPABILITIES.DELIVERY_MANAGE);
const requireDeliveryExecute = requireCapability(CAPABILITIES.DELIVERY_EXECUTE);
const requireSupportManage = requireCapability(CAPABILITIES.SUPPORT_MANAGE);
const requireNotificationsManage = requireCapability(CAPABILITIES.NOTIFICATIONS_MANAGE);
const requireBranchesManage = requireCapability(CAPABILITIES.BRANCHES_MANAGE);
const requireReviewsModerate = requireCapability(CAPABILITIES.REVIEWS_MODERATE);
const requireSuggestionsManage = requireCapability(CAPABILITIES.SUGGESTIONS_MANAGE);
const requireAuditRead = requireCapability(CAPABILITIES.AUDIT_READ);
const requireReportsRead = requireCapability(CAPABILITIES.REPORTS_READ);
const requireReportsExport = requireCapability(CAPABILITIES.REPORTS_EXPORT);

function customerDto(user) {
  return {
    id: user.id,
    nombre: user.name,
    email: user.email,
    foto: user.photo || "",
    tipo: user.provider === "GUEST" ? "invitado" : "usuario",
    correoVerificado: Boolean(user.emailVerifiedAt),
  };
}

function establishCustomerSession(req, user) {
  req.session.userId = user.id;
  req.session.userRole = user.role;
  req.session.isGuest = user.provider === "GUEST";
}

function reviewDto(review) {
  return {
    id: review.id,
    usuario: review.displayName,
    foto: review.photo || "",
    estrellas: review.rating,
    calificacion: review.rating,
    comentario: review.comment,
    fecha: review.createdAt.toISOString(),
    actualizada: review.updatedAt?.toISOString() || review.createdAt.toISOString(),
    compraVerificada: Boolean(review.verifiedPurchase),
    estado: review.status || "PUBLISHED",
    motivoModeracion: review.moderationReason || "",
    pedidoId: review.orderId || null,
  };
}

function productDto(product) {
  const reviews = (product.reviews || []).map(reviewDto);
  const relationLikeCount = product._count?.likes || 0;
  const effective = effectiveProductOffer(product);
  const recipe = product.recipeVersions?.[0];
  const recipeCapacity = recipe
    ? Math.max(0, Math.floor(Math.min(...recipe.components.map((component) => {
      const required = Number(component.quantity) * (1 + Number(component.wastePercent) / 100) / Number(recipe.yieldQuantity || 1);
      const available = component.ingredient.lots.reduce((sum, lot) => sum + lotAvailableQuantity(lot), 0);
      return required > 0 ? available / required : Number.MAX_SAFE_INTEGER;
    }))))
    : null;
  const ingredientAvailable = recipeCapacity === null || recipeCapacity > 0;
  const available = effective.available && ingredientAvailable && categoryAvailableForContext(product);
  const effectiveStock = recipeCapacity === null ? effective.stock : Math.min(effective.stock, recipeCapacity);
  const addonGroups = authoritativeAddonGroups(product);
  return {
    id: product.id,
    nombre: product.name,
    descripcion: product.description,
    precio: effective.price,
    imagen: product.image,
    categoria: canonicalCategoryName(product),
    categoriaId: product.categoryId || null,
    destacado: Boolean(product.featuredManual || product.featuredAutomatic),
    destacadoManual: Boolean(product.featuredManual),
    destacadoAutomatico: Boolean(product.featuredAutomatic),
    destacadoCalculadoEn: product.featuredAutomaticCalculatedAt || null,
    popularidadHistorica: Number(product.popularityBaseline || 0),
    descuento: product.discountPercent,
    stock: available ? effectiveStock : 0,
    activo: product.active,
    disponible: available,
    capacidadPorIngredientes: recipeCapacity,
    sucursalId: effective.offer?.branchId || null,
    canal: effective.offer?.channel || null,
    variantes: (product.variants || []).map((variant) => ({
      id: variant.id,
      nombre: variant.name,
      diferenciaPrecio: Number(variant.priceDelta),
      predeterminada: variant.isDefault,
    })),
    gruposModificadores: (product.modifierGroups || []).map((link) => ({
      id: link.group.id,
      nombre: link.group.name,
      descripcion: link.group.description,
      minimo: link.group.minSelections,
      maximo: link.group.maxSelections,
      obligatorio: link.group.required,
      opciones: link.group.options.map((option) => ({
        id: option.id,
        nombre: option.name,
        diferenciaPrecio: Number(option.priceDelta),
        predeterminada: option.isDefault,
      })),
    })),
    alergenos: (product.allergens || []).map((entry) => ({
      codigo: entry.allergen.code,
      nombre: entry.allergen.name,
      puedeContener: entry.mayContain,
    })),
    etiquetasDieteticas: (product.dietaryTags || []).map((entry) => ({
      codigo: entry.tag.code,
      nombre: entry.tag.name,
    })),
    sugerencias: (product.suggestionsFrom || []).map((entry) => entry.suggestedId),
    extrasPermitidos: authoritativeAddonIds(product),
    gruposExtras: addonGroups.map((group) => ({
      id: group.id,
      codigo: group.code,
      nombre: group.name,
      descripcion: group.description,
      minimo: group.minSelections,
      maximo: group.maxSelections,
      obligatorio: group.required,
      opciones: group.items.filter((item) => item.active !== false).map((item) => ({
        productoId: item.extraProductId,
        precioAlternativo: item.priceOverride === null || item.priceOverride === undefined ? null : Number(item.priceOverride),
      })),
    })),
    likes: relationLikeCount,
    likedByMe: Boolean(product.likes?.length),
    favoritedByMe: Boolean(product.favorites?.length),
    resenas: reviews,
    "reseñas": reviews,
  };
}

function productInclude(userId, context = {}) {
  return {
    suggestionsFrom: { orderBy: { position: "asc" } },
    allowedExtrasFrom: true,
    addonGroups: {
      orderBy: { sortOrder: "asc" },
      include: {
        group: {
          include: { items: { where: { active: true }, orderBy: [{ sortOrder: "asc" }, { extraProductId: "asc" }] } },
        },
      },
    },
    reviews: { where: { status: "PUBLISHED" }, orderBy: { createdAt: "desc" } },
    _count: { select: { likes: true } },
    likes: userId ? { where: { userId }, select: { userId: true } } : false,
    favorites: userId ? { where: { userId }, select: { userId: true } } : false,
    categoryEntity: context.branchId
      ? { include: { branchRules: { where: { branchId: context.branchId }, take: 1 } } }
      : true,
    branchOffers: context.branchId
      ? { where: { branchId: context.branchId, channel: context.channel || "WEB" }, take: 1 }
      : false,
    variants: { where: { active: true }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] },
    modifierGroups: {
      orderBy: { sortOrder: "asc" },
      include: {
        group: {
          include: { options: { where: { active: true }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] } },
        },
      },
    },
    allergens: { include: { allergen: true } },
    dietaryTags: { include: { tag: true } },
    recipeVersions: context.branchId
      ? {
          where: { status: "ACTIVE" },
          orderBy: { version: "desc" },
          take: 1,
          include: {
            components: {
              include: {
                ingredient: {
                  include: {
                    lots: {
                      where: { branchId: context.branchId, status: "ACTIVE", OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
                    },
                  },
                },
              },
            },
          },
        }
      : false,
  };
}

async function resolveCatalogContext(input = {}) {
  const now = new Date();
  const channel = normalizeChannel(input.canal || input.channel);
  const fulfillmentMode = normalizeFulfillmentMode(input.modalidad || input.fulfillmentMode);
  const requestedBranch = input.sucursal || input.branch;
  const branch = await prisma.branch.findFirst({
    where: requestedBranch
      ? { active: true, OR: [{ code: String(requestedBranch) }, ...(Number.isInteger(Number(requestedBranch)) ? [{ id: Number(requestedBranch) }] : [])] }
      : { active: true },
    include: { channels: true, operationalPauses: { where: { endedAt: null, startsAt: { lte: now }, OR: [{ endsAt: null }, { endsAt: { gt: now } }] } } },
    orderBy: requestedBranch ? undefined : [{ isDefault: "desc" }, { id: "asc" }],
  });
  if (!branch) throw Object.assign(new Error("No hay una sucursal activa disponible."), { status: 503 });
  const enabled = branch.channels.some((entry) => entry.enabled && entry.channel === channel && entry.fulfillmentMode === fulfillmentMode);
  if (!enabled) throw Object.assign(new Error("La sucursal no ofrece esa modalidad en el canal seleccionado."), { status: 409 });
  if (branchPaused(branch)) throw Object.assign(new Error(branch.pauseReason || "La sucursal está pausada temporalmente."), { status: 409 });
  const pause = branch.operationalPauses.find((entry) => isOperationalPauseActive(entry, now) && (entry.scope === "BRANCH" || (entry.scope === "FULFILLMENT" && entry.fulfillmentMode === fulfillmentMode)));
  if (pause) throw Object.assign(new Error(pause.reason || "La operación está pausada temporalmente."), { status: 409 });
  return { branch, branchId: branch.id, channel, fulfillmentMode };
}

async function getCatalog(userId, includeArchived = false, input = {}) {
  const context = await resolveCatalogContext(input);
  const products = await prisma.product.findMany({
    where: includeArchived ? {} : {
      active: true,
      categoryEntity: { is: { active: true, branchRules: { some: { branchId: context.branchId, active: true } } } },
    },
    include: productInclude(userId, context),
    orderBy: { id: "asc" },
  });
  return products.map(productDto);
}

function branchDto(branch) {
  return {
    id: branch.id,
    codigo: branch.code,
    nombre: branch.name,
    zonaHoraria: branch.timezone,
    direccion: {
      linea1: branch.addressLine1,
      linea2: branch.addressLine2,
      ciudad: branch.city,
      estado: branch.state,
      codigoPostal: branch.postalCode,
      pais: branch.countryCode,
    },
    telefono: branch.phone,
    predeterminada: branch.isDefault,
    pausada: branchPaused(branch),
    pausaHasta: branch.pausedUntil?.toISOString() || null,
    motivoPausa: branch.pauseReason,
    horarios: (branch.regularHours || []).map((entry) => ({
      dia: entry.weekday,
      abre: entry.opensAt,
      cierra: entry.closesAt,
      cerrada: entry.isClosed,
    })),
    horariosEspeciales: (branch.specialHours || []).map((entry) => ({
      fecha: entry.date.toISOString().slice(0, 10),
      abre: entry.opensAt,
      cierra: entry.closesAt,
      cerrada: entry.isClosed,
      nota: entry.note,
    })),
    canales: (branch.channels || []).filter((entry) => entry.enabled).map((entry) => ({
      canal: entry.channel,
      modalidad: entry.fulfillmentMode,
      preparacionMinutos: entry.leadTimeMinutes,
      pedidoMinimo: entry.minimumOrder === null ? null : Number(entry.minimumOrder),
      radioEntregaKm: entry.deliveryRadiusKm === null ? null : Number(entry.deliveryRadiusKm),
      costoEntrega: entry.deliveryFee === null ? null : Number(entry.deliveryFee),
      entregaGratisDesde: entry.freeDeliveryFrom === null ? null : Number(entry.freeDeliveryFrom),
    })),
  };
}

function categoryInput(body, current = {}) {
  const name = String(body.nombre ?? current.name ?? "").trim();
  if (!name) throw Object.assign(new Error("El nombre de la categoría es obligatorio."), { status: 400 });
  const sortOrder = Number(body.orden ?? current.sortOrder ?? 0);
  if (!Number.isInteger(sortOrder)) throw Object.assign(new Error("El orden de la categoría debe ser entero."), { status: 400 });
  return {
    name,
    slug: slugifyCategory(body.slug || name),
    description: body.descripcion === undefined ? current.description : String(body.descripcion || "").trim() || null,
    sortOrder,
    active: body.activa === undefined ? (current.active ?? true) : Boolean(body.activa),
  };
}

function productConfigurationInput(body) {
  if (!Array.isArray(body.variantes) || body.variantes.length > 20) {
    throw Object.assign(new Error("Las variantes deben ser una lista de máximo 20 elementos."), { status: 400 });
  }
  const names = new Set();
  const variants = body.variantes.map((entry, index) => {
    const name = String(entry.nombre || "").trim();
    const normalized = name.toLocaleLowerCase("es-MX");
    const priceDelta = Number(entry.diferenciaPrecio || 0);
    const id = entry.id === undefined || entry.id === null || entry.id === "" ? null : Number(entry.id);
    if (!name || name.length > 100) throw Object.assign(new Error("Cada variante necesita un nombre de máximo 100 caracteres."), { status: 400 });
    if (names.has(normalized)) throw Object.assign(new Error(`La variante ${name} está repetida.`), { status: 400 });
    if (id !== null && (!Number.isInteger(id) || id <= 0)) throw Object.assign(new Error("Uno de los IDs de variante no es válido."), { status: 400 });
    if (!Number.isFinite(priceDelta) || priceDelta < -10000 || priceDelta > 10000) {
      throw Object.assign(new Error(`La diferencia de precio de ${name} no es válida.`), { status: 400 });
    }
    names.add(normalized);
    return {
      id,
      name,
      priceDelta,
      isDefault: Boolean(entry.predeterminada),
      active: entry.activa !== false,
      sortOrder: index,
    };
  });
  const activeVariants = variants.filter((entry) => entry.active);
  if (activeVariants.length && activeVariants.filter((entry) => entry.isDefault).length !== 1) {
    throw Object.assign(new Error("Debe existir exactamente una variante predeterminada entre las variantes activas."), { status: 400 });
  }
  for (const variant of variants) if (!variant.active) variant.isDefault = false;

  const groupIds = [...new Set((Array.isArray(body.gruposModificadoresIds) ? body.gruposModificadoresIds : []).map(Number))];
  if (groupIds.some((id) => !Number.isInteger(id) || id <= 0)) {
    throw Object.assign(new Error("Uno de los grupos de modificadores no es válido."), { status: 400 });
  }
  return { variants, groupIds };
}

function modifierGroupInput(body) {
  const name = String(body.nombre || "").trim();
  const code = slugifyCategory(body.codigo || name).slice(0, 80);
  const minSelections = Number.parseInt(body.minimo ?? 0, 10);
  const maxSelections = Number.parseInt(body.maximo ?? 1, 10);
  if (!name || name.length > 100 || !code) throw Object.assign(new Error("Nombre y código del grupo son obligatorios."), { status: 400 });
  if (!Number.isInteger(minSelections) || !Number.isInteger(maxSelections) || minSelections < 0 || maxSelections < 1 || minSelections > maxSelections || maxSelections > 20) {
    throw Object.assign(new Error("Los mínimos y máximos del grupo no son válidos."), { status: 400 });
  }
  if (!Array.isArray(body.opciones) || !body.opciones.length || body.opciones.length > 50) {
    throw Object.assign(new Error("Configura entre 1 y 50 opciones para el grupo."), { status: 400 });
  }
  const names = new Set();
  const options = body.opciones.map((entry, sortOrder) => {
    const optionName = String(entry.nombre || "").trim();
    const normalized = optionName.toLocaleLowerCase("es-MX");
    const id = entry.id === undefined || entry.id === null || entry.id === "" ? null : Number(entry.id);
    const priceDelta = Number(entry.diferenciaPrecio || 0);
    if (!optionName || optionName.length > 100 || names.has(normalized)) throw Object.assign(new Error("Las opciones necesitan nombres únicos de máximo 100 caracteres."), { status: 400 });
    if (id !== null && (!Number.isInteger(id) || id <= 0)) throw Object.assign(new Error("Uno de los IDs de opción no es válido."), { status: 400 });
    if (!Number.isFinite(priceDelta) || priceDelta < -10000 || priceDelta > 10000) throw Object.assign(new Error(`El precio de ${optionName} no es válido.`), { status: 400 });
    names.add(normalized);
    return { id, name: optionName, priceDelta, isDefault: Boolean(entry.predeterminada), active: entry.activa !== false, sortOrder };
  });
  const activeOptions = options.filter((entry) => entry.active);
  const defaults = activeOptions.filter((entry) => entry.isDefault).length;
  if (activeOptions.length < maxSelections) throw Object.assign(new Error("El máximo no puede superar las opciones activas."), { status: 400 });
  if (defaults > maxSelections || (minSelections > 0 && defaults < minSelections)) {
    throw Object.assign(new Error("Las opciones predeterminadas deben cumplir el mínimo y máximo del grupo."), { status: 400 });
  }
  return {
    group: {
      code,
      name,
      description: String(body.descripcion || "").trim() || null,
      minSelections,
      maxSelections,
      required: minSelections > 0,
      active: body.activa !== false,
      sortOrder: Math.max(0, Number.parseInt(body.orden || 0, 10)),
    },
    options,
  };
}

async function adminConfiguratorDto() {
  const [products, groups] = await Promise.all([
    prisma.product.findMany({
      where: { active: true },
      select: {
        id: true,
        name: true,
        variants: { orderBy: [{ sortOrder: "asc" }, { id: "asc" }] },
        modifierGroups: { orderBy: { sortOrder: "asc" }, select: { groupId: true } },
      },
      orderBy: { name: "asc" },
    }),
    prisma.modifierGroup.findMany({
      where: { active: true },
      include: { options: { where: { active: true }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] } },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    }),
  ]);
  return {
    productos: products.map((product) => ({
      id: product.id,
      nombre: product.name,
      variantes: product.variants.map((variant) => ({
        id: variant.id,
        nombre: variant.name,
        diferenciaPrecio: Number(variant.priceDelta),
        predeterminada: variant.isDefault,
        activa: variant.active,
      })),
      gruposModificadoresIds: product.modifierGroups.map((entry) => entry.groupId),
    })),
    grupos: groups.map((group) => ({
      id: group.id,
      codigo: group.code,
      nombre: group.name,
      descripcion: group.description,
      minimo: group.minSelections,
      maximo: group.maxSelections,
      obligatorio: group.required,
      orden: group.sortOrder,
      opciones: group.options.map((option) => ({ id: option.id, nombre: option.name, diferenciaPrecio: Number(option.priceDelta), predeterminada: option.isDefault })),
    })),
  };
}

function branchRelationsInput(body) {
  const weekdays = new Set(["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"]);
  const regularHours = Array.isArray(body.horarios) ? body.horarios.map((entry) => {
    const weekday = String(entry.dia || "").toUpperCase();
    if (!weekdays.has(weekday)) throw Object.assign(new Error("Uno de los días de horario no es válido."), { status: 400 });
    const opensAt = String(entry.abre || "07:00");
    const closesAt = String(entry.cierra || "21:00");
    if (!/^\d{2}:\d{2}$/.test(opensAt) || !/^\d{2}:\d{2}$/.test(closesAt)) {
      throw Object.assign(new Error("Los horarios deben usar el formato HH:mm."), { status: 400 });
    }
    return { weekday, opensAt, closesAt, isClosed: Boolean(entry.cerrada) };
  }) : null;
  const channels = Array.isArray(body.canales) ? body.canales.map((entry) => ({
    channel: normalizeChannel(entry.canal),
    fulfillmentMode: normalizeFulfillmentMode(entry.modalidad),
    enabled: entry.habilitado === undefined ? true : Boolean(entry.habilitado),
    leadTimeMinutes: Math.max(0, Number.parseInt(entry.preparacionMinutos || 0, 10)),
    minimumOrder: entry.pedidoMinimo === undefined || entry.pedidoMinimo === null ? null : Number(entry.pedidoMinimo),
    deliveryRadiusKm: entry.radioEntregaKm === undefined || entry.radioEntregaKm === null ? null : Number(entry.radioEntregaKm),
    deliveryFee: entry.costoEntrega === undefined || entry.costoEntrega === null ? null : Number(entry.costoEntrega),
    freeDeliveryFrom: entry.entregaGratisDesde === undefined || entry.entregaGratisDesde === null ? null : Number(entry.entregaGratisDesde),
  })) : null;
  return { regularHours, channels };
}

async function refreshAutomaticFeatured() {
  const products = await prisma.product.findMany({
    where: { active: true, branchOffers: { some: { active: true, stock: { gt: 0 } } } },
    include: { _count: { select: { likes: true } } },
  });
  const selectedIds = rankAutomaticallyFeatured(products, 5).map((product) => product.id);
  const calculatedAt = new Date();

  await prisma.$transaction([
    prisma.product.updateMany({ data: { featuredAutomatic: false, featuredAutomaticCalculatedAt: calculatedAt } }),
    prisma.product.updateMany({ where: { id: { in: selectedIds } }, data: { featuredAutomatic: true, featuredAutomaticCalculatedAt: calculatedAt } }),
  ]);
}

async function ensureCart(userId) {
  const existing = await prisma.cart.findUnique({ where: { userId } });
  if (existing?.branchId) {
    return prisma.cart.update({ where: { userId }, data: { status: "ACTIVE" } });
  }
  const context = await resolveCatalogContext();
  return prisma.cart.upsert({
    where: { userId },
    update: { status: "ACTIVE", branchId: context.branchId, channel: context.channel, fulfillmentMode: context.fulfillmentMode },
    create: { userId, status: "ACTIVE", branchId: context.branchId, channel: context.channel, fulfillmentMode: context.fulfillmentMode },
  });
}

const cartInclude = {
  product: { include: { categoryEntity: true } },
  variant: true,
  modifiers: {
    include: { option: { include: { group: true } } },
    orderBy: { id: "asc" },
  },
  extras: { include: { product: true }, orderBy: { id: "asc" } },
};

function cartItemDto(item) {
  return {
    idUnicoItem: item.id,
    usuarioId: item.cart?.userId,
    productoId: item.productId,
    nombre: item.product.name,
    precio: Number(item.unitPrice),
    descuento: item.discountPercent,
    precioFinal: Number(item.finalPrice),
    imagen: item.product.image,
    categoria: canonicalCategoryName(item.product),
    cantidad: item.quantity,
    variante: item.variant ? {
      id: item.variant.id,
      nombre: item.variant.name,
      diferenciaPrecio: Number(item.variant.priceDelta),
    } : null,
    modificadores: item.modifiers.map((modifier) => ({
      id: modifier.optionId,
      grupo: modifier.option.group.name,
      nombre: modifier.option.name,
      diferenciaPrecio: Number(modifier.priceDelta),
      cantidad: modifier.quantity,
    })),
    instrucciones: item.specialInstructions || "",
    extras: item.extras.map((extra) => ({
      id: extra.productId,
      nombre: extra.product.name,
      precio: Number(extra.price),
    })),
  };
}

function calculateCartStockNeeds(items) {
  const needs = new Map();
  for (const item of items) {
    needs.set(item.productId, (needs.get(item.productId) || 0) + item.quantity);
    for (const extra of item.extras || []) {
      needs.set(extra.productId, (needs.get(extra.productId) || 0) + item.quantity);
    }
  }
  return needs;
}

async function resolveProductConfiguration(productId, requestedVariantId, requestedOptionIds) {
  const [variants, links] = await Promise.all([
    prisma.productVariant.findMany({ where: { productId, active: true }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
    prisma.productModifierGroup.findMany({
      where: { productId, group: { active: true } },
      orderBy: { sortOrder: "asc" },
      include: { group: { include: { options: { where: { active: true }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] } } } },
    }),
  ]);
  const variant = requestedVariantId
    ? variants.find((entry) => entry.id === requestedVariantId)
    : variants.find((entry) => entry.isDefault) || variants[0] || null;
  if (requestedVariantId && !variant) throw Object.assign(new Error("La variante no pertenece al producto."), { status: 400 });

  const requested = new Set(requestedOptionIds);
  const consumed = new Set();
  const selectedOptions = [];
  for (const link of links) {
    let selected = link.group.options.filter((option) => requested.has(option.id));
    if (!selected.length && link.group.required) {
      selected = link.group.options.filter((option) => option.isDefault).slice(0, Math.max(1, link.group.minSelections));
    }
    if (selected.length < link.group.minSelections || selected.length > link.group.maxSelections) {
      throw Object.assign(new Error(`Selecciona entre ${link.group.minSelections} y ${link.group.maxSelections} opciones en "${link.group.name}".`), { status: 400 });
    }
    for (const option of selected) {
      consumed.add(option.id);
      selectedOptions.push({ ...option, group: link.group });
    }
  }
  if ([...requested].some((id) => !consumed.has(id))) {
    throw Object.assign(new Error("Uno de los modificadores no pertenece al producto."), { status: 400 });
  }
  return { variant, selectedOptions };
}

function catalogMatchKey(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

async function prepareRepeatedOrder(order, userId) {
  const context = await resolveCatalogContext({
    sucursal: order.branchId,
    canal: order.channel,
    modalidad: order.fulfillmentMode,
  });
  const productIds = [...new Set(order.items.flatMap((item) => [
    item.productId,
    ...(item.extras || []).map((extra) => extra.productId),
  ]).filter(Boolean))];
  const products = await prisma.product.findMany({
    where: { id: { in: productIds }, active: true },
    include: productInclude(userId, context),
  });
  const productsById = new Map(products.map((product) => [product.id, product]));
  const remainingStock = new Map(products.map((product) => [product.id, productDto(product).stock]));
  const warnings = [];
  const lines = [];

  for (const historical of order.items) {
    const product = historical.productId ? productsById.get(historical.productId) : null;
    const current = product ? productDto(product) : null;
    if (!product || !current.disponible) {
      warnings.push(`Se omitiÃ³ "${historical.name}" porque ya no estÃ¡ disponible.`);
      continue;
    }

    const variants = product.variants || [];
    let variant = historical.variantName
      ? variants.find((entry) => catalogMatchKey(entry.name) === catalogMatchKey(historical.variantName))
      : variants.find((entry) => entry.isDefault) || variants[0] || null;
    if (historical.variantName && !variant) {
      variant = variants.find((entry) => entry.isDefault) || variants[0] || null;
      warnings.push(`La variante "${historical.variantName}" de "${historical.name}" cambiÃ³; se usarÃ¡ "${variant?.name || "estÃ¡ndar"}".`);
    }

    const selectedOptionIds = [];
    for (const historicalModifier of historical.modifiers || []) {
      const link = (product.modifierGroups || []).find((entry) => entry.group.active
        && catalogMatchKey(entry.group.name) === catalogMatchKey(historicalModifier.groupName));
      const option = link?.group.options.find((entry) => catalogMatchKey(entry.name) === catalogMatchKey(historicalModifier.optionName));
      if (option) selectedOptionIds.push(option.id);
      else warnings.push(`Se retirÃ³ "${historicalModifier.optionName}" de "${historical.name}"; se aplicarÃ¡ la configuraciÃ³n vigente.`);
    }

    let configuration;
    try {
      configuration = await resolveProductConfiguration(product.id, variant?.id || null, selectedOptionIds);
    } catch (error) {
      warnings.push(`Se omitiÃ³ "${historical.name}" porque su configuraciÃ³n actual requiere revisiÃ³n: ${error.message}`);
      continue;
    }

    const allowedExtraIds = new Set(authoritativeAddonIds(product));
    const extras = [];
    for (const historicalExtra of historical.extras || []) {
      const extra = historicalExtra.productId ? productsById.get(historicalExtra.productId) : null;
      const extraCurrent = extra ? productDto(extra) : null;
      const isAllowed = !allowedExtraIds.size || allowedExtraIds.has(historicalExtra.productId);
      if (extra && productBelongsToCategory(extra, "extras") && extraCurrent.disponible && isAllowed) extras.push(extra);
      else warnings.push(`El extra "${historicalExtra.name}" de "${historical.name}" ya no estÃ¡ disponible y fue retirado.`);
    }

    const requestedQuantity = Math.max(1, Number(historical.quantity || 1));
    const availableQuantities = [remainingStock.get(product.id) || 0, ...extras.map((extra) => remainingStock.get(extra.id) || 0)];
    const quantity = Math.max(0, Math.min(requestedQuantity, ...availableQuantities));
    if (!quantity) {
      warnings.push(`Se omitiÃ³ "${historical.name}" por falta de existencias actuales.`);
      continue;
    }
    if (quantity < requestedQuantity) warnings.push(`La cantidad de "${historical.name}" se ajustÃ³ de ${requestedQuantity} a ${quantity} por existencias actuales.`);
    remainingStock.set(product.id, (remainingStock.get(product.id) || 0) - quantity);
    for (const extra of extras) remainingStock.set(extra.id, (remainingStock.get(extra.id) || 0) - quantity);

    const effective = effectiveProductOffer(product);
    const configuredPrice = effective.price + Number(configuration.variant?.priceDelta || 0);
    lines.push({
      historical,
      product,
      configuration,
      extras,
      quantity,
      configuredPrice,
      finalPrice: discountedPrice({ price: configuredPrice, discountPercent: product.discountPercent }),
    });
  }

  if (!lines.length) throw Object.assign(new Error("NingÃºn producto del pedido anterior estÃ¡ disponible actualmente."), { status: 409 });
  return { context, lines, warnings };
}

async function getCartItems(userId) {
  const cart = await ensureCart(userId);
  const items = await prisma.cartItem.findMany({
    where: { cartId: cart.id },
    include: { ...cartInclude, cart: { select: { userId: true } } },
    orderBy: { createdAt: "asc" },
  });
  return items.map(cartItemDto);
}

async function mergeGuestCart(guestUserId, registeredUserId) {
  if (!guestUserId || guestUserId === registeredUserId) return;
  await prisma.$transaction(async (tx) => {
    const guest = await tx.user.findUnique({ where: { id: guestUserId } });
    if (!guest || guest.provider !== "GUEST") return;

    const [guestCart, registeredCart] = await Promise.all([
      tx.cart.findUnique({ where: { userId: guestUserId } }),
      tx.cart.findUnique({ where: { userId: registeredUserId } }),
    ]);
    if (guestCart && registeredCart) {
      await tx.cartItem.updateMany({ where: { cartId: guestCart.id }, data: { cartId: registeredCart.id } });
      await tx.cart.delete({ where: { id: guestCart.id } });
    } else if (guestCart) {
      await tx.cart.update({ where: { id: guestCart.id }, data: { userId: registeredUserId } });
    }

    const guestFavorites = await tx.productFavorite.findMany({ where: { userId: guestUserId }, select: { productId: true } });
    if (guestFavorites.length) {
      await tx.productFavorite.createMany({
        data: guestFavorites.map(({ productId }) => ({ productId, userId: registeredUserId })),
        skipDuplicates: true,
      });
      await tx.productFavorite.deleteMany({ where: { userId: guestUserId } });
    }
    await tx.productReview.updateMany({ where: { userId: guestUserId }, data: { userId: registeredUserId } });
    await tx.customerSuggestion.updateMany({ where: { userId: guestUserId }, data: { userId: registeredUserId } });
    await tx.order.updateMany({ where: { userId: guestUserId }, data: { userId: registeredUserId } });
    await tx.user.update({
      where: { id: guestUserId },
      data: {
        name: "Invitado fusionado",
        active: false,
        email: null,
        username: null,
        passwordHash: null,
        photo: null,
        providerSub: null,
      },
    });
  });
}

const paymentRelationsInclude = {
  attempts: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
  events: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
  refunds: { include: { items: true }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
};

const orderInclude = {
  items: { include: { extras: true, modifiers: true }, orderBy: { id: "asc" } },
  payment: { include: paymentRelationsInclude },
  events: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
  promotionRedemptions: { include: { promotion: true }, orderBy: { id: "asc" } },
  loyaltyTransactions: { orderBy: { id: "asc" } },
  deliveryAssignment: {
    include: {
      courierProfile: { include: { user: { select: { id: true, name: true, phone: true } } } },
      events: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
    },
  },
  production: {
    include: {
      acceptedBy: { select: { id: true, name: true } },
      tasks: {
        include: {
          station: true,
          assignee: { select: { id: true, name: true } },
          issues: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
        },
        orderBy: [{ station: { sortOrder: "asc" } }, { id: "asc" }],
      },
      issues: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
    },
  },
};

const cashShiftInclude = {
  branch: { select: { id: true, code: true, name: true } },
  openedBy: { select: { id: true, name: true } },
  closedBy: { select: { id: true, name: true } },
  movements: {
    include: { actor: { select: { id: true, name: true } } },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  },
};

function cashShiftDto(shift) {
  if (!shift) return null;
  const summary = cashShiftSummary(shift);
  return {
    id: shift.id,
    version: shift.version,
    estado: shift.status,
    codigoCaja: shift.registerCode,
    sucursal: shift.branch,
    fondoInicial: Number(shift.openingFloat),
    efectivoEsperado: summary.expectedCash,
    efectivoContado: summary.countedCash,
    diferencia: summary.difference,
    ventasEfectivo: summary.salesCash,
    reembolsosEfectivo: summary.refundsCash,
    notasApertura: shift.openingNotes || "",
    notasCierre: shift.closingNotes || "",
    abiertoPor: shift.openedBy,
    cerradoPor: shift.closedBy,
    abiertoEn: shift.openedAt.toISOString(),
    cerradoEn: shift.closedAt?.toISOString() || null,
    movimientos: shift.movements.map((movement) => ({
      id: movement.id,
      tipo: movement.type,
      monto: Number(movement.amount),
      pedidoId: movement.orderId,
      pagoId: movement.paymentId,
      motivo: movement.reason,
      actor: movement.actor,
      fecha: movement.createdAt.toISOString(),
    })),
  };
}

function orderDto(order) {
  return {
    id: order.id,
    folio: order.folio,
    version: order.version,
    usuarioId: order.userId,
    email: order.email || "invitado",
    fecha: order.createdAt.toISOString(),
    sucursalId: order.branchId,
    sucursal: order.branchName,
    canal: order.channel,
    modalidad: order.fulfillmentMode,
    metodoPago: order.payment?.method === "CARD" ? "Mercado Pago" : order.payment?.method === "CARD_TEST" ? "Tarjeta (Prueba)" : "Efectivo",
    estadoPago: paymentStatusLabel(order.payment?.status),
    pago: order.payment ? {
      id: order.payment.id,
      version: order.payment.version,
      proveedor: order.payment.provider,
      estado: order.payment.status,
      monto: Number(order.payment.amount),
      reembolsado: Number(order.payment.refundedAmount || 0),
      referenciaCheckout: order.payment.checkoutReference,
      saldoReembolsable: Math.max(0, Number(order.payment.amount) - Number(order.payment.refundedAmount || 0)),
      intentos: (order.payment.attempts || []).map((attempt) => ({
        id: attempt.id,
        estado: attempt.status,
        proveedor: attempt.provider,
        referencia: attempt.providerReference,
        fecha: attempt.createdAt.toISOString(),
        completado: attempt.completedAt?.toISOString() || null,
      })),
      reembolsos: (order.payment.refunds || []).map((refund) => ({
        id: refund.id,
        estado: refund.status,
        monto: Number(refund.amount),
        motivo: refund.reason,
        fecha: refund.createdAt.toISOString(),
      })),
    } : null,
    moneda: order.currency,
    desglose: {
      subtotalArticulos: Number(order.itemsSubtotal),
      descuento: Number(order.discountTotal),
      impuesto: Number(order.taxTotal),
      envio: Number(order.deliveryFee),
      propina: Number(order.tipTotal),
      total: Number(order.total),
    },
    promociones: (order.promotionRedemptions || []).map((redemption) => ({ id: redemption.promotionId, codigo: redemption.promotion.code, nombre: redemption.promotion.name, descuento: Number(redemption.discountAmount), estado: redemption.status })),
    fidelidad: { movimientos: (order.loyaltyTransactions || []).map((entry) => ({ tipo: entry.type, puntos: entry.pointsDelta, reservados: entry.reservedDelta })) },
    programadoPara: order.scheduledFor?.toISOString() || null,
    prometidoPara: order.promisedAt?.toISOString() || null,
    contextoEntrega: order.fulfillmentDetails || null,
    entrega: order.deliveryAssignment ? {
      id: order.deliveryAssignment.id,
      version: order.deliveryAssignment.version,
      estado: order.deliveryAssignment.status,
      repartidor: order.deliveryAssignment.courierProfile ? { id: order.deliveryAssignment.courierProfile.id, nombre: order.deliveryAssignment.courierProfile.user.name } : null,
      asignadaEn: order.deliveryAssignment.assignedAt?.toISOString() || null,
      recogidaEn: order.deliveryAssignment.pickedUpAt?.toISOString() || null,
      enRutaEn: order.deliveryAssignment.inTransitAt?.toISOString() || null,
      entregadaEn: order.deliveryAssignment.deliveredAt?.toISOString() || null,
      motivoFallo: order.deliveryAssignment.failureReason || null,
      eventos: (order.deliveryAssignment.events || []).map((event) => ({ estado: event.status, fecha: event.createdAt.toISOString() })),
    } : null,
    notasPedido: order.customerNotes || "",
    seguimientoPublicoDisponible: Boolean(order.trackingTokenHash && order.trackingTokenExpiresAt && order.trackingTokenExpiresAt > new Date()),
    produccion: order.production ? {
      id: order.production.id,
      version: order.production.version,
      decision: order.production.status,
      aceptadoPor: order.production.acceptedBy?.name || null,
      aceptadoEn: order.production.acceptedAt?.toISOString() || null,
      rechazadoEn: order.production.rejectedAt?.toISOString() || null,
      motivoRechazo: order.production.rejectionReason || null,
      prometidoPara: order.production.promisedAt?.toISOString() || null,
      tareas: (order.production.tasks || []).map((task) => ({
        id: task.id,
        version: task.version,
        articuloPedidoId: task.orderItemId,
        estacionId: task.stationId,
        estacion: task.station.name,
        colorEstacion: task.station.color,
        estadoCodigo: task.status,
        estado: productionTaskStatusLabel(task.status),
        cantidad: task.quantity,
        responsable: task.assignee?.name || null,
        rehechos: task.remakeCount,
        notas: task.preparationNotes || "",
        iniciadaEn: task.startedAt?.toISOString() || null,
        terminadaEn: task.completedAt?.toISOString() || null,
        incidencias: (task.issues || []).map((issue) => ({
          id: issue.id,
          tipo: issue.type,
          estado: issue.status,
          descripcion: issue.description,
          sustitucion: issue.substitution,
          ajustePrecio: Number(issue.priceAdjustment),
          fecha: issue.createdAt.toISOString(),
        })),
      })),
    } : null,
    eventos: (order.events || []).map((event) => ({
      id: event.id,
      tipo: event.type,
      estadoAnterior: event.fromStatus ? orderStatusLabel(event.fromStatus) : null,
      estado: event.toStatus ? orderStatusLabel(event.toStatus) : null,
      fecha: event.createdAt.toISOString(),
      metadata: event.metadata,
    })),
    productos: order.items.map((item) => {
      const extras = item.extras || [];
      const suffix = extras.length ? ` (Con: ${extras.map((extra) => extra.name).join(", ")})` : "";
      return {
        lineaPedidoId: item.id,
        productoId: item.productId,
        nombre: `${item.name}${suffix}`,
        variante: item.variantName,
        modificadores: (item.modifiers || []).map((modifier) => ({
          grupo: modifier.groupName,
          nombre: modifier.optionName,
          diferenciaPrecio: Number(modifier.priceDelta),
          cantidad: modifier.quantity,
        })),
        instrucciones: item.specialInstructions || "",
        precioUnitario: Number(item.unitPrice),
        cantidad: item.quantity,
        subtotal: Number(item.subtotal),
      };
    }),
    total: Number(order.total),
    estado: orderStatusLabel(order.status),
  };
}

function publicOrderTrackingDto(order) {
  return {
    folio: order.folio,
    sucursal: order.branchName,
    modalidad: order.fulfillmentMode,
    estado: orderStatusLabel(order.status),
    creado: order.createdAt.toISOString(),
    programadoPara: order.scheduledFor?.toISOString() || null,
    prometidoPara: order.promisedAt?.toISOString() || null,
    entrega: order.deliveryAssignment ? { estado: order.deliveryAssignment.status, actualizada: order.deliveryAssignment.updatedAt.toISOString() } : null,
    productos: order.items.map((item) => ({
      nombre: item.name,
      variante: item.variantName,
      cantidad: item.quantity,
    })),
    eventos: (order.events || [])
      .filter((event) => event.toStatus || event.type === "ORDER_CREATED")
      .map((event) => ({
        tipo: event.type,
        estado: event.toStatus ? orderStatusLabel(event.toStatus) : orderStatusLabel("PENDING"),
        fecha: event.createdAt.toISOString(),
      })),
  };
}

async function resolveCheckoutFulfillment(tx, cart, user, settings, channelSettings, body) {
  if (!channelSettings) {
    throw Object.assign(new Error("La modalidad seleccionada ya no está disponible."), { status: 409 });
  }
  const customerNotes = String(body.notasPedido || "").trim();
  if (customerNotes.length > 500) {
    throw Object.assign(new Error("Las notas del pedido no pueden superar 500 caracteres."), { status: 400 });
  }

  const schedule = resolveRequestedServiceTime(body.programadoPara, {
    leadTimeMinutes: channelSettings.leadTimeMinutes,
    allowScheduledOrders: settings?.allowScheduledOrders ?? false,
    maxScheduledDays: settings?.maxScheduledDays ?? 7,
    orderIntervalMinutes: settings?.orderIntervalMinutes ?? 15,
    timeZone: cart.branch?.timezone || "America/Mexico_City",
    regularHours: cart.branch?.regularHours || [],
    specialHours: cart.branch?.specialHours || [],
  });

  let fulfillmentDetails;
  if (cart.fulfillmentMode === "DELIVERY") {
    const addressId = parseId(body.direccionId, "direccionId");
    const address = await tx.userAddress.findFirst({ where: { id: addressId, userId: user.id } });
    const coverage = address ? evaluateDeliveryCoverage(
      { latitude: cart.branch?.latitude, longitude: cart.branch?.longitude },
      { latitude: address.latitude, longitude: address.longitude },
      channelSettings.deliveryRadiusKm,
    ) : null;
    if (!address) throw Object.assign(new Error("Selecciona una dirección guardada que pertenezca a tu cuenta."), { status: 400 });
    if (coverage.status === "OUT_OF_RANGE") throw Object.assign(new Error(`La direcciÃ³n estÃ¡ a ${coverage.distanceKm} km y excede el radio de ${coverage.radiusKm} km.`), { status: 409 });
    if (coverage.status === "COVERED" && !address.validatedAt) await tx.userAddress.update({ where: { id: address.id }, data: { validatedAt: new Date() } });
    fulfillmentDetails = {
      type: "DELIVERY",
      addressId: address.id,
      label: address.label,
      recipientName: address.recipientName,
      phone: address.phone,
      line1: address.line1,
      line2: address.line2,
      city: address.city,
      state: address.state,
      postalCode: address.postalCode,
      countryCode: address.countryCode,
      instructions: address.instructions,
      latitude: address.latitude === null ? null : Number(address.latitude),
      longitude: address.longitude === null ? null : Number(address.longitude),
      coverageStatus: coverage.status,
      distanceKm: coverage.distanceKm,
      radiusKm: coverage.radiusKm,
    };
  } else if (cart.fulfillmentMode === "DINE_IN") {
    const tableReference = String(body.referenciaMesa || "").trim();
    if (tableReference.length > 50) throw Object.assign(new Error("La referencia de mesa no puede superar 50 caracteres."), { status: 400 });
    fulfillmentDetails = { type: "DINE_IN", tableReference: tableReference || null };
  } else {
    fulfillmentDetails = { type: "PICKUP", recipientName: user.name, phone: user.phone || null };
  }

  if (schedule.scheduledFor) {
    const intervalMinutes = settings?.orderIntervalMinutes ?? 15;
    const { start, end } = capacityWindow(schedule.scheduledFor, intervalMinutes);
    const capacity = channelSettings.capacityPerInterval || cart.branch?.capacityPerInterval || 30;
    const reserved = await tx.order.count({
      where: {
        branchId: cart.branchId,
        fulfillmentMode: cart.fulfillmentMode,
        status: { not: "CANCELLED" },
        promisedAt: { gte: start, lt: end },
      },
    });
    if (reserved >= capacity) {
      throw Object.assign(new Error("Ese horario alcanzó su capacidad. Selecciona otro intervalo."), { status: 409 });
    }
  }

  return { ...schedule, fulfillmentDetails, customerNotes: customerNotes || null };
}

async function restoreOrderStock(tx, order) {
  const contextualProductIds = [];
  for (const item of order.items) {
    if (item.productId) {
      if (order.branchId) {
        await tx.branchProductOffer.updateMany({ where: { branchId: order.branchId, productId: item.productId, channel: order.channel }, data: { stock: { increment: item.quantity } } });
        contextualProductIds.push(item.productId);
      } else {
        await tx.product.update({ where: { id: item.productId }, data: { stock: { increment: item.quantity } } });
      }
    }
    for (const extra of item.extras) {
      if (extra.productId) {
        if (order.branchId) {
          await tx.branchProductOffer.updateMany({ where: { branchId: order.branchId, productId: extra.productId, channel: order.channel }, data: { stock: { increment: item.quantity } } });
          contextualProductIds.push(extra.productId);
        } else {
          await tx.product.update({ where: { id: extra.productId }, data: { stock: { increment: item.quantity } } });
        }
      }
    }
  }
  await syncLegacyProductStockProjection(tx, contextualProductIds);
}

async function reverseOrderPromotions(tx, orderId) {
  await tx.promotionRedemption.updateMany({ where: { orderId, status: "APPLIED" }, data: { status: "REVERSED", reversedAt: new Date() } });
}

async function cancelOrderDelivery(tx, orderId, actorUserId, reason) {
  const assignment = await tx.deliveryAssignment.findUnique({ where: { orderId } });
  if (!assignment || new Set(["DELIVERED", "CANCELLED"]).has(assignment.status)) return;
  await tx.deliveryAssignment.update({ where: { id: assignment.id }, data: { status: "CANCELLED", accessExpiresAt: new Date(), failureReason: reason || null, version: { increment: 1 } } });
  if (assignment.courierProfileId) await tx.courierProfile.update({ where: { id: assignment.courierProfileId }, data: { availability: "AVAILABLE" } });
  await tx.deliveryEvent.create({ data: { deliveryAssignmentId: assignment.id, status: "CANCELLED", actorUserId, metadata: { reason: reason || null } } });
}

function promotionLinesFromCart(items) {
  return items.flatMap((item) => {
    const modifiers = (item.modifiers || []).reduce((sum, modifier) => sum + Number(modifier.priceDelta) * Number(modifier.quantity || 1), 0);
    const mainSubtotal = roundMoney((Number(item.finalPrice) + modifiers) * Number(item.quantity));
    return [{ productId: item.productId, categoryId: item.product?.categoryId || null, subtotal: mainSubtotal }, ...(item.extras || []).map((extra) => ({ productId: extra.productId, categoryId: extra.product?.categoryId || null, subtotal: roundMoney(Number(extra.price) * Number(item.quantity)) }))];
  });
}

async function selectOrderPromotions(tx, { lines, subtotal, deliveryFee, channel, fulfillmentMode, couponCode, userId }) {
  const now = new Date();
  const promotions = await tx.promotion.findMany({
    where: { status: "ACTIVE", startsAt: { lte: now }, OR: [{ endsAt: null }, { endsAt: { gt: now } }] },
    include: { products: true, categories: true, redemptions: { where: { status: "APPLIED" }, select: { userId: true } }, _count: { select: { redemptions: { where: { status: "APPLIED" } } } } },
  });
  const eligibleSubtotalByPromotion = {}, globalUsageByPromotion = {}, userUsageByPromotion = {};
  for (const promotion of promotions) {
    const productIds = new Set(promotion.products.map((entry) => entry.productId)), categoryIds = new Set(promotion.categories.map((entry) => entry.categoryId));
    eligibleSubtotalByPromotion[promotion.id] = !productIds.size && !categoryIds.size ? subtotal : roundMoney(lines.filter((line) => productIds.has(line.productId) || categoryIds.has(line.categoryId)).reduce((sum, line) => sum + line.subtotal, 0));
    globalUsageByPromotion[promotion.id] = promotion._count.redemptions;
    userUsageByPromotion[promotion.id] = userId ? promotion.redemptions.filter((entry) => entry.userId === userId).length : 0;
  }
  return selectPromotions(promotions, { subtotal, deliveryFee, channel, fulfillmentMode, couponCode, eligibleSubtotalByPromotion, globalUsageByPromotion, userUsageByPromotion });
}

function totalsWithPromotions(base, selected, settings, tipPercent) {
  const itemDiscount = roundMoney(selected.filter((entry) => entry.promotion.type !== "FREE_DELIVERY").reduce((sum, entry) => sum + entry.discount, 0));
  const deliveryDiscount = roundMoney(selected.filter((entry) => entry.promotion.type === "FREE_DELIVERY").reduce((sum, entry) => sum + entry.discount, 0));
  const discountedItems = roundMoney(Math.max(0, base.itemsSubtotal - itemDiscount));
  const taxRate = Number(settings?.taxRate || 0);
  const taxTotal = roundMoney(settings?.pricesIncludeTax ?? true ? discountedItems - discountedItems / (1 + taxRate / 100) : discountedItems * taxRate / 100);
  const deliveryFee = roundMoney(Math.max(0, base.deliveryFee - deliveryDiscount));
  const tipTotal = roundMoney(discountedItems * Number(tipPercent || 0) / 100);
  return { ...base, discountTotal: roundMoney(base.discountTotal + itemDiscount + deliveryDiscount), taxTotal, deliveryFee, tipTotal, total: roundMoney(discountedItems + ((settings?.pricesIncludeTax ?? true) ? 0 : taxTotal) + deliveryFee + tipTotal), promotionDiscount: roundMoney(itemDiscount + deliveryDiscount) };
}

async function quoteLoyaltyRedemption(tx, { user, settings, requestedPoints, payableTotal }) {
  const points = Number(requestedPoints || 0);
  if (!Number.isInteger(points) || points < 0) throw Object.assign(new Error("Los puntos a canjear no son válidos."), { status: 400 });
  if (!points) return null;
  if (!user || user.provider === "GUEST") throw Object.assign(new Error("Selecciona un cliente registrado para canjear puntos."), { status: 409 });
  if (!settings?.loyaltyEnabled) throw Object.assign(new Error("El programa de fidelidad no está habilitado."), { status: 409 });
  if (points < settings.minimumRedeemPoints) throw Object.assign(new Error(`El canje mínimo es de ${settings.minimumRedeemPoints} puntos.`), { status: 409 });
  const account = await tx.loyaltyAccount.upsert({ where: { userId: user.id }, update: {}, create: { userId: user.id } });
  await tx.$queryRaw`SELECT id FROM loyalty_accounts WHERE id = ${account.id} FOR UPDATE`;
  const locked = await tx.loyaltyAccount.findUnique({ where: { id: account.id } });
  if (locked.availablePoints < points) throw Object.assign(new Error("No tienes puntos suficientes para este canje."), { status: 409 });
  const discount = roundMoney(points * Number(settings.currencyPerPoint));
  const maximum = roundMoney(Number(payableTotal) * Number(settings.maximumRedeemPercent) / 100);
  if (discount > maximum || discount > Number(payableTotal)) throw Object.assign(new Error(`El canje no puede superar ${Number(settings.maximumRedeemPercent)}% del pedido.`), { status: 409 });
  return { account: locked, points, discount };
}

async function reserveLoyaltyPoints(tx, { quote, orderId, actorUserId }) {
  if (!quote) return;
  const next = applyLoyaltyDelta(quote.account, { pointsDelta: -quote.points, reservedDelta: quote.points });
  await tx.loyaltyAccount.update({ where: { id: quote.account.id }, data: { ...next, version: { increment: 1 } } });
  await tx.loyaltyTransaction.create({ data: { loyaltyAccountId: quote.account.id, type: "RESERVE", pointsDelta: -quote.points, reservedDelta: quote.points, orderId, idempotencyKey: `ORDER-${orderId}-POINTS-RESERVE`, reason: `Reserva de puntos para pedido ${orderId}`, actorUserId } });
}

async function releaseOrderLoyalty(tx, orderId, actorUserId) {
  const reservation = await tx.loyaltyTransaction.findFirst({ where: { orderId, type: "RESERVE" } });
  if (!reservation) return;
  const key = `ORDER-${orderId}-POINTS-RELEASE`;
  if (await tx.loyaltyTransaction.findUnique({ where: { loyaltyAccountId_idempotencyKey: { loyaltyAccountId: reservation.loyaltyAccountId, idempotencyKey: key } } })) return;
  await tx.$queryRaw`SELECT id FROM loyalty_accounts WHERE id = ${reservation.loyaltyAccountId} FOR UPDATE`;
  const account = await tx.loyaltyAccount.findUnique({ where: { id: reservation.loyaltyAccountId } });
  const points = Number(reservation.reservedDelta);
  const next = applyLoyaltyDelta(account, { pointsDelta: points, reservedDelta: -points });
  await tx.loyaltyAccount.update({ where: { id: account.id }, data: { ...next, version: { increment: 1 } } });
  await tx.loyaltyTransaction.create({ data: { loyaltyAccountId: account.id, type: "RELEASE", pointsDelta: points, reservedDelta: -points, orderId, idempotencyKey: key, reason: `Liberación de puntos por cancelación del pedido ${orderId}`, actorUserId } });
}

async function settleDeliveredOrderLoyalty(tx, order, actorUserId, settings) {
  if (!order.userId || !settings?.loyaltyEnabled) return;
  const account = await tx.loyaltyAccount.upsert({ where: { userId: order.userId }, update: {}, create: { userId: order.userId } });
  await tx.$queryRaw`SELECT id FROM loyalty_accounts WHERE id = ${account.id} FOR UPDATE`;
  let locked = await tx.loyaltyAccount.findUnique({ where: { id: account.id } });
  const reservation = await tx.loyaltyTransaction.findFirst({ where: { orderId: order.id, type: "RESERVE" } });
  if (reservation) {
    const redeemKey = `ORDER-${order.id}-POINTS-REDEEM`;
    if (!await tx.loyaltyTransaction.findUnique({ where: { loyaltyAccountId_idempotencyKey: { loyaltyAccountId: account.id, idempotencyKey: redeemKey } } })) {
      const points = Number(reservation.reservedDelta);
      const next = applyLoyaltyDelta(locked, { reservedDelta: -points });
      locked = await tx.loyaltyAccount.update({ where: { id: account.id }, data: { ...next, version: { increment: 1 } } });
      await tx.loyaltyTransaction.create({ data: { loyaltyAccountId: account.id, type: "REDEEM", pointsDelta: 0, reservedDelta: -points, orderId: order.id, idempotencyKey: redeemKey, reason: `Canje confirmado al entregar pedido ${order.id}`, actorUserId } });
    }
  }
  const earnKey = `ORDER-${order.id}-POINTS-EARN`;
  if (!await tx.loyaltyTransaction.findUnique({ where: { loyaltyAccountId_idempotencyKey: { loyaltyAccountId: account.id, idempotencyKey: earnKey } } })) {
    const eligibleAmount = Math.max(0, Number(order.total) - Number(order.tipTotal) - Number(order.deliveryFee));
    const points = calculatePointsEarned(eligibleAmount, Number(settings.pointsPerCurrency));
    if (points > 0) {
      const next = applyLoyaltyDelta(locked, { pointsDelta: points, lifetimeDelta: points });
      await tx.loyaltyAccount.update({ where: { id: account.id }, data: { ...next, version: { increment: 1 } } });
      const expirationDays = Math.max(1, Number(settings.pointsExpirationDays || 365));
      await tx.loyaltyTransaction.create({ data: { loyaltyAccountId: account.id, type: "EARN", pointsDelta: points, orderId: order.id, idempotencyKey: earnKey, reason: `Puntos acumulados por pedido ${order.id}`, actorUserId, expiresAt: new Date(Date.now() + expirationDays * 86_400_000) } });
    }
  }
}

async function processLoyaltyExpirations(tx, { userId = null, now = new Date(), actorUserId = null, limit = 250 } = {}) {
  const accounts = await tx.loyaltyAccount.findMany({
    where: { ...(userId ? { userId } : {}), availablePoints: { gt: 0 } },
    orderBy: { id: "asc" },
    take: Math.max(1, Math.min(500, limit)),
  });
  let expiredPoints = 0;
  let movements = 0;
  let postponedAccounts = 0;
  for (const candidate of accounts) {
    await tx.$queryRaw`SELECT id FROM loyalty_accounts WHERE id = ${candidate.id} FOR UPDATE`;
    const account = await tx.loyaltyAccount.findUnique({ where: { id: candidate.id } });
    if (!account?.availablePoints) continue;
    if (account.reservedPoints > 0) {
      postponedAccounts += 1;
      continue;
    }
    const transactions = await tx.loyaltyTransaction.findMany({
      where: { loyaltyAccountId: account.id },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
    const batches = calculateExpiringBatches(transactions, now);
    let available = account.availablePoints;
    let accountExpired = 0;
    for (const batch of batches) {
      const points = Math.min(batch.points, available);
      if (!points) break;
      await tx.loyaltyTransaction.create({
        data: {
          loyaltyAccountId: account.id,
          type: "EXPIRE",
          pointsDelta: -points,
          referenceTransactionId: batch.sourceTransactionId,
          idempotencyKey: `EARN-${batch.sourceTransactionId}-EXPIRE`,
          reason: `Vencimiento de puntos acumulados el ${batch.expiresAt.toISOString().slice(0, 10)}`,
          actorUserId,
        },
      });
      available -= points;
      accountExpired += points;
      movements += 1;
    }
    if (accountExpired) {
      await tx.loyaltyAccount.update({
        where: { id: account.id },
        data: { availablePoints: { decrement: accountExpired }, version: { increment: 1 } },
      });
      expiredPoints += accountExpired;
    }
  }
  return { expiredPoints, movements, postponedAccounts, processedAccounts: accounts.length };
}

function aggregateOrderProductNeeds(items) {
  const needs = new Map();
  for (const item of items) {
    if (item.productId) needs.set(item.productId, (needs.get(item.productId) || 0) + Number(item.quantity));
    for (const extra of item.extras || []) {
      if (extra.productId) needs.set(extra.productId, (needs.get(extra.productId) || 0) + Number(item.quantity));
    }
  }
  return needs;
}

async function recipeIngredientNeeds(tx, productNeeds) {
  if (!productNeeds.size) return new Map();
  const recipes = await tx.recipeVersion.findMany({
    where: { productId: { in: [...productNeeds.keys()] }, status: "ACTIVE" },
    include: { components: true },
    orderBy: [{ productId: "asc" }, { version: "desc" }],
  });
  const latestByProduct = new Map();
  for (const recipe of recipes) if (!latestByProduct.has(recipe.productId)) latestByProduct.set(recipe.productId, recipe);
  const needs = new Map();
  for (const [productId, productQuantity] of productNeeds) {
    const recipe = latestByProduct.get(productId);
    if (!recipe) continue;
    const yieldQuantity = Number(recipe.yieldQuantity || 1);
    for (const component of recipe.components) {
      const quantity = Number(component.quantity) * (1 + Number(component.wastePercent) / 100) * productQuantity / yieldQuantity;
      needs.set(component.ingredientId, Number(((needs.get(component.ingredientId) || 0) + quantity).toFixed(4)));
    }
  }
  return needs;
}

async function reserveOrderIngredients(tx, { branchId, orderId, actorUserId, items }) {
  if (!branchId) return [];
  const ingredientNeeds = await recipeIngredientNeeds(tx, aggregateOrderProductNeeds(items));
  const reservations = [];
  for (const [ingredientId, quantity] of ingredientNeeds) {
    await tx.$queryRaw`SELECT id FROM inventory_lots WHERE branchId = ${branchId} AND ingredientId = ${ingredientId} AND status = 'ACTIVE' ORDER BY expiresAt, id FOR UPDATE`;
    const lots = await tx.inventoryLot.findMany({ where: { branchId, ingredientId, status: "ACTIVE" }, orderBy: [{ expiresAt: "asc" }, { id: "asc" }] });
    let allocations;
    try {
      allocations = allocateFefo(lots, quantity);
    } catch (error) {
      const ingredient = await tx.ingredient.findUnique({ where: { id: ingredientId } });
      throw Object.assign(new Error(`No hay ingredientes suficientes para preparar el pedido: ${ingredient?.name || ingredientId}.`), { status: 409 });
    }
    for (const allocation of allocations) {
      const lot = lots.find((candidate) => candidate.id === allocation.lotId);
      const next = applyInventoryDelta(lot, { reservedDelta: allocation.quantity });
      await tx.inventoryLot.update({ where: { id: lot.id }, data: { reservedQuantity: next.reservedQuantity } });
      const movement = await tx.inventoryMovement.create({
        data: {
          branchId,
          ingredientId,
          lotId: lot.id,
          type: "RESERVATION",
          reservedDelta: allocation.quantity,
          referenceType: "ORDER",
          referenceId: String(orderId),
          idempotencyKey: `ORDER-${orderId}-RESERVE-${ingredientId}-${lot.id}`,
          actorUserId,
          reason: `Reserva de ingredientes para pedido ${orderId}`,
        },
      });
      reservations.push(movement);
    }
  }
  return reservations;
}

async function settleOrderIngredients(tx, { orderId, actorUserId, action }) {
  const reservations = await tx.inventoryMovement.findMany({
    where: { referenceType: "ORDER", referenceId: String(orderId), type: "RESERVATION" },
    orderBy: { id: "asc" },
  });
  for (const reservation of reservations) {
    const suffix = action === "CONSUME" ? "CONSUME" : "RELEASE";
    const idempotencyKey = `ORDER-${orderId}-${suffix}-${reservation.lotId}`;
    const existing = await tx.inventoryMovement.findUnique({ where: { branchId_idempotencyKey: { branchId: reservation.branchId, idempotencyKey } } });
    if (existing || !reservation.lotId) continue;
    await tx.$queryRaw`SELECT id FROM inventory_lots WHERE id = ${reservation.lotId} FOR UPDATE`;
    const lot = await tx.inventoryLot.findUnique({ where: { id: reservation.lotId } });
    const reservedQuantity = Number(reservation.reservedDelta);
    const deltas = action === "CONSUME"
      ? { quantityDelta: -reservedQuantity, reservedDelta: -reservedQuantity }
      : { reservedDelta: -reservedQuantity };
    const next = applyInventoryDelta(lot, deltas);
    await tx.inventoryLot.update({
      where: { id: lot.id },
      data: { quantityOnHand: next.quantityOnHand, reservedQuantity: next.reservedQuantity, status: next.quantityOnHand === 0 ? "DEPLETED" : lot.status },
    });
    await tx.inventoryMovement.create({
      data: {
        branchId: reservation.branchId,
        ingredientId: reservation.ingredientId,
        lotId: reservation.lotId,
        type: action === "CONSUME" ? "CONSUMPTION" : "RELEASE",
        quantityDelta: deltas.quantityDelta || 0,
        reservedDelta: deltas.reservedDelta,
        referenceType: "ORDER",
        referenceId: String(orderId),
        idempotencyKey,
        actorUserId,
        reason: action === "CONSUME" ? `Consumo confirmado del pedido ${orderId}` : `Liberación por cancelación del pedido ${orderId}`,
      },
    });
  }
}

async function createSucceededRefund(tx, { order, actorUserId, amount, reason, idempotencyKey }) {
  const payment = order.payment;
  const existing = await tx.refund.findUnique({
    where: { paymentId_idempotencyKey: { paymentId: payment.id, idempotencyKey } },
    include: { items: true },
  });
  if (existing) return existing;
  if (!["PAID", "PARTIALLY_REFUNDED"].includes(payment.status)) {
    throw Object.assign(new Error("El pago no tiene saldo capturado para reembolsar."), { status: 409 });
  }
  const cashShift = payment.method === "CASH"
    ? await tx.cashShift.findFirst({ where: { branchId: order.branchId || undefined, status: "OPEN" }, orderBy: { openedAt: "asc" } })
    : null;
  if (payment.method === "CASH" && !cashShift) {
    throw Object.assign(new Error("Abre un turno de caja para registrar la salida de un reembolso en efectivo."), { status: 409 });
  }
  const calculation = validateRefundAmount(amount, payment.amount, payment.refundedAmount);
  const nextStatus = paymentStatusAfterRefund(payment.amount, calculation.resultingRefundedAmount);
  const lines = Number(payment.refundedAmount) === 0 && calculation.amount === Number(payment.amount)
    ? fullRefundItems(order, calculation.amount)
    : [{ orderItemId: null, description: reason, quantity: 1, amount: calculation.amount }];
  const updated = await tx.payment.updateMany({
    where: { id: payment.id, version: payment.version },
    data: { status: nextStatus, refundedAmount: calculation.resultingRefundedAmount, version: { increment: 1 } },
  });
  if (!updated.count) throw Object.assign(new Error("El pago cambió en otra sesión. Recarga antes de reintentar."), { status: 409 });
  const refund = await tx.refund.create({
    data: {
      paymentId: payment.id,
      requestedByUserId: actorUserId || null,
      idempotencyKey,
      providerReference: `REF-${randomUUID()}`,
      status: "SUCCEEDED",
      amount: calculation.amount,
      currency: order.currency,
      reason,
      completedAt: new Date(),
      items: { create: lines },
    },
    include: { items: true },
  });
  if (cashShift) {
    const shiftUpdated = await tx.cashShift.updateMany({ where: { id: cashShift.id, status: "OPEN", version: cashShift.version }, data: { version: { increment: 1 } } });
    if (!shiftUpdated.count) throw Object.assign(new Error("El turno de caja cambió o fue cerrado. Recarga antes de reembolsar."), { status: 409 });
    await tx.cashMovement.create({
      data: { cashShiftId: cashShift.id, type: "CASH_REFUND", amount: -calculation.amount, orderId: order.id, paymentId: payment.id, actorUserId, idempotencyKey: `CASH-REFUND-${refund.id}`, reason },
    });
  }
  await tx.paymentEvent.create({
    data: {
      paymentId: payment.id,
      type: nextStatus === "REFUNDED" ? "PAYMENT_REFUNDED" : "PAYMENT_PARTIALLY_REFUNDED",
      payload: { refundId: refund.id, amount: calculation.amount, reason },
    },
  });
  await tx.orderEvent.create({
    data: { orderId: order.id, type: nextStatus === "REFUNDED" ? "PAYMENT_REFUNDED" : "PAYMENT_PARTIALLY_REFUNDED", actorUserId, metadata: { refundId: refund.id, amount: calculation.amount, reason } },
  });
  return refund;
}

async function cancelOrRefundPayment(tx, order, actorUserId, reason, idempotencyKey) {
  const payment = order.payment;
  if (["PAID", "PARTIALLY_REFUNDED"].includes(payment.status)) {
    const remaining = Number(payment.amount) - Number(payment.refundedAmount);
    if (remaining > 0) return createSucceededRefund(tx, { order, actorUserId, amount: remaining, reason, idempotencyKey });
  }
  if (payment.status === "PENDING") {
    const updated = await tx.payment.updateMany({
      where: { id: payment.id, version: payment.version, status: "PENDING" },
      data: { status: "CANCELLED", version: { increment: 1 } },
    });
    if (!updated.count) throw Object.assign(new Error("El pago cambió en otra sesión. Recarga antes de reintentar."), { status: 409 });
    await tx.paymentAttempt.updateMany({ where: { paymentId: payment.id, status: { in: ["CREATED", "PROCESSING"] } }, data: { status: "CANCELLED", completedAt: new Date() } });
    await tx.paymentEvent.create({ data: { paymentId: payment.id, type: "PAYMENT_CANCELLED", payload: { reason } } });
  }
  return null;
}

async function createMercadoPagoPreferenceForOrder(order, idempotencyKey) {
  if (!mercadoPago.configuration.enabled) {
    throw Object.assign(new Error("Mercado Pago aÃºn no estÃ¡ configurado. Agrega las credenciales y una APP_BASE_URL HTTPS pÃºblica."), { status: 503 });
  }
  const attempt = await prisma.paymentAttempt.upsert({
    where: { paymentId_idempotencyKey: { paymentId: order.payment.id, idempotencyKey } },
    update: { status: "PROCESSING", failureCode: null, failureMessage: null, completedAt: null },
    create: {
      paymentId: order.payment.id,
      idempotencyKey,
      provider: "MERCADO_PAGO",
      status: "PROCESSING",
      amount: Number(order.payment.amount),
      currency: order.currency,
      metadata: { channel: order.channel, checkout: "CHECKOUT_PRO" },
    },
  });
  try {
    const preference = await mercadoPago.createPreference({ order, idempotencyKey });
    await prisma.$transaction(async (tx) => {
      await tx.payment.update({ where: { id: order.payment.id }, data: { status: "PENDING", checkoutReference: preference.id, version: { increment: 1 } } });
      await tx.paymentAttempt.update({ where: { id: attempt.id }, data: { status: "PROCESSING", providerReference: preference.id, metadata: { checkout: "CHECKOUT_PRO", preferenceId: preference.id } } });
      await tx.paymentEvent.create({ data: { paymentId: order.payment.id, attemptId: attempt.id, type: "CHECKOUT_PREFERENCE_CREATED", payload: { preferenceId: preference.id } } });
    });
    return { proveedor: "MERCADO_PAGO", preferenciaId: preference.id, url: preference.checkoutUrl };
  } catch (error) {
    await prisma.$transaction(async (tx) => {
      await tx.payment.update({ where: { id: order.payment.id }, data: { status: "FAILED", version: { increment: 1 } } });
      await tx.paymentAttempt.update({ where: { id: attempt.id }, data: { status: "FAILED", failureCode: String(error?.cause?.code || error?.status || "PREFERENCE_ERROR").slice(0, 80), failureMessage: String(error.message || "No fue posible crear la preferencia.").slice(0, 500), completedAt: new Date() } });
      await tx.paymentEvent.create({ data: { paymentId: order.payment.id, attemptId: attempt.id, type: "CHECKOUT_PREFERENCE_FAILED", payload: { message: String(error.message || "Error") } } });
    });
    throw error;
  }
}

function mercadoPagoOrderId(remotePayment) {
  const match = /^ML-ORDER:(\d+)$/.exec(String(remotePayment?.external_reference || ""));
  return match ? Number(match[1]) : null;
}

async function reconcileMercadoPagoPayment(paymentId, { source = "API", requestId = null } = {}) {
  const remote = await mercadoPago.getPayment(paymentId);
  const orderId = mercadoPagoOrderId(remote);
  if (!orderId) throw Object.assign(new Error("La notificaciÃ³n no contiene una referencia de pedido vÃ¡lida."), { status: 409 });
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: orderInclude });
  if (!order || order.payment?.provider !== "MERCADO_PAGO") throw Object.assign(new Error("Pago de Mercado Pago no vinculado a un pedido."), { status: 404 });
  const verified = validateMercadoPagoPayment(remote, { orderId, amount: order.payment.amount, currency: order.currency });
  const remoteId = String(remote.id || paymentId);
  const eventIdentity = `${remoteId}:${String(remote.status || "unknown")}:${String(remote.transaction_amount_refunded || 0)}:${String(remote.date_last_updated || remote.date_approved || "unknown")}`.slice(0, 191);
  const alreadyProcessed = await prisma.paymentEvent.findUnique({ where: { providerEventId: eventIdentity } });
  if (alreadyProcessed) return prisma.order.findUnique({ where: { id: orderId }, include: orderInclude });

  return prisma.$transaction(async (tx) => {
    const current = await tx.payment.findUnique({ where: { id: order.payment.id } });
    const terminal = new Set(["PAID", "PARTIALLY_REFUNDED", "REFUNDED"]);
    const refundedAmount = Math.min(Number(current.amount), Math.max(Number(current.refundedAmount), Number(remote.transaction_amount_refunded || 0)));
    const providerStatus = refundedAmount >= Number(current.amount) ? "REFUNDED" : refundedAmount > 0 ? "PARTIALLY_REFUNDED" : verified.status;
    const nextStatus = terminal.has(current.status) && providerStatus === "PENDING" ? current.status : providerStatus;
    await tx.payment.update({
      where: { id: current.id },
      data: {
        status: nextStatus,
        externalReference: remoteId,
        refundedAmount,
        paidAt: nextStatus === "PAID" && !current.paidAt ? new Date(remote.date_approved || Date.now()) : current.paidAt,
        version: { increment: 1 },
      },
    });
    const attemptStatus = nextStatus === "PAID" ? "SUCCEEDED" : ["FAILED", "CANCELLED"].includes(nextStatus) ? "FAILED" : "PROCESSING";
    await tx.paymentAttempt.updateMany({
      where: { paymentId: current.id, status: { in: ["CREATED", "PROCESSING", "FAILED"] } },
      data: { providerReference: remoteId, status: attemptStatus, failureCode: nextStatus === "FAILED" ? String(remote.status_detail || "REJECTED").slice(0, 80) : null, failureMessage: null, completedAt: attemptStatus === "PROCESSING" ? null : new Date() },
    });
    await tx.paymentEvent.create({ data: { paymentId: current.id, type: `MERCADO_PAGO_${String(remote.status || "UNKNOWN").toUpperCase()}`, providerEventId: eventIdentity, payload: { source, requestId, paymentId: remoteId, status: remote.status, statusDetail: remote.status_detail } } });
    if (nextStatus === "PAID" && current.status !== "PAID") {
      await tx.orderEvent.create({ data: { orderId, type: "PAYMENT_CAPTURED", metadata: { provider: "MERCADO_PAGO", paymentId: remoteId } } });
      await enqueueNotification(tx, { userId: order.userId, eventType: "PAYMENT_CAPTURED", idempotencyKey: `ORDER-${orderId}-MP-PAID`, payload: { orderId, folio: order.folio, total: Number(order.total).toFixed(2) } });
    }
    return tx.order.findUnique({ where: { id: orderId }, include: orderInclude });
  });
}

async function refundMercadoPagoOrder(order, { actorUserId, amount, reason, idempotencyKey }) {
  if (order.payment?.provider !== "MERCADO_PAGO" || !order.payment.externalReference) {
    throw Object.assign(new Error("El pago no tiene una captura de Mercado Pago que pueda reembolsarse."), { status: 409 });
  }
  const calculation = validateRefundAmount(amount, order.payment.amount, order.payment.refundedAmount);
  const lines = Number(order.payment.refundedAmount) === 0 && calculation.amount === Number(order.payment.amount)
    ? fullRefundItems(order, calculation.amount)
    : [{ orderItemId: null, description: reason, quantity: 1, amount: calculation.amount }];
  let refund = await prisma.refund.findUnique({ where: { paymentId_idempotencyKey: { paymentId: order.payment.id, idempotencyKey } } });
  if (refund && (Number(refund.amount) !== calculation.amount || refund.reason !== reason)) {
    throw Object.assign(new Error("La clave de idempotencia ya fue usada con otro reembolso."), { status: 409 });
  }
  if (refund?.status === "SUCCEEDED") return prisma.order.findUnique({ where: { id: order.id }, include: orderInclude });
  refund = refund
    ? await prisma.refund.update({ where: { id: refund.id }, data: { status: "PENDING" } })
    : await prisma.refund.create({
      data: {
        paymentId: order.payment.id,
        requestedByUserId: actorUserId || null,
        idempotencyKey,
        status: "PENDING",
        amount: calculation.amount,
        currency: order.currency,
        reason,
        items: { create: lines },
      },
    });
  let remoteRefund;
  try {
    remoteRefund = await mercadoPago.refundPayment({
      paymentId: order.payment.externalReference,
      amount: calculation.amount,
      idempotencyKey,
      total: Number(order.payment.refundedAmount) === 0 && calculation.amount === Number(order.payment.amount),
    });
    if (["failed", "cancelled"].includes(String(remoteRefund?.status || "").toLowerCase())) throw new Error("Mercado Pago rechazó el reembolso.");
  } catch (error) {
    await prisma.refund.update({ where: { id: refund.id }, data: { status: "FAILED" } });
    throw Object.assign(new Error(`Mercado Pago no confirmó el reembolso: ${error.message}`), { status: error.status || 502 });
  }
  const nextStatus = paymentStatusAfterRefund(order.payment.amount, calculation.resultingRefundedAmount);
  await prisma.$transaction(async (tx) => {
    await tx.refund.update({ where: { id: refund.id }, data: { status: "SUCCEEDED", providerReference: String(remoteRefund?.id || ""), completedAt: new Date() } });
    await tx.payment.update({ where: { id: order.payment.id }, data: { status: nextStatus, refundedAmount: calculation.resultingRefundedAmount, version: { increment: 1 } } });
    await tx.paymentEvent.create({ data: { paymentId: order.payment.id, type: nextStatus === "REFUNDED" ? "PAYMENT_REFUNDED" : "PAYMENT_PARTIALLY_REFUNDED", payload: { provider: "MERCADO_PAGO", refundId: refund.id, providerReference: String(remoteRefund?.id || ""), amount: calculation.amount, reason } } });
    await tx.orderEvent.create({ data: { orderId: order.id, type: nextStatus === "REFUNDED" ? "PAYMENT_REFUNDED" : "PAYMENT_PARTIALLY_REFUNDED", actorUserId, metadata: { provider: "MERCADO_PAGO", refundId: refund.id, amount: calculation.amount, reason } } });
  });
  try {
    await reconcileMercadoPagoPayment(order.payment.externalReference, { source: "REFUND" });
  } catch (error) {
    console.error(JSON.stringify({ type: "mercado_pago_refund_reconciliation_failed", orderId: order.id, paymentId: order.payment.externalReference, message: error.message }));
  }
  return prisma.order.findUnique({ where: { id: order.id }, include: orderInclude });
}

async function refundMercadoPagoBeforeCancellation(order, actorUserId, reason, idempotencyKey) {
  if (order.payment?.provider !== "MERCADO_PAGO" || !["PAID", "PARTIALLY_REFUNDED"].includes(order.payment.status)) return order;
  const remaining = Number(order.payment.amount) - Number(order.payment.refundedAmount);
  return remaining > 0 ? refundMercadoPagoOrder(order, { actorUserId, amount: remaining, reason, idempotencyKey }) : order;
}

function suggestionDto(suggestion) {
  return {
    id: suggestion.id,
    comentario: suggestion.comment,
    estado: suggestion.status,
    fecha: suggestion.createdAt.toISOString(),
  };
}

const supportTicketInclude = {
  user: { select: { id: true, name: true, email: true } },
  assignedTo: { select: { id: true, name: true } },
  order: { select: { id: true, folio: true, status: true } },
  branch: { select: { id: true, name: true } },
  messages: { include: { author: { select: { id: true, name: true, role: true } } }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
};

function supportTicketDto(ticket, includeInternal = false) {
  return {
    id: ticket.id,
    folio: ticket.folio,
    tipo: ticket.type,
    prioridad: ticket.priority,
    estado: ticket.status,
    asunto: ticket.subject,
    descripcion: ticket.description,
    cliente: ticket.user,
    pedido: ticket.order ? { ...ticket.order, estado: orderStatusLabel(ticket.order.status) } : null,
    sucursal: ticket.branch,
    asignadoA: ticket.assignedTo,
    slaVence: ticket.slaDueAt.toISOString(),
    slaEstado: supportSlaState(ticket),
    creadoEn: ticket.createdAt.toISOString(),
    actualizadoEn: ticket.updatedAt.toISOString(),
    mensajes: ticket.messages.filter((message) => includeInternal || message.visibility === "PUBLIC").map((message) => ({ id: message.id, visibilidad: message.visibility, texto: message.body, autor: message.author ? { id: message.author.id, nombre: message.author.name, rol: message.author.role } : null, fecha: message.createdAt.toISOString() })),
  };
}

function supportFolio() {
  return `SUP-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${randomUUID().replaceAll("-", "").slice(0, 8).toUpperCase()}`;
}

async function enqueueNotification(tx, { userId, eventType, idempotencyKey, payload = {} }) {
  if (!userId) return [];
  const [user, preference, templates] = await Promise.all([
    tx.user.findUnique({ where: { id: userId }, select: { id: true, email: true, active: true } }),
    tx.notificationPreference.upsert({ where: { userId }, update: {}, create: { userId } }),
    tx.notificationTemplate.findMany({ where: { eventType, active: true } }),
  ]);
  if (!user?.active) return [];
  const queued = [];
  for (const template of templates) {
    if (!notificationPreferenceAllows(preference, eventType, template.channel)) continue;
    if (template.channel === "EMAIL" && !user.email) continue;
    const rendered = renderNotificationTemplate(template, payload);
    const key = `${idempotencyKey}:${template.channel}`.slice(0, 191);
    const delivery = await tx.notificationDelivery.upsert({
      where: { idempotencyKey: key },
      update: {},
      create: { userId, templateId: template.id, channel: template.channel, eventType, destination: template.channel === "EMAIL" ? user.email : null, subject: rendered.subject, body: rendered.body, payload, idempotencyKey: key },
    });
    queued.push(delivery);
  }
  return queued;
}

async function processNotificationQueue(db, { limit = 100, now = new Date() } = {}) {
  const staleBefore = new Date(now.getTime() - 15 * 60_000);
  const candidates = await db.notificationDelivery.findMany({ where: { OR: [{ status: { in: ["PENDING", "FAILED"] }, nextAttemptAt: { lte: now } }, { status: "PROCESSING", lastAttemptAt: { lte: staleBefore } }] }, orderBy: [{ nextAttemptAt: "asc" }, { id: "asc" }], take: Math.min(500, Math.max(1, limit)) });
  const result = { processed: 0, sent: 0, failed: 0, recovered: 0 };
  for (const candidate of candidates) {
    if (candidate.attempts >= candidate.maxAttempts) {
      await db.notificationDelivery.updateMany({ where: { id: candidate.id, status: candidate.status, attempts: candidate.attempts }, data: { status: "CANCELLED", lastError: candidate.lastError || "Se agotaron los intentos de entrega." } });
      continue;
    }
    const locked = await db.notificationDelivery.updateMany({ where: { id: candidate.id, status: candidate.status, attempts: candidate.attempts }, data: { status: "PROCESSING", attempts: { increment: 1 }, lastAttemptAt: now } });
    if (!locked.count) continue;
    result.processed += 1;
    if (candidate.status === "PROCESSING") result.recovered += 1;
    try {
      const providerReference = candidate.channel === "EMAIL"
        ? (await emailTransport.send({ deliveryId: candidate.id, destination: candidate.destination, subject: candidate.subject, body: candidate.body })).messageId
        : `IN_APP-${candidate.id}`;
      await db.notificationDelivery.updateMany({ where: { id: candidate.id, status: "PROCESSING", attempts: candidate.attempts + 1 }, data: { status: "SENT", sentAt: now, providerReference, lastError: null } });
      result.sent += 1;
    } catch (error) {
      const attempts = candidate.attempts + 1;
      const message = String(error?.message || "No se pudo entregar la notificación.").slice(0, 1000);
      await db.notificationDelivery.updateMany({ where: { id: candidate.id, status: "PROCESSING", attempts }, data: { status: attempts >= candidate.maxAttempts ? "CANCELLED" : "FAILED", lastError: message, nextAttemptAt: notificationRetryAt(attempts, now) } });
      result.failed += 1;
    }
  }
  return result;
}

app.get("/", (_req, res) => res.sendFile(path.join(__dirname, "index.html")));
app.get("/styles.css", (_req, res) => res.sendFile(path.join(__dirname, "styles.css")));
app.get("/app.js", (_req, res) => res.sendFile(path.join(__dirname, "app.js")));
app.get("/seguimiento.js", noStore, (_req, res) => res.sendFile(path.join(__dirname, "seguimiento.js")));
app.get("/seguimiento", noStore, (_req, res) => res.sendFile(path.join(__dirname, "seguimiento.html")));
app.get("/seguimiento.html", noStore, (_req, res) => res.sendFile(path.join(__dirname, "seguimiento.html")));
app.get("/pago/mercado-pago", noStore, (_req, res) => res.sendFile(path.join(__dirname, "pago-mercado-pago.html")));
app.get("/pago-mercado-pago.css", (_req, res) => res.sendFile(path.join(__dirname, "pago-mercado-pago.css")));
app.get("/pago-mercado-pago.js", noStore, (_req, res) => res.sendFile(path.join(__dirname, "pago-mercado-pago.js")));
app.get("/admin.css", (_req, res) => res.sendFile(path.join(__dirname, "admin.css")));
app.get("/admin.js", noStore, (_req, res) => res.sendFile(path.join(__dirname, "admin.js")));
app.get("/admin-login.js", noStore, (_req, res) => res.sendFile(path.join(__dirname, "admin-login.js")));
app.get("/admin-mfa.js", noStore, (_req, res) => res.sendFile(path.join(__dirname, "admin-mfa.js")));
app.use("/img/productos", express.static(path.join(__dirname, "public", "img", "productos")));
app.use("/img", express.static(path.join(__dirname, "img")));

app.get("/admin", requireAdmin, noStore, (_req, res) => res.sendFile(path.join(__dirname, "admin.html")));
app.get("/admin.html", requireAdmin, (_req, res) => res.redirect("/admin"));
app.get("/admin/login", noStore, (_req, res) => res.sendFile(path.join(__dirname, "admin-login.html")));
app.get("/admin/mfa", noStore, (req, res) => req.session?.mfaSetupRequired ? res.sendFile(path.join(__dirname, "admin-mfa.html")) : res.redirect("/admin/login"));
app.get("/admin-login.html", (_req, res) => res.redirect("/admin/login"));

app.get(
  "/api",
  noStore,
  (_req, res) => res.json({ nombre: "MokaLab API", version: "1", estado: "estable", documentacion: "/api/v1/openapi.json" }),
);

app.get(
  "/api/openapi.json",
  noStore,
  (_req, res) => res.sendFile(path.join(__dirname, "docs", "openapi.json")),
);

app.get(
  "/api/salud",
  asyncRoute(async (_req, res) => {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ estado: "ok", baseDeDatos: "mysql", fecha: new Date().toISOString() });
  }),
);

app.get("/api/admin/operacion/salud", requireReportsRead, noStore, asyncRoute(async (_req, res) => {
  const checkedAt = new Date(), dbStarted = process.hrtime.bigint();
  await prisma.$queryRaw`SELECT 1`;
  const databaseLatencyMs = Number(process.hrtime.bigint() - dbStarted) / 1e6;
  const staleThreshold = new Date(checkedAt.getTime() - 15 * 60_000);
  const [pendingNotifications, failedNotifications, staleNotifications, breachedTickets, openShifts, activePauses, lots, migrations] = await Promise.all([
    prisma.notificationDelivery.count({ where: { status: "PENDING" } }),
    prisma.notificationDelivery.count({ where: { status: "FAILED" } }),
    prisma.notificationDelivery.count({ where: { status: "PROCESSING", lastAttemptAt: { lt: staleThreshold } } }),
    prisma.supportTicket.count({ where: { status: { notIn: ["RESOLVED", "CLOSED"] }, slaDueAt: { lt: checkedAt } } }),
    prisma.cashShift.count({ where: { status: "OPEN" } }),
    prisma.operationalPause.count({ where: { endedAt: null, startsAt: { lte: checkedAt }, OR: [{ endsAt: null }, { endsAt: { gt: checkedAt } }] } }),
    prisma.inventoryLot.findMany({ select: { quantityOnHand: true, reservedQuantity: true } }),
    prisma.$queryRaw`SELECT COUNT(*) AS total FROM _prisma_migrations WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`,
  ]);
  const inventoryExceptions = lots.filter((lot) => Number(lot.quantityOnHand) < 0 || Number(lot.reservedQuantity) < 0 || Number(lot.reservedQuantity) > Number(lot.quantityOnHand)).length;
  const alerts = [];
  if (failedNotifications) alerts.push({ nivel: "warning", codigo: "NOTIFICATION_FAILED", cantidad: failedNotifications });
  if (staleNotifications) alerts.push({ nivel: "critical", codigo: "NOTIFICATION_STALE", cantidad: staleNotifications });
  if (breachedTickets) alerts.push({ nivel: "warning", codigo: "SUPPORT_SLA_BREACHED", cantidad: breachedTickets });
  if (inventoryExceptions) alerts.push({ nivel: "critical", codigo: "INVENTORY_INVARIANT", cantidad: inventoryExceptions });
  if (databaseLatencyMs > 250) alerts.push({ nivel: "warning", codigo: "DATABASE_LATENCY", cantidad: Number(databaseLatencyMs.toFixed(2)) });
  const memory = process.memoryUsage();
  res.json({ estado: alerts.some((alert) => alert.nivel === "critical") ? "critical" : alerts.length ? "warning" : "ok", revisadoEn: checkedAt.toISOString(), aplicacion: { uptimeSegundos: Math.round(process.uptime()), solicitudes: operationalMetrics.requests, errores5xx: operationalMetrics.errors, promedioMs: operationalMetrics.requests ? Number((operationalMetrics.totalDurationMs / operationalMetrics.requests).toFixed(2)) : 0, estadosHttp: operationalMetrics.status, memoriaMb: Number((memory.rss / 1024 / 1024).toFixed(2)) }, baseDeDatos: { motor: "mysql", latenciaMs: Number(databaseLatencyMs.toFixed(2)), migracionesAplicadas: Number(migrations[0]?.total || 0) }, colas: { pendientes: pendingNotifications, fallidas: failedNotifications, bloqueadas: staleNotifications }, operacion: { ticketsSlaVencido: breachedTickets, turnosCajaAbiertos: openShifts, pausasActivas: activePauses, excepcionesInventario: inventoryExceptions }, alertas: alerts });
}));

app.post(
  "/api/usuarios/registro",
  limitCustomerAuth,
  asyncRoute(async (req, res) => {
    const name = String(req.body.nombre || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = req.body.contrasena;
    if (name.length < 2 || name.length > 150) return res.status(400).json({ error: "El nombre debe tener entre 2 y 150 caracteres." });
    if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 191) return res.status(400).json({ error: "Ingresa un correo válido." });
    if (!validatePassword(password)) return res.status(400).json({ error: "La contraseña debe tener entre 8 y 72 caracteres." });

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) return res.status(409).json({ error: "Ya existe una cuenta con ese correo." });

    const guestUserId = req.session.isGuest ? req.session.userId : null;
    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash: await bcrypt.hash(password, 12),
        provider: "LOCAL",
        role: "CUSTOMER",
        lastLoginAt: new Date(),
      },
    });
    await mergeGuestCart(guestUserId, user.id);
    establishCustomerSession(req, user);
    const verification = createAccountToken("EMAIL_VERIFICATION");
    await prisma.accountToken.create({
      data: {
        tokenHash: verification.tokenHash,
        type: "EMAIL_VERIFICATION",
        userId: user.id,
        email: user.email,
        expiresAt: verification.expiresAt,
      },
    });
    res.status(201).json({
      success: true,
      usuario: customerDto(user),
      verificacionPendiente: true,
      ...(isProduction ? {} : { tokenVerificacionDesarrollo: verification.token }),
    });
  }),
);

app.post(
  "/api/usuarios/login",
  limitCustomerAuth,
  asyncRoute(async (req, res) => {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.contrasena || "");
    let user = await prisma.user.findUnique({ where: { email } });
    const allowed = user && user.active && user.role === "CUSTOMER" && user.passwordHash;
    if (!allowed || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: "Correo o contraseña incorrectos." });
    }
    user = await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    const guestUserId = req.session.isGuest ? req.session.userId : null;
    await mergeGuestCart(guestUserId, user.id);
    establishCustomerSession(req, user);
    res.json({ success: true, usuario: customerDto(user) });
  }),
);

app.post(
  "/api/usuarios/sesion",
  asyncRoute(async (req, res) => {
    const { tipo, idToken } = req.body;
    if (!tipo) return res.status(400).json({ error: "Falta el tipo de sesión." });

    if (tipo === "invitado") {
      let user = req.session.userId ? await prisma.user.findUnique({ where: { id: req.session.userId } }) : null;
      if (!user || user.provider !== "GUEST") {
        user = await prisma.user.create({
          data: {
            name: "Invitado",
            provider: "GUEST",
            providerSub: `guest-${randomUUID()}`,
            role: "CUSTOMER",
          },
        });
      }
      establishCustomerSession(req, user);
      return res.json({ success: true, usuario: customerDto(user) });
    }

    if (tipo !== "usuario" || !idToken) {
      return res.status(400).json({ error: "Se requiere una credencial válida de Google." });
    }

    const ticket = await googleClient.verifyIdToken({ idToken, audience: process.env.GOOGLE_CLIENT_ID });
    const payload = ticket.getPayload();
    if (!payload?.sub || !payload.email || payload.email_verified === false) {
      return res.status(401).json({ error: "Google no pudo verificar la cuenta." });
    }

    const guestUserId = req.session.isGuest ? req.session.userId : null;
    let user = await prisma.user.findFirst({
      where: { OR: [{ providerSub: payload.sub }, { email: payload.email }] },
    });
    if (user) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          name: payload.name || user.name,
          email: payload.email,
          photo: payload.picture || user.photo,
          provider: "GOOGLE",
          providerSub: payload.sub,
          active: true,
          emailVerifiedAt: new Date(),
          lastLoginAt: new Date(),
        },
      });
    } else {
      user = await prisma.user.create({
        data: {
          name: payload.name || "Cliente",
          email: payload.email,
          photo: payload.picture || null,
          provider: "GOOGLE",
          providerSub: payload.sub,
          role: "CUSTOMER",
          emailVerifiedAt: new Date(),
          lastLoginAt: new Date(),
        },
      });
    }
    await mergeGuestCart(guestUserId, user.id);
    establishCustomerSession(req, user);
    res.json({ success: true, usuario: customerDto(user) });
  }),
);

app.get(
  "/api/usuarios/sesion",
  requireUser,
  asyncRoute(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.session.userId } });
    if (!user || !user.active) return res.status(401).json({ error: "La sesión ya no es válida." });
    res.json({ success: true, usuario: customerDto(user) });
  }),
);

app.get(
  "/api/usuarios/perfil",
  requireRegisteredUser,
  asyncRoute(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.session.userId } });
    if (!user?.active) return res.status(401).json({ error: "La sesión ya no es válida." });
    res.json({ perfil: profileDto(user) });
  }),
);

app.put(
  "/api/usuarios/perfil",
  requireRegisteredUser,
  asyncRoute(async (req, res) => {
    const current = await prisma.user.findUnique({ where: { id: req.session.userId } });
    if (!current?.active) return res.status(401).json({ error: "La sesión ya no es válida." });
    const data = profileUpdateInput(req.body, current);
    const updated = await prisma.$transaction(async (tx) => {
      const user = await tx.user.update({ where: { id: current.id }, data });
      if (current.marketingOptIn !== data.marketingOptIn) {
        await tx.userConsent.create({
          data: {
            userId: current.id,
            type: "MARKETING",
            granted: data.marketingOptIn,
            version: "1.0",
            source: "PROFILE",
          },
        });
      }
      await recordAudit(tx, req, {
        action: "CUSTOMER_PROFILE_UPDATED",
        entityType: "User",
        entityId: current.id,
        metadata: { fields: Object.keys(req.body) },
      });
      return user;
    });
    res.json({ success: true, perfil: profileDto(updated), usuario: customerDto(updated) });
  }),
);

app.get(
  "/api/usuarios/direcciones",
  requireRegisteredUser,
  asyncRoute(async (req, res) => {
    const addresses = await prisma.userAddress.findMany({
      where: { userId: req.session.userId },
      orderBy: [{ isDefault: "desc" }, { createdAt: "asc" }],
    });
    res.json(addresses.map(addressDto));
  }),
);

app.post(
  "/api/usuarios/direcciones",
  requireRegisteredUser,
  asyncRoute(async (req, res) => {
    const data = addressInput(req.body);
    const count = await prisma.userAddress.count({ where: { userId: req.session.userId } });
    if (count >= 10) return res.status(409).json({ error: "Sólo puedes guardar hasta 10 direcciones." });
    const created = await prisma.$transaction(async (tx) => {
      const makeDefault = count === 0 || data.isDefault;
      if (makeDefault) await tx.userAddress.updateMany({ where: { userId: req.session.userId }, data: { isDefault: false } });
      const address = await tx.userAddress.create({
        data: { ...data, isDefault: makeDefault, userId: req.session.userId },
      });
      await recordAudit(tx, req, {
        action: "CUSTOMER_ADDRESS_CREATED",
        entityType: "UserAddress",
        entityId: address.id,
        metadata: { label: address.label, isDefault: address.isDefault },
      });
      return address;
    });
    res.status(201).json({ success: true, direccion: addressDto(created) });
  }),
);

app.put(
  "/api/usuarios/direcciones/:id",
  requireRegisteredUser,
  asyncRoute(async (req, res) => {
    const id = parseId(req.params.id);
    const current = await prisma.userAddress.findFirst({ where: { id, userId: req.session.userId } });
    if (!current) return res.status(404).json({ error: "Dirección no encontrada." });
    const data = addressInput({ ...addressDto(current), ...req.body });
    if (current.isDefault && !data.isDefault) data.isDefault = true;
    const updated = await prisma.$transaction(async (tx) => {
      if (data.isDefault) {
        await tx.userAddress.updateMany({ where: { userId: req.session.userId, id: { not: id } }, data: { isDefault: false } });
      }
      const address = await tx.userAddress.update({ where: { id }, data });
      await recordAudit(tx, req, {
        action: "CUSTOMER_ADDRESS_UPDATED",
        entityType: "UserAddress",
        entityId: id,
        metadata: { fields: Object.keys(req.body), isDefault: address.isDefault },
      });
      return address;
    });
    res.json({ success: true, direccion: addressDto(updated) });
  }),
);

app.delete(
  "/api/usuarios/direcciones/:id",
  requireRegisteredUser,
  asyncRoute(async (req, res) => {
    const id = parseId(req.params.id);
    const current = await prisma.userAddress.findFirst({ where: { id, userId: req.session.userId } });
    if (!current) return res.status(404).json({ error: "Dirección no encontrada." });
    await prisma.$transaction(async (tx) => {
      await tx.userAddress.delete({ where: { id } });
      if (current.isDefault) {
        const replacement = await tx.userAddress.findFirst({
          where: { userId: req.session.userId },
          orderBy: { createdAt: "asc" },
        });
        if (replacement) await tx.userAddress.update({ where: { id: replacement.id }, data: { isDefault: true } });
      }
      await recordAudit(tx, req, {
        action: "CUSTOMER_ADDRESS_DELETED",
        entityType: "UserAddress",
        entityId: id,
      });
    });
    res.json({ success: true });
  }),
);

app.post(
  "/api/usuarios/correo/reenviar-verificacion",
  requireRegisteredUser,
  asyncRoute(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.session.userId } });
    if (!user?.email) return res.status(400).json({ error: "La cuenta no tiene correo electrónico." });
    if (user.emailVerifiedAt) return res.json({ success: true, mensaje: "El correo ya está verificado." });
    const generated = createAccountToken("EMAIL_VERIFICATION");
    await prisma.$transaction(async (tx) => {
      await tx.accountToken.deleteMany({ where: { userId: user.id, type: "EMAIL_VERIFICATION", usedAt: null } });
      await tx.accountToken.create({
        data: { tokenHash: generated.tokenHash, type: "EMAIL_VERIFICATION", userId: user.id, email: user.email, expiresAt: generated.expiresAt },
      });
    });
    res.json({
      success: true,
      mensaje: "Si el correo es válido, recibirás instrucciones de verificación.",
      ...(isProduction ? {} : { tokenDesarrollo: generated.token }),
    });
  }),
);

app.post(
  "/api/usuarios/correo/verificar",
  asyncRoute(async (req, res) => {
    const tokenHash = hashAccountToken(req.body.token || "");
    const token = await prisma.accountToken.findFirst({
      where: { tokenHash, type: "EMAIL_VERIFICATION", usedAt: null, expiresAt: { gt: new Date() } },
    });
    if (!token) return res.status(400).json({ error: "El enlace de verificación no es válido o expiró." });
    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: token.userId }, data: { emailVerifiedAt: new Date() } });
      await tx.accountToken.update({ where: { id: token.id }, data: { usedAt: new Date() } });
      await recordAudit(tx, req, {
        actorUserId: token.userId,
        actorRole: "CUSTOMER",
        action: "CUSTOMER_EMAIL_VERIFIED",
        entityType: "User",
        entityId: token.userId,
      });
    });
    res.json({ success: true, mensaje: "Correo verificado correctamente." });
  }),
);

app.post(
  "/api/usuarios/contrasena/solicitar",
  limitAccountRecovery,
  asyncRoute(async (req, res) => {
    const email = String(req.body.email || "").trim().toLowerCase();
    const user = /^\S+@\S+\.\S+$/.test(email) ? await prisma.user.findUnique({ where: { email } }) : null;
    let developmentToken;
    if (user?.active && user.passwordHash) {
      const generated = createAccountToken("PASSWORD_RESET");
      developmentToken = generated.token;
      await prisma.$transaction(async (tx) => {
        await tx.accountToken.deleteMany({ where: { userId: user.id, type: "PASSWORD_RESET", usedAt: null } });
        await tx.accountToken.create({
          data: { tokenHash: generated.tokenHash, type: "PASSWORD_RESET", userId: user.id, email: user.email, expiresAt: generated.expiresAt },
        });
      });
    }
    res.json({
      success: true,
      mensaje: "Si existe una cuenta compatible, recibirás instrucciones para restablecer la contraseña.",
      ...(!isProduction && developmentToken ? { tokenDesarrollo: developmentToken } : {}),
    });
  }),
);

app.post(
  "/api/usuarios/contrasena/restablecer",
  asyncRoute(async (req, res) => {
    if (!validatePassword(req.body.contrasena)) {
      return res.status(400).json({ error: "La contraseña debe tener entre 8 y 72 caracteres." });
    }
    const tokenHash = hashAccountToken(req.body.token || "");
    const token = await prisma.accountToken.findFirst({
      where: { tokenHash, type: "PASSWORD_RESET", usedAt: null, expiresAt: { gt: new Date() } },
    });
    if (!token) return res.status(400).json({ error: "El enlace de recuperación no es válido o expiró." });
    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: token.userId }, data: { passwordHash: await bcrypt.hash(req.body.contrasena, 12) } });
      await tx.accountToken.update({ where: { id: token.id }, data: { usedAt: new Date() } });
      await tx.accountToken.deleteMany({ where: { userId: token.userId, type: "PASSWORD_RESET", id: { not: token.id } } });
      await recordAudit(tx, req, {
        actorUserId: token.userId,
        actorRole: "CUSTOMER",
        action: "CUSTOMER_PASSWORD_RESET",
        entityType: "User",
        entityId: token.userId,
      });
    });
    res.json({ success: true, mensaje: "La contraseña se actualizó correctamente." });
  }),
);

app.get("/api/usuarios/privacidad/exportar", requireRegisteredUser, noStore, asyncRoute(async (req, res) => {
  const userId = req.session.userId;
  const [user, addresses, consents, orders, tickets, reviews, favorites, likes, suggestions, preferences] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, select: { id: true, name: true, email: true, phone: true, locale: true, marketingOptIn: true, provider: true, emailVerifiedAt: true, lastLoginAt: true, createdAt: true, updatedAt: true } }),
    prisma.userAddress.findMany({ where: { userId } }),
    prisma.userConsent.findMany({ where: { userId } }),
    prisma.order.findMany({ where: { userId }, select: { id: true, folio: true, status: true, channel: true, fulfillmentMode: true, itemsSubtotal: true, discountTotal: true, taxTotal: true, deliveryFee: true, tipTotal: true, total: true, customerNotes: true, fulfillmentDetails: true, createdAt: true, updatedAt: true } }),
    prisma.supportTicket.findMany({ where: { userId }, select: { folio: true, type: true, priority: true, status: true, subject: true, description: true, createdAt: true, messages: { where: { visibility: "PUBLIC" }, select: { body: true, createdAt: true, authorId: true } } } }),
    prisma.productReview.findMany({ where: { userId }, select: { productId: true, rating: true, comment: true, verifiedPurchase: true, status: true, createdAt: true } }),
    prisma.productFavorite.findMany({ where: { userId }, select: { productId: true, createdAt: true } }),
    prisma.productLike.findMany({ where: { userId }, select: { productId: true, createdAt: true } }),
    prisma.customerSuggestion.findMany({ where: { userId }, select: { comment: true, status: true, createdAt: true } }),
    prisma.notificationPreference.findUnique({ where: { userId } }),
  ]);
  await prisma.$transaction((tx) => recordAudit(tx, req, { action: "CUSTOMER_DATA_EXPORTED", entityType: "User", entityId: userId, metadata: { format: "json" } }));
  res.setHeader("Content-Disposition", `attachment; filename="mokka-datos-${new Date().toISOString().slice(0, 10)}.json"`);
  res.json({ generadoEn: new Date().toISOString(), alcance: "Datos personales y actividad vinculada a la cuenta; se excluyen notas internas y secretos operativos.", perfil: user, direcciones: addresses, consentimientos: consents, pedidos: orders, soporte: tickets, resenas: reviews, favoritos: favorites, likes, sugerencias: suggestions, preferenciasNotificacion: preferences });
}));

app.delete("/api/usuarios/privacidad/cuenta", requireRegisteredUser, asyncRoute(async (req, res, next) => {
  const userId = req.session.userId, confirmation = String(req.body.confirmacion || "").trim().toUpperCase();
  if (confirmation !== "ELIMINAR") return res.status(400).json({ error: "Escribe ELIMINAR para confirmar la anonimización de la cuenta." });
  const user = await prisma.user.findUnique({ where: { id: userId }, include: { orders: { where: { status: { notIn: ["DELIVERED", "CANCELLED"] } }, select: { id: true } } } });
  if (!user) return res.status(404).json({ error: "Cuenta no encontrada." });
  if (user.orders.length) return res.status(409).json({ error: "Hay pedidos activos. Espera a que terminen o cancélalos antes de eliminar la cuenta." });
  if (user.provider === "LOCAL" && (!user.passwordHash || !await bcrypt.compare(String(req.body.contrasena || ""), user.passwordHash))) return res.status(401).json({ error: "La contraseña no es correcta." });
  await prisma.$transaction(async (tx) => {
    await recordAudit(tx, req, { action: "CUSTOMER_ACCOUNT_ANONYMIZED", entityType: "User", entityId: userId, metadata: { retainedFinancialRecords: true } });
    await tx.userAddress.deleteMany({ where: { userId } });
    await tx.userConsent.deleteMany({ where: { userId } });
    await tx.accountToken.deleteMany({ where: { userId } });
    await tx.notificationDelivery.deleteMany({ where: { userId } });
    await tx.notificationPreference.deleteMany({ where: { userId } });
    await tx.productFavorite.deleteMany({ where: { userId } });
    await tx.productLike.deleteMany({ where: { userId } });
    await tx.idempotencyKey.deleteMany({ where: { userId } });
    await tx.cart.deleteMany({ where: { userId } });
    await tx.productReview.updateMany({ where: { userId }, data: { displayName: "Usuario eliminado", photo: null, comment: "Reseña retirada por solicitud de privacidad.", status: "HIDDEN", moderationReason: "Cuenta anonimizada", moderatedAt: new Date() } });
    await tx.customerSuggestion.updateMany({ where: { userId }, data: { userId: null, comment: "Contenido retirado por solicitud de privacidad.", status: "ARCHIVED" } });
    const tickets = await tx.supportTicket.findMany({ where: { userId }, select: { id: true } });
    if (tickets.length) {
      await tx.supportTicket.updateMany({ where: { userId }, data: { subject: "Solicitud anonimizada", description: "Contenido retirado por solicitud de privacidad." } });
      await tx.supportMessage.updateMany({ where: { ticketId: { in: tickets.map((ticket) => ticket.id) }, authorId: userId }, data: { body: "Contenido retirado por solicitud de privacidad.", authorId: null } });
    }
    const userOrders = await tx.order.findMany({ where: { userId }, select: { id: true } });
    if (userOrders.length) await tx.order.updateMany({ where: { id: { in: userOrders.map((order) => order.id) } }, data: { fulfillmentDetails: { redacted: true }, customerNotes: null } });
    await tx.user.update({ where: { id: userId }, data: { name: "Usuario eliminado", email: null, username: null, passwordHash: null, photo: null, provider: "GUEST", providerSub: null, active: false, emailVerifiedAt: null, phone: null, marketingOptIn: false } });
  });
  req.session.destroy((error) => { if (error) return next(error); res.clearCookie("mokka.sid"); return res.json({ success: true, mensaje: "La cuenta fue anonimizada. Los registros fiscales y financieros permanecen sin datos de contacto." }); });
}));

app.post("/api/usuarios/logout", (req, res, next) => {
  req.session.destroy((error) => {
    if (error) return next(error);
    res.clearCookie("mokka.sid");
    return res.json({ success: true });
  });
});

app.get(
  "/api/sucursales",
  asyncRoute(async (_req, res) => {
    const branches = await prisma.branch.findMany({
      where: { active: true },
      include: {
        regularHours: { orderBy: { id: "asc" } },
        specialHours: { where: { date: { gte: new Date(new Date().toISOString().slice(0, 10)) } }, orderBy: { date: "asc" }, take: 30 },
        channels: true,
      },
      orderBy: [{ isDefault: "desc" }, { name: "asc" }],
    });
    res.json(branches.map(branchDto));
  }),
);

app.get(
  "/api/configuracion-comercial",
  asyncRoute(async (_req, res) => {
    const settings = await prisma.commerceSettings.findUnique({ where: { id: 1 } });
    if (!settings) return res.status(404).json({ error: "La configuración comercial no está disponible." });
    res.json({
      moneda: settings.currency,
      preciosIncluyenImpuestos: settings.pricesIncludeTax,
      tasaImpuesto: Number(settings.taxRate),
      propinasSugeridas: settings.tipPercentages,
      compraInvitado: settings.allowGuestCheckout,
      pedidosProgramados: settings.allowScheduledOrders,
      diasMaximosProgramacion: settings.maxScheduledDays,
      intervaloPedidosMinutos: settings.orderIntervalMinutes,
      ventanaCancelacionMinutos: settings.cancellationWindowMin,
      fidelidad: { habilitada: settings.loyaltyEnabled, puntosPorMoneda: Number(settings.pointsPerCurrency), valorMonedaPorPunto: Number(settings.currencyPerPoint), minimoCanjePuntos: settings.minimumRedeemPoints, maximoCanjePorcentaje: Number(settings.maximumRedeemPercent), vencimientoDias: settings.pointsExpirationDays },
      metodosPago: ["CASH", ...(!isProduction ? ["CARD_TEST"] : []), ...(mercadoPago.configuration.enabled ? ["MERCADO_PAGO"] : [])],
      mercadoPago: { habilitado: mercadoPago.configuration.enabled, modo: mercadoPago.configuration.mode },
    });
  }),
);

app.post(
  "/api/webhooks/mercado-pago",
  asyncRoute(async (req, res) => {
    const dataId = String(req.query["data.id"] || req.body?.data?.id || "").trim();
    const type = String(req.query.type || req.body?.type || "").toLowerCase();
    const requestId = String(req.get("x-request-id") || "").trim();
    if (!dataId || (type && type !== "payment")) return res.status(200).json({ received: true, ignored: true });
    let validSignature = false;
    try {
      validSignature = mercadoPago.validateWebhook({ xSignature: req.get("x-signature"), xRequestId: requestId, dataId });
    } catch {
      validSignature = false;
    }
    if (!validSignature) return res.status(401).json({ error: "Firma de webhook no válida." });
    await reconcileMercadoPagoPayment(dataId, { source: "WEBHOOK", requestId });
    res.status(200).json({ received: true });
  }),
);

app.get(
  "/api/pagos/mercado-pago/retorno",
  requireUser,
  noStore,
  asyncRoute(async (req, res) => {
    const paymentId = String(req.query.payment_id || req.query.collection_id || "").trim();
    if (!/^\d+$/.test(paymentId)) return res.status(400).json({ error: "El retorno no incluye un identificador de pago válido." });
    const order = await reconcileMercadoPagoPayment(paymentId, { source: "RETURN" });
    if (order.userId !== req.session.userId) return res.status(403).json({ error: "El pago no pertenece a tu sesión." });
    res.json({ success: true, pedido: orderDto(order) });
  }),
);

app.get(
  "/api/categorias",
  asyncRoute(async (req, res) => {
    const context = await resolveCatalogContext(req.query);
    const categories = await prisma.category.findMany({
      where: { active: true, branchRules: { some: { branchId: context.branchId, active: true } } },
      include: { branchRules: { where: { branchId: context.branchId }, take: 1 } },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    });
    res.json(categories.map((category) => ({
      id: category.id,
      slug: category.slug,
      nombre: category.name,
      descripcion: category.description,
      orden: category.branchRules[0]?.sortOrder ?? category.sortOrder,
    })));
  }),
);

app.get(
  "/api/productos",
  asyncRoute(async (req, res) => res.json(await getCatalog(req.session?.userId, false, req.query))),
);

app.get(
  "/api/productos/:id",
  asyncRoute(async (req, res) => {
    const context = await resolveCatalogContext(req.query);
    const product = await prisma.product.findFirst({
      where: {
        id: parseId(req.params.id),
        active: true,
        categoryEntity: { is: { active: true, branchRules: { some: { branchId: context.branchId, active: true } } } },
      },
      include: productInclude(req.session?.userId, context),
    });
    if (!product) return res.status(404).json({ error: "Producto no encontrado." });
    res.json(productDto(product));
  }),
);

app.get(
  "/api/productos/:id/complementos",
  asyncRoute(async (req, res) => {
    const id = parseId(req.params.id);
    const context = await resolveCatalogContext(req.query);
    const product = await prisma.product.findFirst({
      where: {
        id,
        active: true,
        categoryEntity: { is: { active: true, branchRules: { some: { branchId: context.branchId, active: true } } } },
      },
      include: {
        ...productInclude(req.session?.userId, context),
        suggestionsFrom: {
          orderBy: { position: "asc" },
          include: { suggested: { include: productInclude(req.session?.userId, context) } },
        },
        allowedExtrasFrom: {
          include: { extra: { include: productInclude(req.session?.userId, context) } },
        },
        addonGroups: {
          orderBy: { sortOrder: "asc" },
          include: {
            group: {
              include: {
                items: {
                  where: { active: true },
                  orderBy: [{ sortOrder: "asc" }, { extraProductId: "asc" }],
                  include: { extraProduct: { include: productInclude(req.session?.userId, context) } },
                },
              },
            },
          },
        },
      },
    });
    if (!product) return res.status(404).json({ error: "Producto principal no encontrado." });
    const suggestions = product.suggestionsFrom.map((entry) => productDto(entry.suggested));
    const addonGroups = authoritativeAddonGroups(product).map((group) => ({
      id: group.id,
      codigo: group.code,
      nombre: group.name,
      descripcion: group.description,
      minimo: group.minSelections,
      maximo: group.maxSelections,
      obligatorio: group.required,
      opciones: group.items
        .filter((item) => item.active !== false)
        .map((item) => ({ ...productDto(item.extraProduct), precioAlternativo: item.priceOverride === null ? null : Number(item.priceOverride) })),
    }));
    let extras = addonGroups.flatMap((group) => group.opciones);
    if (!extras.length) extras = product.allowedExtrasFrom.map((entry) => productDto(entry.extra));
    if (!extras.length && !productBelongsToCategory(product, "extras")) {
      extras = (
        await prisma.product.findMany({
          where: {
            active: true,
            categoryEntity: { is: { slug: "extras", active: true, branchRules: { some: { branchId: context.branchId, active: true } } } },
          },
          include: productInclude(req.session?.userId, context),
        })
      ).map(productDto);
    }
    res.json({ productoPrincipal: productDto(product), sugerencias: suggestions, gruposExtras: addonGroups, extras });
  }),
);

app.get(
  "/api/carrito/:usuarioId",
  requireUser,
  asyncRoute(async (req, res) => {
    const requestedId = parseId(req.params.usuarioId, "usuarioId");
    if (requestedId !== req.session.userId) return res.status(403).json({ error: "El carrito no pertenece a la sesión." });
    res.json(await getCartItems(req.session.userId));
  }),
);

app.put(
  "/api/carrito/contexto",
  requireUser,
  asyncRoute(async (req, res) => {
    const context = await resolveCatalogContext(req.body);
    const cart = await ensureCart(req.session.userId);
    const itemCount = await prisma.cartItem.count({ where: { cartId: cart.id } });
    const changesContext = cart.branchId !== context.branchId || cart.channel !== context.channel || cart.fulfillmentMode !== context.fulfillmentMode;
    if (itemCount && changesContext) {
      return res.status(409).json({ error: "Vacía el carrito antes de cambiar de sucursal o modalidad." });
    }
    const updated = await prisma.cart.update({
      where: { id: cart.id },
      data: { branchId: context.branchId, channel: context.channel, fulfillmentMode: context.fulfillmentMode },
    });
    res.json({
      success: true,
      contexto: { sucursalId: updated.branchId, canal: updated.channel, modalidad: updated.fulfillmentMode },
    });
  }),
);

app.post(
  "/api/carrito/agregar-pedido",
  requireUser,
  asyncRoute(async (req, res) => {
    const { productoPrincipalId, productosAdicionalesIds, extrasIds } = req.body;
    const productId = parseId(productoPrincipalId, "productoPrincipalId");
    const suggestionIds = parseIdList(productosAdicionalesIds);
    const extraIds = parseIdList(extrasIds);
    const requestedVariantId = req.body.varianteId ? parseId(req.body.varianteId, "varianteId") : null;
    const modifierOptionIds = parseIdList(req.body.modificadoresIds);
    const specialInstructions = String(req.body.instrucciones || "").trim();
    if (specialInstructions.length > 500) return res.status(400).json({ error: "Las instrucciones no pueden superar 500 caracteres." });
    if (suggestionIds.length > 2) return res.status(400).json({ error: "Sólo se permiten dos sugerencias." });

    const ids = [...new Set([productId, ...suggestionIds, ...extraIds])];
    const cart = await ensureCart(req.session.userId);
    const products = await prisma.product.findMany({
      where: { id: { in: ids }, active: true },
      include: {
        categoryEntity: true,
        allowedExtrasFrom: true,
        addonGroups: {
          orderBy: { sortOrder: "asc" },
          include: { group: { include: { items: { where: { active: true }, orderBy: [{ sortOrder: "asc" }, { extraProductId: "asc" }] } } } },
        },
        branchOffers: { where: { branchId: cart.branchId, channel: cart.channel }, take: 1 },
      },
    });
    const byId = new Map(products.map((product) => [product.id, product]));
    const main = byId.get(productId);
    if (!main) return res.status(404).json({ error: "El producto principal no existe." });
    const configuration = await resolveProductConfiguration(productId, requestedVariantId, modifierOptionIds);
    for (const id of suggestionIds) {
      if (!byId.has(id)) return res.status(404).json({ error: `El producto sugerido ${id} no existe.` });
    }
    for (const id of extraIds) {
      const extra = byId.get(id);
      if (!extra) return res.status(404).json({ error: `El extra ${id} no existe.` });
      if (!productBelongsToCategory(extra, "extras")) return res.status(400).json({ error: `${extra.name} no es un extra.` });
    }

    const existingCartItems = await prisma.cartItem.findMany({ where: { cartId: cart.id }, include: { extras: true } });
    const stockNeeds = calculateCartStockNeeds(existingCartItems);
    for (const selectedId of [productId, ...suggestionIds, ...extraIds]) {
      stockNeeds.set(selectedId, (stockNeeds.get(selectedId) || 0) + 1);
    }
    for (const [selectedId, quantity] of stockNeeds) {
      const selectedProduct = byId.get(selectedId) || await prisma.product.findUnique({
        where: { id: selectedId },
        include: {
          categoryEntity: true,
          allowedExtrasFrom: true,
          addonGroups: {
            orderBy: { sortOrder: "asc" },
            include: { group: { include: { items: { where: { active: true }, orderBy: [{ sortOrder: "asc" }, { extraProductId: "asc" }] } } } },
          },
          branchOffers: { where: { branchId: cart.branchId, channel: cart.channel }, take: 1 },
        },
      });
      const effective = selectedProduct ? effectiveProductOffer(selectedProduct) : null;
      if (!selectedProduct || !effective.available || effective.stock < quantity) {
        return res.status(409).json({ error: `Stock insuficiente para "${selectedProduct?.name || selectedId}".` });
      }
    }

    const addonValidation = validateAddonSelection(main, extraIds);
    if (!addonValidation.valid) return res.status(400).json({ error: addonValidation.errors[0] });

    const configuredSuggestions = await prisma.productSuggestion.findMany({ where: { productId }, select: { suggestedId: true } });
    if (configuredSuggestions.length) {
      const allowedIds = new Set(configuredSuggestions.map((entry) => entry.suggestedId));
      if (suggestionIds.some((id) => !allowedIds.has(id))) {
        return res.status(400).json({ error: "Uno de los productos adicionales no corresponde a las sugerencias disponibles." });
      }
    }

    const currentItems = await prisma.cartItem.findMany({
      where: { cartId: cart.id, productId },
      include: { extras: true, modifiers: true },
    });
    const sortedExtraIds = [...extraIds].sort((a, b) => a - b);
    const sortedModifierIds = configuration.selectedOptions.map((option) => option.id).sort((a, b) => a - b);
    const matchingItem = currentItems.find((item) => {
      const current = item.extras.map((extra) => extra.productId).sort((a, b) => a - b);
      const currentModifiers = item.modifiers.map((modifier) => modifier.optionId).sort((a, b) => a - b);
      return item.variantId === configuration.variant?.id
        && (item.specialInstructions || "") === specialInstructions
        && current.length === sortedExtraIds.length
        && current.every((id, index) => id === sortedExtraIds[index])
        && currentModifiers.length === sortedModifierIds.length
        && currentModifiers.every((id, index) => id === sortedModifierIds[index]);
    });

    if (matchingItem) {
      await prisma.cartItem.update({ where: { id: matchingItem.id }, data: { quantity: { increment: 1 } } });
    } else {
      const mainEffective = effectiveProductOffer(main);
      const configuredPrice = mainEffective.price + Number(configuration.variant?.priceDelta || 0);
      await prisma.cartItem.create({
        data: {
          cartId: cart.id,
          productId,
          variantId: configuration.variant?.id || null,
          specialInstructions: specialInstructions || null,
          unitPrice: configuredPrice,
          discountPercent: main.discountPercent,
          finalPrice: discountedPrice({ ...main, price: configuredPrice }),
          modifiers: {
            create: configuration.selectedOptions.map((option) => ({ optionId: option.id, priceDelta: Number(option.priceDelta) })),
          },
          extras: {
            create: extraIds.map((id) => {
              const extra = byId.get(id);
              const effective = effectiveProductOffer(extra);
              return { productId: id, price: discountedPrice({ ...extra, price: effective.price }) };
            }),
          },
        },
      });
    }

    for (const suggestionId of suggestionIds) {
      const existing = await prisma.cartItem.findFirst({
        where: { cartId: cart.id, productId: suggestionId, extras: { none: {} } },
      });
      if (existing) {
        await prisma.cartItem.update({ where: { id: existing.id }, data: { quantity: { increment: 1 } } });
      } else {
        const product = byId.get(suggestionId);
        const effective = effectiveProductOffer(product);
        await prisma.cartItem.create({
          data: {
            cartId: cart.id,
            productId: suggestionId,
            unitPrice: effective.price,
            discountPercent: product.discountPercent,
            finalPrice: discountedPrice({ ...product, price: effective.price }),
          },
        });
      }
    }
    res.json(await getCartItems(req.session.userId));
  }),
);

app.post(
  "/api/carrito/actualizar-cantidad",
  requireUser,
  asyncRoute(async (req, res) => {
    const { idUnicoItem, accion } = req.body;
    const item = await prisma.cartItem.findFirst({
      where: { id: String(idUnicoItem), cart: { userId: req.session.userId } },
      include: { cart: { include: { items: { include: { extras: true } } } }, extras: true },
    });
    if (!item) return res.status(404).json({ error: "Artículo no encontrado." });
    if (accion === "incrementar") {
      const stockNeeds = calculateCartStockNeeds(item.cart.items);
      stockNeeds.set(item.productId, (stockNeeds.get(item.productId) || 0) + 1);
      for (const extra of item.extras) stockNeeds.set(extra.productId, (stockNeeds.get(extra.productId) || 0) + 1);
      const stockProducts = await prisma.product.findMany({
        where: { id: { in: [...stockNeeds.keys()] } },
        include: { branchOffers: { where: { branchId: item.cart.branchId, channel: item.cart.channel }, take: 1 } },
      });
      const stockById = new Map(stockProducts.map((product) => [product.id, product]));
      for (const [productIdToCheck, quantity] of stockNeeds) {
        const product = stockById.get(productIdToCheck);
        const effective = product ? effectiveProductOffer(product) : null;
        if (!product || !effective?.available || effective.stock < quantity) {
          return res.status(409).json({ error: `Stock insuficiente para "${product?.name || productIdToCheck}".` });
        }
      }
      await prisma.cartItem.update({ where: { id: item.id }, data: { quantity: { increment: 1 } } });
    } else if (accion === "decrementar" && item.quantity > 1) {
      await prisma.cartItem.update({ where: { id: item.id }, data: { quantity: { decrement: 1 } } });
    } else if (accion === "decrementar") {
      await prisma.cartItem.delete({ where: { id: item.id } });
    } else {
      return res.status(400).json({ error: "Acción no válida." });
    }
    res.json(await getCartItems(req.session.userId));
  }),
);

app.delete(
  "/api/carrito/eliminar/:usuarioId/:idUnicoItem",
  requireUser,
  asyncRoute(async (req, res) => {
    if (parseId(req.params.usuarioId, "usuarioId") !== req.session.userId) {
      return res.status(403).json({ error: "El carrito no pertenece a la sesión." });
    }
    const item = await prisma.cartItem.findFirst({
      where: { id: req.params.idUnicoItem, cart: { userId: req.session.userId } },
    });
    if (item) await prisma.cartItem.delete({ where: { id: item.id } });
    res.json(await getCartItems(req.session.userId));
  }),
);

app.post(
  "/api/carrito/checkout",
  requireUser,
  asyncRoute(async (req, res) => {
    const requestedPaymentMethod = String(req.body.metodoPago || "").trim().toUpperCase();
    const method = ["MERCADO PAGO", "MERCADO_PAGO", "CARD"].includes(requestedPaymentMethod) ? "CARD"
      : requestedPaymentMethod === "TARJETA" ? "CARD_TEST"
      : ["EFECTIVO", "CASH"].includes(requestedPaymentMethod) ? "CASH" : null;
    if (!method) return res.status(400).json({ error: "Método de pago no válido." });
    if (method === "CARD" && !mercadoPago.configuration.enabled) return res.status(503).json({ error: "Mercado Pago aún no está configurado." });
    if (isProduction && method === "CARD_TEST") return res.status(409).json({ error: "El pago de tarjeta de prueba está deshabilitado en producción. Configura un proveedor real antes de publicarlo." });
    const tipPercent = Number(req.body.propinaPorcentaje || 0);
    if (!Number.isFinite(tipPercent) || tipPercent < 0 || tipPercent > 100) return res.status(400).json({ error: "La propina no es válida." });
    const idempotency = checkoutIdempotency(req, method, tipPercent);
    res.setHeader("Idempotency-Key", idempotency.key);
    const previous = await prisma.idempotencyKey.findUnique({
      where: { userId_scope_key: { userId: req.session.userId, scope: "CHECKOUT", key: idempotency.key } },
    });
    if (previous) {
      if (previous.requestHash !== idempotency.requestHash) return res.status(409).json({ error: "La clave de idempotencia ya fue usada con otra solicitud." });
      if (previous.status === "COMPLETED" && previous.responseBody) return res.status(previous.responseStatus || 200).json(previous.responseBody);
      return res.status(409).json({ error: "El checkout con esta clave todavía está en proceso." });
    }

    let payload;
    try {
      payload = await prisma.$transaction(async (tx) => {
        await tx.idempotencyKey.create({
          data: {
            userId: req.session.userId,
            scope: "CHECKOUT",
            key: idempotency.key,
            requestHash: idempotency.requestHash,
            status: "PROCESSING",
            expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          },
        });
        const cart = await tx.cart.findUnique({
        where: { userId: req.session.userId },
        include: {
          branch: { include: { channels: true, regularHours: true, specialHours: true } },
          items: {
            include: {
              product: true,
              variant: true,
              modifiers: { include: { option: { include: { group: true } } } },
              extras: { include: { product: true } },
            },
          },
        },
      });
      if (!cart?.items.length) {
        const error = new Error("El carrito está vacío.");
        error.status = 400;
        throw error;
      }

      const stockNeeded = new Map();
      for (const item of cart.items) {
        stockNeeded.set(item.productId, (stockNeeded.get(item.productId) || 0) + item.quantity);
        for (const extra of item.extras) {
          stockNeeded.set(extra.productId, (stockNeeded.get(extra.productId) || 0) + item.quantity);
        }
      }

      if (!cart.branchId) throw Object.assign(new Error("Selecciona una sucursal antes de confirmar el pedido."), { status: 409 });
      const sellableProducts = await tx.product.findMany({
        where: { id: { in: [...stockNeeded.keys()] }, active: true },
        select: { id: true, name: true },
      });
      const sellableById = new Map(sellableProducts.map((product) => [product.id, product]));
      for (const [productId, quantity] of stockNeeded) {
        const product = sellableById.get(productId);
        if (!product) throw Object.assign(new Error(`El producto ${productId} ya no esta activo.`), { status: 409 });
        const localUpdated = await tx.branchProductOffer.updateMany({
          where: { branchId: cart.branchId, productId, channel: cart.channel, active: true, stock: { gte: quantity } },
          data: { stock: { decrement: quantity } },
        });
        if (!localUpdated.count) {
          const error = new Error(`Stock insuficiente para "${product.name}" en la sucursal y canal seleccionados.`);
          error.status = 409;
          throw error;
        }
      }
      await syncLegacyProductStockProjection(tx, [...stockNeeded.keys()]);

      const settings = await tx.commerceSettings.findUnique({ where: { id: 1 } });
      const channelSettings = cart.branch?.channels.find((entry) => entry.enabled && entry.channel === cart.channel && entry.fulfillmentMode === cart.fulfillmentMode);
      const baseTotals = calculateCheckoutTotals(cart.items, {
        pricesIncludeTax: settings?.pricesIncludeTax ?? true,
        taxRate: Number(settings?.taxRate || 0),
        tipPercent,
        fulfillmentMode: cart.fulfillmentMode,
        deliveryFee: Number(channelSettings?.deliveryFee || 0),
        freeDeliveryFrom: channelSettings?.freeDeliveryFrom === null || channelSettings?.freeDeliveryFrom === undefined ? null : Number(channelSettings.freeDeliveryFrom),
      });
      const user = await tx.user.findUnique({ where: { id: req.session.userId } });
      if (cart.fulfillmentMode === "DELIVERY" && channelSettings?.minimumOrder !== null && channelSettings?.minimumOrder !== undefined && baseTotals.itemsSubtotal < Number(channelSettings.minimumOrder)) {
        throw Object.assign(new Error(`El pedido mínimo para entrega es de $${Number(channelSettings.minimumOrder).toFixed(2)} ${settings?.currency || "MXN"}.`), { status: 409 });
      }
      const appliedPromotions = await selectOrderPromotions(tx, { lines: promotionLinesFromCart(cart.items), subtotal: baseTotals.itemsSubtotal, deliveryFee: baseTotals.deliveryFee, channel: cart.channel, fulfillmentMode: cart.fulfillmentMode, couponCode: String(req.body.cupon || "").trim().toUpperCase(), userId: user.provider === "GUEST" ? null : user.id });
      const promotionTotals = totalsWithPromotions(baseTotals, appliedPromotions, settings, tipPercent);
      const loyaltyQuote = await quoteLoyaltyRedemption(tx, { user, settings, requestedPoints: req.body.puntosCanjear, payableTotal: promotionTotals.total });
      const totals = loyaltyQuote ? { ...promotionTotals, discountTotal: roundMoney(promotionTotals.discountTotal + loyaltyQuote.discount), total: roundMoney(promotionTotals.total - loyaltyQuote.discount), loyaltyDiscount: loyaltyQuote.discount } : promotionTotals;
      const fulfillment = await resolveCheckoutFulfillment(tx, cart, user, settings, channelSettings, req.body);
      const paymentProvider = paymentProviderForMethod(method);
      const paymentReference = method === "CARD_TEST" ? `TEST-${randomUUID()}` : null;
      const tracking = createTrackingToken();
      const created = await tx.order.create({
        data: {
          folio: generateOrderFolio(),
          userId: user.id,
          email: user.email,
          branchId: cart.branchId,
          branchName: cart.branch?.name || null,
          channel: cart.channel,
          fulfillmentMode: cart.fulfillmentMode,
          status: "PENDING",
          itemsSubtotal: totals.itemsSubtotal,
          discountTotal: totals.discountTotal,
          taxTotal: totals.taxTotal,
          deliveryFee: totals.deliveryFee,
          tipTotal: totals.tipTotal,
          currency: settings?.currency || "MXN",
          total: totals.total,
          scheduledFor: fulfillment.scheduledFor,
          promisedAt: fulfillment.promisedAt,
          fulfillmentDetails: fulfillment.fulfillmentDetails,
          customerNotes: fulfillment.customerNotes,
          trackingTokenHash: tracking.tokenHash,
          trackingTokenExpiresAt: tracking.expiresAt,
          payment: {
            create: {
              method,
              status: method === "CARD_TEST" ? "PAID" : "PENDING",
              provider: paymentProvider,
              amount: totals.total,
              externalReference: paymentReference,
              paidAt: method === "CARD_TEST" ? new Date() : null,
              attempts: {
                create: {
                  idempotencyKey: idempotency.key,
                  provider: paymentProvider,
                  providerReference: paymentReference,
                  status: method === "CARD_TEST" ? "SUCCEEDED" : "CREATED",
                  amount: totals.total,
                  currency: settings?.currency || "MXN",
                  metadata: { testMode: method === "CARD_TEST", channel: cart.channel },
                  completedAt: method === "CARD_TEST" ? new Date() : null,
                },
              },
              events: {
                create: {
                  type: method === "CARD_TEST" ? "PAYMENT_CAPTURED" : "PAYMENT_CREATED",
                  payload: { method, provider: paymentProvider, amount: totals.total, testMode: method === "CARD_TEST" },
                },
              },
            },
          },
          items: {
            create: cart.items.map((item) => {
              const extrasTotal = item.extras.reduce((sum, extra) => sum + Number(extra.price), 0);
              const modifiersTotal = item.modifiers.reduce((sum, modifier) => sum + Number(modifier.priceDelta) * modifier.quantity, 0);
              const unitPrice = Number(item.finalPrice) + extrasTotal + modifiersTotal;
              return {
                productId: item.productId,
                name: item.product.name,
                variantName: item.variant?.name || null,
                variantPriceDelta: Number(item.variant?.priceDelta || 0),
                specialInstructions: item.specialInstructions,
                unitPrice: Number(unitPrice.toFixed(2)),
                quantity: item.quantity,
                subtotal: Number((unitPrice * item.quantity).toFixed(2)),
                extras: {
                  create: item.extras.map((extra) => ({
                    productId: extra.productId,
                    name: extra.product.name,
                    price: Number(extra.price),
                  })),
                },
                modifiers: {
                  create: item.modifiers.map((modifier) => ({
                    groupName: modifier.option.group.name,
                    optionName: modifier.option.name,
                    priceDelta: Number(modifier.priceDelta),
                    quantity: modifier.quantity,
                  })),
                },
              };
            }),
          },
          events: {
            create: [
              {
                type: "ORDER_CREATED",
                toStatus: "PENDING",
                actorUserId: user.id,
                metadata: {
                  channel: cart.channel,
                  fulfillmentMode: cart.fulfillmentMode,
                  paymentMethod: method,
                  scheduled: fulfillment.scheduled,
                  scheduledFor: fulfillment.scheduledFor?.toISOString() || null,
                  addressId: fulfillment.fulfillmentDetails.addressId || null,
                  tableReference: fulfillment.fulfillmentDetails.tableReference || null,
                },
              },
              {
                type: method === "CARD_TEST" ? "PAYMENT_CAPTURED" : "PAYMENT_PENDING",
                actorUserId: user.id,
                metadata: { method, amount: totals.total, testMode: method === "CARD_TEST" },
              },
            ],
          },
          promotionRedemptions: appliedPromotions.length ? { create: appliedPromotions.map((entry) => ({ promotionId: entry.promotion.id, userId: user.provider === "GUEST" ? null : user.id, discountAmount: entry.discount, couponCode: entry.promotion.couponRequired ? String(req.body.cupon || "").trim().toUpperCase() : null })) } : undefined,
        },
        include: orderInclude,
      });
      await reserveOrderIngredients(tx, { branchId: cart.branchId, orderId: created.id, actorUserId: user.id, items: created.items });
      await enqueueNotification(tx, { userId: user.id, eventType: "ORDER_CREATED", idempotencyKey: `ORDER-${created.id}-CREATED`, payload: { orderId: created.id, folio: created.folio, total: Number(created.total).toFixed(2), estado: orderStatusLabel(created.status) } });
      await reserveLoyaltyPoints(tx, { quote: loyaltyQuote, orderId: created.id, actorUserId: user.id });
      if (cart.fulfillmentMode === "DELIVERY") {
        await tx.deliveryAssignment.create({
          data: {
            orderId: created.id,
            branchId: cart.branchId,
            status: "PENDING_ASSIGNMENT",
            events: { create: { status: "PENDING_ASSIGNMENT", actorUserId: user.id, metadata: { coverageStatus: fulfillment.fulfillmentDetails.coverageStatus } } },
          },
        });
      }
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
        const finalizedOrder = loyaltyQuote || cart.fulfillmentMode === "DELIVERY" ? await tx.order.findUnique({ where: { id: created.id }, include: orderInclude }) : created;
        const response = {
          success: true,
          mensaje: "Pedido procesado y stock reservado.",
          pedido: orderDto(finalizedOrder),
          seguimientoToken: tracking.token,
          seguimientoUrl: `/seguimiento#token=${encodeURIComponent(tracking.token)}`,
          seguimientoExpira: tracking.expiresAt.toISOString(),
        };
        await tx.idempotencyKey.update({
          where: { userId_scope_key: { userId: user.id, scope: "CHECKOUT", key: idempotency.key } },
          data: { status: "COMPLETED", responseStatus: 200, responseBody: response, resourceType: "Order", resourceId: String(created.id) },
        });
        return response;
      });
    } catch (error) {
      if (error?.code === "P2002") {
        const concurrent = await prisma.idempotencyKey.findUnique({ where: { userId_scope_key: { userId: req.session.userId, scope: "CHECKOUT", key: idempotency.key } } });
        if (concurrent?.status === "COMPLETED" && concurrent.responseBody) return res.status(concurrent.responseStatus || 200).json(concurrent.responseBody);
        return res.status(409).json({ error: "El checkout ya está siendo procesado." });
      }
      throw error;
    }
    if (method === "CARD") {
      try {
        const order = await prisma.order.findUnique({ where: { id: payload.pedido.id }, include: orderInclude });
        payload.checkoutMercadoPago = await createMercadoPagoPreferenceForOrder(order, idempotency.key);
        payload.mensaje = "Pedido creado. Continúa en Mercado Pago para autorizar el pago.";
        await prisma.idempotencyKey.update({ where: { userId_scope_key: { userId: req.session.userId, scope: "CHECKOUT", key: idempotency.key } }, data: { responseBody: payload } });
      } catch {
        const failure = { error: "El pedido fue creado, pero no fue posible abrir Mercado Pago. Puedes reintentar el pago desde el pedido.", pedidoId: payload.pedido.id, reintentarUrl: `/api/pedidos/${payload.pedido.id}/pago/mercado-pago` };
        await prisma.idempotencyKey.update({ where: { userId_scope_key: { userId: req.session.userId, scope: "CHECKOUT", key: idempotency.key } }, data: { responseStatus: 503, responseBody: failure } });
        return res.status(503).json(failure);
      }
    }
    res.json(payload);
  }),
);

app.post(
  "/api/pedidos/:id/pago/mercado-pago",
  requireUser,
  asyncRoute(async (req, res) => {
    const id = parseId(req.params.id, "pedidoId");
    const order = await prisma.order.findFirst({ where: { id, userId: req.session.userId }, include: orderInclude });
    if (!order) return res.status(404).json({ error: "Pedido no encontrado." });
    if (order.status !== "PENDING" || order.payment?.method !== "CARD") return res.status(409).json({ error: "Este pedido no admite reintentar Mercado Pago." });
    if (["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(order.payment.status)) return res.status(409).json({ error: "El pedido ya tiene un pago confirmado." });
    const key = String(req.get("Idempotency-Key") || req.body.claveIdempotencia || `MP-RETRY-${id}-${randomUUID()}`).slice(0, 100);
    const checkoutMercadoPago = await createMercadoPagoPreferenceForOrder(order, key);
    res.json({ success: true, pedidoId: id, checkoutMercadoPago });
  }),
);

app.post(
  "/api/pagos/mercado-pago/reintentar-ultimo",
  requireUser,
  asyncRoute(async (req, res) => {
    const order = await prisma.order.findFirst({
      where: {
        userId: req.session.userId,
        status: "PENDING",
        payment: { is: { method: "CARD", status: { in: ["PENDING", "FAILED"] } } },
      },
      include: orderInclude,
      orderBy: { createdAt: "desc" },
    });
    if (!order) return res.status(404).json({ error: "No hay un pago pendiente de Mercado Pago en esta sesión." });
    const key = String(req.get("Idempotency-Key") || req.body.claveIdempotencia || `MP-RECOVER-${order.id}-${randomUUID()}`).slice(0, 100);
    const checkoutMercadoPago = await createMercadoPagoPreferenceForOrder(order, key);
    res.json({ success: true, pedidoId: order.id, checkoutMercadoPago });
  }),
);

app.get(
  "/api/pedidos/historial",
  requireRegisteredUser,
  asyncRoute(async (req, res) => {
    const orders = await prisma.order.findMany({
      where: { userId: req.session.userId },
      include: orderInclude,
      orderBy: { createdAt: "desc" },
    });
    res.json(orders.map(orderDto));
  }),
);

app.post(
  "/api/pedidos/:id/repetir",
  requireRegisteredUser,
  asyncRoute(async (req, res) => {
    const id = parseId(req.params.id, "pedidoId");
    const order = await prisma.order.findFirst({
      where: { id, userId: req.session.userId },
      include: {
        items: {
          include: { extras: true, modifiers: true },
          orderBy: { id: "asc" },
        },
      },
    });
    if (!order) return res.status(404).json({ error: "Pedido no encontrado." });

    const cart = await ensureCart(req.session.userId);
    const currentItemCount = await prisma.cartItem.count({ where: { cartId: cart.id } });
    if (currentItemCount) return res.status(409).json({ error: "VacÃ­a tu carrito antes de repetir un pedido anterior." });
    const prepared = await prepareRepeatedOrder(order, req.session.userId);

    await prisma.$transaction(async (tx) => {
      const itemCount = await tx.cartItem.count({ where: { cartId: cart.id } });
      if (itemCount) throw Object.assign(new Error("El carrito cambiÃ³ mientras reconstruÃ­amos el pedido. IntÃ©ntalo de nuevo."), { status: 409 });
      await tx.cart.update({
        where: { id: cart.id },
        data: {
          branchId: prepared.context.branchId,
          channel: prepared.context.channel,
          fulfillmentMode: prepared.context.fulfillmentMode,
          status: "ACTIVE",
        },
      });
      for (const line of prepared.lines) {
        await tx.cartItem.create({
          data: {
            cartId: cart.id,
            productId: line.product.id,
            variantId: line.configuration.variant?.id || null,
            quantity: line.quantity,
            unitPrice: line.configuredPrice,
            discountPercent: line.product.discountPercent,
            finalPrice: line.finalPrice,
            specialInstructions: line.historical.specialInstructions || null,
            modifiers: {
              create: line.configuration.selectedOptions.map((option) => ({
                optionId: option.id,
                priceDelta: Number(option.priceDelta),
              })),
            },
            extras: {
              create: line.extras.map((extra) => ({
                productId: extra.id,
                price: discountedPrice({ price: effectiveProductOffer(extra).price, discountPercent: extra.discountPercent }),
              })),
            },
          },
        });
      }
      await recordAudit(tx, req, {
        action: "ORDER_REPEATED_TO_CART",
        entityType: "Order",
        entityId: order.id,
        metadata: { cartId: cart.id, lines: prepared.lines.length, warnings: prepared.warnings },
      });
    });

    res.json({
      success: true,
      mensaje: "Pedido reconstruido con precios y disponibilidad actuales.",
      advertencias: prepared.warnings,
      carrito: await getCartItems(req.session.userId),
      contexto: {
        sucursalId: prepared.context.branchId,
        sucursalCodigo: prepared.context.branch.code,
        canal: prepared.context.channel,
        modalidad: prepared.context.fulfillmentMode,
      },
    });
  }),
);

app.get(
  "/api/pedidos/seguimiento/publico/:token",
  noStore,
  asyncRoute(async (req, res) => {
    const token = String(req.params.token || "");
    if (token.length < 40 || token.length > 100) return res.status(404).json({ error: "Enlace de seguimiento no válido o vencido." });
    const order = await prisma.order.findFirst({
      where: { trackingTokenHash: hashTrackingToken(token), trackingTokenExpiresAt: { gt: new Date() } },
      include: orderInclude,
    });
    if (!order) return res.status(404).json({ error: "Enlace de seguimiento no válido o vencido." });
    res.json(publicOrderTrackingDto(order));
  }),
);

app.post(
  "/api/pedidos/:id/seguimiento-token/renovar",
  requireUser,
  asyncRoute(async (req, res) => {
    const id = parseId(req.params.id);
    const order = await prisma.order.findFirst({ where: { id, userId: req.session.userId } });
    if (!order) return res.status(404).json({ error: "Pedido no encontrado." });
    const tracking = createTrackingToken();
    await prisma.$transaction(async (tx) => {
      await tx.order.update({
        where: { id },
        data: { trackingTokenHash: tracking.tokenHash, trackingTokenExpiresAt: tracking.expiresAt },
      });
      await tx.orderEvent.create({
        data: { orderId: id, type: "TRACKING_TOKEN_RENEWED", actorUserId: req.session.userId, metadata: { expiresAt: tracking.expiresAt.toISOString() } },
      });
      await recordAudit(tx, req, { action: "ORDER_TRACKING_TOKEN_RENEWED", entityType: "Order", entityId: id });
    });
    res.json({
      seguimientoToken: tracking.token,
      seguimientoUrl: `/seguimiento#token=${encodeURIComponent(tracking.token)}`,
      seguimientoExpira: tracking.expiresAt.toISOString(),
    });
  }),
);

app.get(
  "/api/pedidos/:id/seguimiento",
  requireUser,
  asyncRoute(async (req, res) => {
    const id = parseId(req.params.id);
    const order = await prisma.order.findFirst({ where: { id, userId: req.session.userId }, include: orderInclude });
    if (!order) return res.status(404).json({ error: "Pedido no encontrado." });
    res.json(orderDto(order));
  }),
);

app.post(
  "/api/pedidos/:id/cancelar",
  requireUser,
  asyncRoute(async (req, res) => {
    const id = parseId(req.params.id);
    let [order, settings] = await Promise.all([
      prisma.order.findFirst({ where: { id, userId: req.session.userId }, include: orderInclude }),
      prisma.commerceSettings.findUnique({ where: { id: 1 } }),
    ]);
    if (!order) return res.status(404).json({ error: "Pedido no encontrado." });
    if (order.status !== "PENDING") return res.status(409).json({ error: "El pedido ya inició preparación y no puede cancelarse desde la tienda." });
    const cancellationWindow = settings?.cancellationWindowMin ?? 0;
    if (Date.now() - order.createdAt.getTime() > cancellationWindow * 60 * 1000) {
      return res.status(409).json({ error: "La ventana de cancelación automática terminó. Contacta a la sucursal." });
    }
    const expectedVersion = req.body.versionEsperada === undefined ? order.version : Number(req.body.versionEsperada);
    if (!Number.isInteger(expectedVersion) || expectedVersion !== order.version) return res.status(409).json({ error: "El pedido cambió en otra sesión. Recarga antes de cancelar." });
    order = await refundMercadoPagoBeforeCancellation(order, req.session.userId, "Cancelación solicitada por el cliente", `CUSTOMER-CANCEL-${id}`);
    const cancelled = await prisma.$transaction(async (tx) => {
      const updated = await tx.order.updateMany({ where: { id, version: expectedVersion, status: "PENDING" }, data: { status: "CANCELLED", version: { increment: 1 } } });
      if (!updated.count) throw Object.assign(new Error("El pedido cambió en otra sesión. Recarga antes de cancelar."), { status: 409 });
      await restoreOrderStock(tx, order);
      await settleOrderIngredients(tx, { orderId: id, actorUserId: req.session.userId, action: "RELEASE" });
      await reverseOrderPromotions(tx, id);
      await releaseOrderLoyalty(tx, id, req.session.userId);
      await cancelOrderDelivery(tx, id, req.session.userId, "Pedido cancelado por cliente");
      await cancelOrRefundPayment(tx, order, req.session.userId, "Cancelación solicitada por el cliente", `CUSTOMER-CANCEL-${id}`);
      await tx.orderEvent.create({ data: { orderId: id, type: "ORDER_CANCELLED_BY_CUSTOMER", fromStatus: order.status, toStatus: "CANCELLED", actorUserId: req.session.userId, metadata: { stockRestored: true } } });
      await recordAudit(tx, req, { action: "ORDER_CANCELLED_BY_CUSTOMER", entityType: "Order", entityId: id });
      return tx.order.findUnique({ where: { id }, include: orderInclude });
    });
    res.json(orderDto(cancelled));
  }),
);

app.post(
  "/api/admin/login",
  limitAdminAuth,
  asyncRoute(async (req, res) => {
    const { usuario, contrasena, codigoMfa } = req.body;
    const user = await prisma.user.findUnique({ where: { username: String(usuario || "") } });
    const allowed = user && user.active && hasCapability(user.role, CAPABILITIES.BACKOFFICE_ACCESS);
    if (!allowed || !user.passwordHash || !(await bcrypt.compare(String(contrasena || ""), user.passwordHash))) {
      return res.status(401).json({ error: "Credenciales incorrectas." });
    }
    if (user.mfaEnabledAt) {
      if (!codigoMfa) return res.status(202).json({ mfaRequerido: true, mensaje: "Ingresa el código de tu aplicación autenticadora o un código de recuperación." });
      let secret;
      try { secret = decryptTotpSecret(user.mfaSecretCipher, mfaMasterSecret); } catch { return res.status(500).json({ error: "La configuración MFA no puede descifrarse. Revisa SESSION_SECRET." }); }
      if (!verifyTotp(secret, codigoMfa)) {
        const recoveryAccepted = await prisma.$transaction(async (tx) => {
          await tx.$queryRaw`SELECT id FROM users WHERE id = ${user.id} FOR UPDATE`;
          const locked = await tx.user.findUnique({ where: { id: user.id }, select: { mfaRecoveryCodeHashes: true } });
          const remaining = consumeRecoveryCode(locked?.mfaRecoveryCodeHashes, codigoMfa, mfaMasterSecret);
          if (!remaining) return false;
          await tx.user.update({ where: { id: user.id }, data: { mfaRecoveryCodeHashes: remaining } });
          await recordAudit(tx, req, { action: "AUTH_MFA_RECOVERY_USED", entityType: "User", entityId: user.id, metadata: { remaining: remaining.length } });
          return true;
        });
        if (!recoveryAccepted) return res.status(401).json({ error: "El código MFA o de recuperación no es válido." });
      }
    } else if (mfaRequired) {
      await regenerateSession(req);
      req.session.userId = user.id;
      req.session.userRole = user.role;
      req.session.mfaSetupRequired = true;
      req.session.isAdmin = false;
      await saveSession(req);
      return res.status(202).json({ configuracionMfaRequerida: true, mensaje: "Configura MFA antes de abrir el panel." });
    }
    await regenerateSession(req);
    req.session.userId = user.id;
    req.session.userRole = user.role;
    req.session.isGuest = false;
    req.session.isAdmin = true;
    req.session.mfaVerified = Boolean(user.mfaEnabledAt);
    await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
    await saveSession(req);
    await recordAudit(prisma, req, {
      action: "AUTH_BACKOFFICE_LOGIN",
      entityType: "User",
      entityId: user.id,
    });
    res.json({ success: true, mensaje: "Autenticación exitosa." });
  }),
);

app.post("/api/admin/mfa/iniciar", requireMfaSetupSession, asyncRoute(async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.session.userId }, select: { id: true, username: true, role: true, active: true, mfaEnabledAt: true } });
  if (!user?.active || !hasCapability(user.role, CAPABILITIES.BACKOFFICE_ACCESS) || user.mfaEnabledAt) return res.status(409).json({ error: "La cuenta no admite una nueva configuración MFA." });
  const secret = generateTotpSecret();
  req.session.mfaPendingCipher = encryptTotpSecret(secret, mfaMasterSecret);
  await saveSession(req);
  res.json({ secreto: secret, uri: totpAuthUri({ secret, account: user.username || `admin-${user.id}` }), emisor: "Mokka Lab" });
}));

app.post("/api/admin/mfa/confirmar", requireMfaSetupSession, asyncRoute(async (req, res) => {
  if (!req.session.mfaPendingCipher) return res.status(409).json({ error: "Inicia nuevamente la configuración MFA." });
  let secret;
  try { secret = decryptTotpSecret(req.session.mfaPendingCipher, mfaMasterSecret); } catch { return res.status(409).json({ error: "La configuración MFA expiró o no es válida." }); }
  if (!verifyTotp(secret, req.body.codigo)) return res.status(400).json({ error: "El código no coincide. Verifica la hora del dispositivo." });
  const recoveryCodes = generateRecoveryCodes();
  const user = await prisma.$transaction(async (tx) => {
    const updated = await tx.user.update({ where: { id: req.session.userId }, data: { mfaSecretCipher: encryptTotpSecret(secret, mfaMasterSecret), mfaRecoveryCodeHashes: recoveryCodes.map((code) => hashRecoveryCode(code, mfaMasterSecret)), mfaEnabledAt: new Date() } });
    await recordAudit(tx, req, { action: "AUTH_MFA_ENABLED", entityType: "User", entityId: updated.id, metadata: { recoveryCodes: recoveryCodes.length } });
    return updated;
  });
  req.session.userRole = user.role;
  req.session.isAdmin = true;
  req.session.isGuest = false;
  req.session.mfaVerified = true;
  delete req.session.mfaSetupRequired;
  delete req.session.mfaPendingCipher;
  await saveSession(req);
  res.json({ success: true, mensaje: "MFA quedó habilitado.", codigosRecuperacion: recoveryCodes });
}));

app.get(
  "/api/admin/sesion",
  requireAdmin,
  noStore,
  asyncRoute(async (req, res) => {
    res.json({ success: true, rol: req.session.userRole, capacidades: capabilitiesForRole(req.session.userRole) });
  }),
);

app.post("/api/entrega/cobertura", requireRegisteredUser, asyncRoute(async (req, res) => {
  const addressId = parseId(req.body.direccionId, "direccionId");
  const [cart, address] = await Promise.all([
    ensureCart(req.session.userId),
    prisma.userAddress.findFirst({ where: { id: addressId, userId: req.session.userId } }),
  ]);
  if (!address) return res.status(404).json({ error: "DirecciÃ³n no encontrada." });
  const branch = await prisma.branch.findUnique({ where: { id: cart.branchId }, include: { channels: true } });
  const channel = branch?.channels.find((entry) => entry.enabled && entry.fulfillmentMode === "DELIVERY");
  if (!branch || !channel) return res.status(409).json({ error: "La sucursal no ofrece entrega a domicilio." });
  const coverage = evaluateDeliveryCoverage(branch, address, channel.deliveryRadiusKm);
  res.json({ ...coverage, mensaje: coverage.status === "COVERED" ? "DirecciÃ³n dentro de cobertura." : coverage.status === "OUT_OF_RANGE" ? "DirecciÃ³n fuera de cobertura." : "Faltan coordenadas reales; el pedido requerirÃ¡ revisiÃ³n de cobertura." });
}));

const deliveryAdminInclude = {
  courierProfile: { include: { user: { select: { id: true, name: true, username: true, phone: true } } } },
  order: { include: { items: true, payment: true } },
  events: { orderBy: [{ createdAt: "asc" }, { id: "asc" }] },
};

function deliveryAdminDto(assignment, includeRecipient = false) {
  const accessAllowed = includeRecipient && assignment.accessExpiresAt && assignment.accessExpiresAt > new Date() && !new Set(["DELIVERED", "CANCELLED"]).has(assignment.status);
  return {
    id: assignment.id,
    version: assignment.version,
    estado: assignment.status,
    pedido: { id: assignment.order.id, folio: assignment.order.folio, estado: orderStatusLabel(assignment.order.status), total: Number(assignment.order.total), productos: assignment.order.items.map((item) => ({ nombre: item.name, cantidad: item.quantity })) },
    repartidor: assignment.courierProfile ? { id: assignment.courierProfile.id, nombre: assignment.courierProfile.user.name, telefono: includeRecipient ? assignment.courierProfile.user.phone : undefined } : null,
    destinatario: deliveryRecipientSnapshot(assignment.order.fulfillmentDetails, accessAllowed),
    accesoExpira: assignment.accessExpiresAt?.toISOString() || null,
    motivoFallo: assignment.failureReason || null,
    notas: assignment.deliveryNotes || "",
    eventos: assignment.events.map((event) => ({ estado: event.status, fecha: event.createdAt.toISOString(), metadata: event.metadata })),
  };
}

app.get("/api/admin/entregas", requireDeliveryManage, asyncRoute(async (req, res) => {
  const branchId = req.query.sucursalId ? parseId(req.query.sucursalId, "sucursalId") : null;
  const [couriers, assignments] = await Promise.all([
    prisma.courierProfile.findMany({ where: { ...(branchId ? { branchId } : {}) }, include: { user: { select: { id: true, name: true, username: true, phone: true } }, branch: { select: { id: true, name: true } } }, orderBy: { user: { name: "asc" } } }),
    prisma.deliveryAssignment.findMany({ where: { ...(branchId ? { branchId } : {}) }, include: deliveryAdminInclude, orderBy: { createdAt: "desc" }, take: 200 }),
  ]);
  res.json({ repartidores: couriers.map((entry) => ({ id: entry.id, usuarioId: entry.userId, nombre: entry.user.name, usuario: entry.user.username, telefono: entry.user.phone, sucursal: entry.branch, activa: entry.active, disponibilidad: entry.availability, vehiculo: entry.vehicleType, placa: entry.vehiclePlate })), entregas: assignments.map((entry) => deliveryAdminDto(entry)) });
}));

app.post("/api/admin/repartidores", requireDeliveryManage, asyncRoute(async (req, res) => {
  const branchId = parseId(req.body.sucursalId, "sucursalId"), name = String(req.body.nombre || "").trim(), username = String(req.body.usuario || "").trim().toLowerCase(), password = String(req.body.contrasena || ""), phone = String(req.body.telefono || "").trim();
  if (name.length < 3 || !/^[a-z0-9._-]{3,100}$/.test(username) || !validatePassword(password) || phone.length < 7) return res.status(400).json({ error: "Nombre, usuario, telÃ©fono o contraseÃ±a de repartidor no vÃ¡lidos." });
  if (!await prisma.branch.findFirst({ where: { id: branchId, active: true } })) return res.status(404).json({ error: "Sucursal no encontrada." });
  const profile = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({ data: { name, username, phone, passwordHash: await bcrypt.hash(password, 12), provider: "LOCAL", role: "DELIVERY", active: true } });
    const created = await tx.courierProfile.create({ data: { userId: user.id, branchId, vehicleType: String(req.body.vehiculo || "").trim().slice(0, 80) || null, vehiclePlate: String(req.body.placa || "").trim().slice(0, 30) || null } });
    await recordAudit(tx, req, { action: "COURIER_CREATED", entityType: "CourierProfile", entityId: created.id, metadata: { branchId, userId: user.id } });
    return created;
  });
  res.status(201).json({ id: profile.id, success: true });
}));

app.post("/api/admin/pedidos/:id/asignar-repartidor", requireDeliveryManage, asyncRoute(async (req, res) => {
  const orderId = parseId(req.params.id), courierProfileId = parseId(req.body.repartidorId, "repartidorId");
  const [order, courier] = await Promise.all([
    prisma.order.findUnique({ where: { id: orderId }, include: { deliveryAssignment: true } }),
    prisma.courierProfile.findUnique({ where: { id: courierProfileId }, include: { user: true } }),
  ]);
  if (!order || order.fulfillmentMode !== "DELIVERY" || order.status === "CANCELLED") return res.status(409).json({ error: "El pedido no admite asignaciÃ³n de entrega." });
  if (!courier?.active || !courier.user.active || courier.branchId !== order.branchId || courier.availability === "OFFLINE") return res.status(409).json({ error: "El repartidor no estÃ¡ disponible para esta sucursal." });
  const assignment = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM courier_profiles WHERE id = ${courierProfileId} FOR UPDATE`;
    const lockedCourier = await tx.courierProfile.findUnique({ where: { id: courierProfileId } });
    if (lockedCourier.availability === "ON_DELIVERY" && order.deliveryAssignment?.courierProfileId !== courierProfileId) throw Object.assign(new Error("El repartidor ya tiene una entrega activa."), { status: 409 });
    if (order.deliveryAssignment?.courierProfileId && order.deliveryAssignment.courierProfileId !== courierProfileId) await tx.courierProfile.update({ where: { id: order.deliveryAssignment.courierProfileId }, data: { availability: "AVAILABLE" } });
    const accessExpiresAt = new Date(Math.max(Date.now() + 12 * 60 * 60_000, order.promisedAt?.getTime() || 0));
    const updated = await tx.deliveryAssignment.upsert({
      where: { orderId },
      update: { courierProfileId, status: "ASSIGNED", assignedById: req.session.userId, assignedAt: new Date(), accessExpiresAt, failureReason: null, version: { increment: 1 } },
      create: { orderId, branchId: order.branchId, courierProfileId, status: "ASSIGNED", assignedById: req.session.userId, assignedAt: new Date(), accessExpiresAt },
    });
    await tx.courierProfile.update({ where: { id: courierProfileId }, data: { availability: "ON_DELIVERY" } });
    await tx.deliveryEvent.create({ data: { deliveryAssignmentId: updated.id, status: "ASSIGNED", actorUserId: req.session.userId, metadata: { courierProfileId } } });
    await recordAudit(tx, req, { action: "DELIVERY_ASSIGNED", entityType: "DeliveryAssignment", entityId: updated.id, metadata: { orderId, courierProfileId } });
    return tx.deliveryAssignment.findUnique({ where: { id: updated.id }, include: deliveryAdminInclude });
  });
  res.json(deliveryAdminDto(assignment));
}));

app.get("/api/repartidor/entregas", requireDeliveryExecute, noStore, asyncRoute(async (req, res) => {
  const profile = await prisma.courierProfile.findUnique({ where: { userId: req.session.userId } });
  if (!profile?.active) return res.status(403).json({ error: "Perfil de repartidor no disponible." });
  const assignments = await prisma.deliveryAssignment.findMany({ where: { courierProfileId: profile.id, status: { notIn: ["CANCELLED"] } }, include: deliveryAdminInclude, orderBy: { createdAt: "desc" }, take: 50 });
  res.json(assignments.map((entry) => deliveryAdminDto(entry, true)));
}));

app.put("/api/admin/entregas/:id/estado", requireDeliveryExecute, asyncRoute(async (req, res) => {
  const id = parseId(req.params.id), requested = String(req.body.estado || "").toUpperCase(), expectedVersion = Number(req.body.versionEsperada);
  const assignment = await prisma.deliveryAssignment.findUnique({ where: { id }, include: deliveryAdminInclude });
  if (!assignment) return res.status(404).json({ error: "Entrega no encontrada." });
  const isManager = hasCapability(req.session.userRole, CAPABILITIES.DELIVERY_MANAGE);
  if (!isManager && assignment.courierProfile?.userId !== req.session.userId) return res.status(403).json({ error: "La entrega no estÃ¡ asignada a este repartidor." });
  if (!Number.isInteger(expectedVersion) || expectedVersion !== assignment.version) return res.status(409).json({ error: "La entrega cambiÃ³. Recarga antes de actualizar." });
  if (!canTransitionDelivery(assignment.status, requested)) return res.status(409).json({ error: `No se puede cambiar la entrega de ${assignment.status} a ${requested}.` });
  const reason = String(req.body.motivo || "").trim();
  if (requested === "FAILED" && reason.length < 5) return res.status(400).json({ error: "Explica el fallo de entrega." });
  if (requested === "DELIVERED" && (assignment.order.status !== "READY" || assignment.order.payment?.status !== "PAID")) return res.status(409).json({ error: "El pedido debe estar listo y pagado antes de confirmar la entrega." });
  const updated = await prisma.$transaction(async (tx) => {
    const timestampFields = requested === "PICKED_UP" ? { pickedUpAt: new Date() } : requested === "IN_TRANSIT" ? { inTransitAt: new Date() } : requested === "DELIVERED" ? { deliveredAt: new Date(), accessExpiresAt: new Date() } : requested === "FAILED" ? { failedAt: new Date(), accessExpiresAt: new Date(), failureReason: reason } : {};
    const changed = await tx.deliveryAssignment.updateMany({ where: { id, version: expectedVersion, status: assignment.status }, data: { status: requested, ...timestampFields, deliveryNotes: String(req.body.notas || assignment.deliveryNotes || "").trim().slice(0, 500) || null, version: { increment: 1 } } });
    if (!changed.count) throw Object.assign(new Error("La entrega cambiÃ³. Recarga antes de actualizar."), { status: 409 });
    await tx.deliveryEvent.create({ data: { deliveryAssignmentId: id, status: requested, actorUserId: req.session.userId, metadata: { reason: reason || null } } });
    await enqueueNotification(tx, { userId: assignment.order.userId, eventType: "DELIVERY_STATUS", idempotencyKey: `DELIVERY-${id}-${requested}-${expectedVersion + 1}`, payload: { orderId: assignment.order.id, folio: assignment.order.folio, estado: requested } });
    if (new Set(["DELIVERED", "FAILED", "CANCELLED"]).has(requested) && assignment.courierProfileId) await tx.courierProfile.update({ where: { id: assignment.courierProfileId }, data: { availability: "AVAILABLE" } });
    if (requested === "DELIVERED") {
      await tx.order.update({ where: { id: assignment.orderId }, data: { status: "DELIVERED", version: { increment: 1 } } });
      await tx.orderEvent.create({ data: { orderId: assignment.orderId, type: "DELIVERY_COMPLETED", fromStatus: "READY", toStatus: "DELIVERED", actorUserId: req.session.userId } });
      await settleOrderIngredients(tx, { orderId: assignment.orderId, actorUserId: req.session.userId, action: "CONSUME" });
      const settings = await tx.commerceSettings.findUnique({ where: { id: 1 } });
      await settleDeliveredOrderLoyalty(tx, assignment.order, req.session.userId, settings);
    }
    await recordAudit(tx, req, { action: "DELIVERY_STATUS_UPDATED", entityType: "DeliveryAssignment", entityId: id, metadata: { from: assignment.status, to: requested } });
    return tx.deliveryAssignment.findUnique({ where: { id }, include: deliveryAdminInclude });
  });
  res.json(deliveryAdminDto(updated, !hasCapability(req.session.userRole, CAPABILITIES.DELIVERY_MANAGE)));
}));

app.get(
  "/api/admin/auditoria",
  requireAuditRead,
  asyncRoute(async (req, res) => {
    const page = Math.max(Number.parseInt(req.query.pagina, 10) || 1, 1);
    const pageSize = Math.min(Math.max(Number.parseInt(req.query.limite, 10) || 50, 1), 100);
    const where = {};
    if (req.query.accion) where.action = String(req.query.accion).slice(0, 100);
    if (req.query.entidad) where.entityType = String(req.query.entidad).slice(0, 100);
    if (req.query.entidadId) where.entityId = String(req.query.entidadId).slice(0, 191);
    if (req.query.actorId) where.actorUserId = parseId(req.query.actorId, "actorId");
    if (req.query.desde || req.query.hasta) {
      where.createdAt = {};
      if (req.query.desde) {
        const from = new Date(String(req.query.desde));
        if (Number.isNaN(from.getTime())) return res.status(400).json({ error: "La fecha desde no es válida." });
        where.createdAt.gte = from;
      }
      if (req.query.hasta) {
        const to = new Date(String(req.query.hasta));
        if (Number.isNaN(to.getTime())) return res.status(400).json({ error: "La fecha hasta no es válida." });
        where.createdAt.lte = to;
      }
    }
    const [events, total] = await prisma.$transaction([
      prisma.auditEvent.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          actorUserId: true,
          actorRole: true,
          action: true,
          entityType: true,
          entityId: true,
          result: true,
          reason: true,
          correlationId: true,
          metadata: true,
          createdAt: true,
        },
      }),
      prisma.auditEvent.count({ where }),
    ]);
    res.json({
      pagina: page,
      limite: pageSize,
      total,
      eventos: events.map((event) => ({ ...event, fecha: event.createdAt.toISOString(), createdAt: undefined })),
    });
  }),
);

function reportDateRange(query = {}) {
  const now = new Date();
  const to = query.hasta ? new Date(`${String(query.hasta).slice(0, 10)}T23:59:59.999Z`) : now;
  const from = query.desde ? new Date(`${String(query.desde).slice(0, 10)}T00:00:00.000Z`) : new Date(to.getTime() - 29 * 86_400_000);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from > to || to.getTime() - from.getTime() > 366 * 86_400_000) throw Object.assign(new Error("El periodo del reporte debe ser válido y no exceder 366 días."), { status: 400 });
  return { from, to };
}

async function loadAdminReport(query = {}) {
  const { from, to } = reportDateRange(query);
  const branchId = query.sucursalId ? parseId(query.sucursalId, "sucursalId") : null;
  const channel = query.canal ? normalizeChannel(query.canal) : null;
  const fulfillmentMode = query.modalidad ? normalizeFulfillmentMode(query.modalidad) : null;
  const where = { createdAt: { gte: from, lte: to }, ...(branchId ? { branchId } : {}), ...(channel ? { channel } : {}), ...(fulfillmentMode ? { fulfillmentMode } : {}) };
  const [orders, cashMovements, supportTickets, lots, purchaseOrders] = await Promise.all([
    prisma.order.findMany({ where, include: { payment: { include: { refunds: true } }, events: { orderBy: { createdAt: "asc" } } }, orderBy: { createdAt: "asc" } }),
    prisma.cashMovement.findMany({ where: { createdAt: { gte: from, lte: to }, type: { in: ["CASH_SALE", "CASH_REFUND"] }, ...(branchId ? { cashShift: { branchId } } : {}) } }),
    prisma.supportTicket.findMany({ where: { createdAt: { gte: from, lte: to }, ...(branchId ? { branchId } : {}) }, select: { status: true, slaDueAt: true, resolvedAt: true, closedAt: true } }),
    prisma.inventoryLot.findMany({ where: branchId ? { branchId } : {}, select: { quantityOnHand: true, reservedQuantity: true, status: true, expiresAt: true } }),
    prisma.purchaseOrder.findMany({ where: { createdAt: { gte: from, lte: to }, ...(branchId ? { branchId } : {}) }, include: { lines: true, receipts: { include: { lines: true } } } }),
  ]);
  const sales = buildSalesReport(orders);
  const cashOrders = orders.filter((order) => order.payment?.method === "CASH" && ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(order.payment.status));
  const cashPayments = cashOrders.reduce((sum, order) => sum + Number(order.payment.amount), 0);
  const cashRefunds = cashOrders.flatMap((order) => order.payment.refunds).filter((refund) => refund.status === "SUCCEEDED").reduce((sum, refund) => sum + Number(refund.amount), 0);
  const ledgerSales = cashMovements.filter((movement) => movement.type === "CASH_SALE").reduce((sum, movement) => sum + Number(movement.amount), 0);
  const ledgerRefunds = Math.abs(cashMovements.filter((movement) => movement.type === "CASH_REFUND").reduce((sum, movement) => sum + Number(movement.amount), 0));
  const now = new Date();
  const breachedSupport = supportTickets.filter((ticket) => !["RESOLVED", "CLOSED"].includes(ticket.status) && ticket.slaDueAt < now).length;
  const inventoryExceptions = lots.filter((lot) => Number(lot.quantityOnHand) < Number(lot.reservedQuantity) || Number(lot.quantityOnHand) < 0).length;
  let expectedPurchaseCost = 0, receivedPurchaseCost = 0;
  for (const order of purchaseOrders) {
    const expectedByLine = new Map(order.lines.map((line) => [line.id, Number(line.unitCost)]));
    for (const receipt of order.receipts) for (const line of receipt.lines) { expectedPurchaseCost += Number(line.quantity) * Number(expectedByLine.get(line.purchaseOrderLineId) || 0); receivedPurchaseCost += Number(line.quantity) * Number(line.unitCost); }
  }
  return { periodo: { desde: from.toISOString(), hasta: to.toISOString() }, filtros: { sucursalId: branchId, canal: channel, modalidad: fulfillmentMode }, ventas: sales, conciliacionCaja: reconcileCash({ cashPayments, cashRefunds, ledgerSales, ledgerRefunds }), operacion: { ticketsSlaVencido: breachedSupport, excepcionesInventario: inventoryExceptions, ordenesCompraAbiertas: purchaseOrders.filter((order) => ["DRAFT", "SENT", "PARTIALLY_RECEIVED"].includes(order.status)).length, costoCompraEsperado: roundMoney(expectedPurchaseCost), costoCompraRecibido: roundMoney(receivedPurchaseCost), variacionCostoCompra: roundMoney(receivedPurchaseCost - expectedPurchaseCost) } };
}

app.get("/api/admin/reportes/resumen", requireReportsRead, asyncRoute(async (req, res) => res.json(await loadAdminReport(req.query))));

app.get("/api/admin/reportes/exportar.csv", requireReportsExport, asyncRoute(async (req, res) => {
  const report = await loadAdminReport(req.query);
  const rows = [["seccion", "metrica", "valor"], ...Object.entries(report.ventas).filter(([, value]) => typeof value !== "object").map(([metric, value]) => ["ventas", metric, value]), ...Object.entries(report.conciliacionCaja).map(([metric, value]) => ["conciliacion_caja", metric, value]), ...Object.entries(report.operacion).map(([metric, value]) => ["operacion", metric, value])];
  const csv = rows.map((row) => row.map((value) => `"${String(value).replaceAll('"', '""')}"`).join(",")).join("\r\n");
  await prisma.$transaction((tx) => recordAudit(tx, req, { action: "REPORT_EXPORTED", entityType: "AnalyticsReport", metadata: { ...report.filtros, ...report.periodo, format: "csv" } }));
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="mokka-reporte-${new Date().toISOString().slice(0, 10)}.csv"`);
  res.send(`\uFEFF${csv}`);
}));

app.post("/api/admin/logout", (req, res, next) => {
  req.session.destroy((error) => {
    if (error) return next(error);
    res.clearCookie("mokka.sid");
    return res.json({ success: true, mensaje: "Sesión finalizada." });
  });
});

const STAFF_ROLES = new Set(["ADMIN", "MANAGER", "CASHIER", "KITCHEN", "INVENTORY", "PURCHASING"]);

function staffDto(user) {
  return {
    id: user.id,
    nombre: user.name,
    usuario: user.username,
    telefono: user.phone,
    rol: user.role,
    activo: user.active,
    mfaHabilitado: Boolean(user.mfaEnabledAt),
    ultimoAcceso: user.lastLoginAt?.toISOString() || null,
    creadoEn: user.createdAt.toISOString(),
  };
}

app.get("/api/admin/personal", requireUsersManage, asyncRoute(async (_req, res) => {
  const users = await prisma.user.findMany({ where: { role: { in: [...STAFF_ROLES] } }, orderBy: [{ active: "desc" }, { name: "asc" }] });
  res.json(users.map(staffDto));
}));

app.post("/api/admin/personal", requireUsersManage, asyncRoute(async (req, res) => {
  const name = String(req.body.nombre || "").trim(), username = String(req.body.usuario || "").trim().toLowerCase(), password = String(req.body.contrasena || ""), role = String(req.body.rol || "").toUpperCase(), phone = String(req.body.telefono || "").trim();
  if (name.length < 2 || name.length > 150 || !/^[a-z0-9._-]{3,100}$/.test(username) || !validatePassword(password) || !STAFF_ROLES.has(role)) return res.status(400).json({ error: "Nombre, usuario, contraseña o rol de personal no válido." });
  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({ data: { name, username, passwordHash: await bcrypt.hash(password, 12), phone: phone || null, provider: "LOCAL", role, active: true } });
    await recordAudit(tx, req, { action: "STAFF_CREATED", entityType: "User", entityId: created.id, metadata: { role } });
    return created;
  });
  res.status(201).json(staffDto(user));
}));

app.put("/api/admin/personal/:id", requireUsersManage, asyncRoute(async (req, res) => {
  const id = parseId(req.params.id), current = await prisma.user.findFirst({ where: { id, role: { in: [...STAFF_ROLES] } } });
  if (!current) return res.status(404).json({ error: "Empleado no encontrado." });
  const data = {};
  if (req.body.nombre !== undefined) { const name = String(req.body.nombre).trim(); if (name.length < 2 || name.length > 150) return res.status(400).json({ error: "El nombre no es válido." }); data.name = name; }
  if (req.body.usuario !== undefined) { const username = String(req.body.usuario).trim().toLowerCase(); if (!/^[a-z0-9._-]{3,100}$/.test(username)) return res.status(400).json({ error: "El usuario no es válido." }); data.username = username; }
  if (req.body.telefono !== undefined) data.phone = String(req.body.telefono || "").trim().slice(0, 30) || null;
  if (req.body.rol !== undefined) { const role = String(req.body.rol).toUpperCase(); if (!STAFF_ROLES.has(role)) return res.status(400).json({ error: "El rol no es válido." }); data.role = role; }
  if (req.body.activo !== undefined) data.active = Boolean(req.body.activo);
  if (req.body.contrasena) { if (!validatePassword(req.body.contrasena)) return res.status(400).json({ error: "La contraseña debe tener entre 8 y 72 caracteres." }); data.passwordHash = await bcrypt.hash(String(req.body.contrasena), 12); }
  if (id === req.session.userId && ((data.active === false) || (data.role && data.role !== current.role))) return res.status(409).json({ error: "No puedes desactivar ni cambiar el rol de tu propia sesión." });
  if (current.role === "ADMIN" && ((data.active === false) || (data.role && data.role !== "ADMIN"))) {
    const otherAdmins = await prisma.user.count({ where: { id: { not: id }, role: "ADMIN", active: true } });
    if (!otherAdmins) return res.status(409).json({ error: "Debe permanecer al menos un administrador activo." });
  }
  const updated = await prisma.$transaction(async (tx) => {
    const saved = await tx.user.update({ where: { id }, data });
    await recordAudit(tx, req, { action: "STAFF_UPDATED", entityType: "User", entityId: id, metadata: { fields: Object.keys(data), role: saved.role, active: saved.active } });
    return saved;
  });
  res.json(staffDto(updated));
}));

app.post("/api/admin/personal/:id/mfa/restablecer", requireUsersManage, asyncRoute(async (req, res) => {
  const id = parseId(req.params.id);
  if (id === req.session.userId) return res.status(409).json({ error: "Otro administrador debe restablecer el MFA de esta cuenta." });
  const current = await prisma.user.findFirst({ where: { id, role: { in: [...STAFF_ROLES] } } });
  if (!current) return res.status(404).json({ error: "Empleado no encontrado." });
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id }, data: { mfaSecretCipher: null, mfaRecoveryCodeHashes: null, mfaEnabledAt: null } });
    await recordAudit(tx, req, { action: "STAFF_MFA_RESET", entityType: "User", entityId: id });
  });
  res.json({ success: true, mensaje: "MFA restablecido; la cuenta deberá enrolarse nuevamente cuando sea obligatorio." });
}));

app.get(
  "/api/admin/sucursales",
  requireBranchesManage,
  asyncRoute(async (_req, res) => {
    const branches = await prisma.branch.findMany({
      include: { regularHours: { orderBy: { id: "asc" } }, specialHours: { orderBy: { date: "asc" } }, channels: true },
      orderBy: [{ isDefault: "desc" }, { name: "asc" }],
    });
    res.json(branches.map((branch) => ({ ...branchDto(branch), activa: branch.active, capacidadIntervalo: branch.capacityPerInterval })));
  }),
);

app.post(
  "/api/admin/sucursales",
  requireBranchesManage,
  asyncRoute(async (req, res) => {
    const name = String(req.body.nombre || "").trim();
    if (!name || !req.body.direccion || !req.body.ciudad || !req.body.estado || !req.body.codigoPostal) {
      return res.status(400).json({ error: "Nombre, dirección, ciudad, estado y código postal son obligatorios." });
    }
    const relations = branchRelationsInput(req.body);
    const branch = await prisma.$transaction(async (tx) => {
      if (req.body.predeterminada) await tx.branch.updateMany({ data: { isDefault: false } });
      const created = await tx.branch.create({
        data: {
          code: slugifyCategory(req.body.codigo || name),
          name,
          timezone: String(req.body.zonaHoraria || "America/Mexico_City"),
          addressLine1: String(req.body.direccion),
          addressLine2: req.body.direccion2 ? String(req.body.direccion2) : null,
          city: String(req.body.ciudad),
          state: String(req.body.estado),
          postalCode: String(req.body.codigoPostal),
          countryCode: String(req.body.pais || "MX").toUpperCase(),
          phone: req.body.telefono ? String(req.body.telefono) : null,
          isDefault: Boolean(req.body.predeterminada),
          capacityPerInterval: Math.max(1, Number.parseInt(req.body.capacidadIntervalo || 30, 10)),
          regularHours: relations.regularHours ? { create: relations.regularHours } : undefined,
          channels: relations.channels ? { create: relations.channels } : undefined,
        },
      });
      const [categories, products] = await Promise.all([
        tx.category.findMany({ where: { active: true }, select: { id: true, sortOrder: true } }),
        tx.product.findMany({ where: { active: true }, select: { id: true } }),
      ]);
      if (categories.length) {
        await tx.categoryBranchRule.createMany({
          data: categories.map((category) => ({ branchId: created.id, categoryId: category.id, active: true, sortOrder: category.sortOrder })),
        });
      }
      const enabledChannels = [...new Set((relations.channels || []).filter((entry) => entry.enabled).map((entry) => entry.channel))];
      if (products.length && enabledChannels.length) {
        await tx.branchProductOffer.createMany({
          data: products.flatMap((product) => enabledChannels.map((channel) => ({ branchId: created.id, productId: product.id, channel, active: true, stock: 0 }))),
        });
      }
      await recordAudit(tx, req, { action: "BRANCH_CREATED", entityType: "Branch", entityId: created.id, metadata: { code: created.code } });
      return created;
    });
    res.status(201).json({ id: branch.id, codigo: branch.code, nombre: branch.name });
  }),
);

app.put(
  "/api/admin/sucursales/:id",
  requireBranchesManage,
  asyncRoute(async (req, res) => {
    const id = parseId(req.params.id);
    const current = await prisma.branch.findUnique({ where: { id } });
    if (!current) return res.status(404).json({ error: "Sucursal no encontrada." });
    const relations = branchRelationsInput(req.body);
    const data = {};
    const scalarMap = {
      nombre: "name", codigo: "code", zonaHoraria: "timezone", direccion: "addressLine1", direccion2: "addressLine2",
      ciudad: "city", estado: "state", codigoPostal: "postalCode", pais: "countryCode", telefono: "phone",
    };
    for (const [source, target] of Object.entries(scalarMap)) {
      if (req.body[source] !== undefined) data[target] = req.body[source] === "" ? null : String(req.body[source]);
    }
    if (data.code) data.code = slugifyCategory(data.code);
    if (data.countryCode) data.countryCode = data.countryCode.toUpperCase();
    if (req.body.activa !== undefined) data.active = Boolean(req.body.activa);
    if (req.body.predeterminada !== undefined) data.isDefault = Boolean(req.body.predeterminada);
    if (req.body.capacidadIntervalo !== undefined) data.capacityPerInterval = Math.max(1, Number.parseInt(req.body.capacidadIntervalo, 10));
    if (req.body.pausaHasta !== undefined) {
      const pause = req.body.pausaHasta ? new Date(req.body.pausaHasta) : null;
      if (pause && Number.isNaN(pause.getTime())) return res.status(400).json({ error: "La fecha de pausa no es válida." });
      data.pausedUntil = pause;
      data.pauseReason = pause ? String(req.body.motivoPausa || "Pausa operativa") : null;
    }
    await prisma.$transaction(async (tx) => {
      if (data.isDefault) await tx.branch.updateMany({ where: { id: { not: id } }, data: { isDefault: false } });
      await tx.branch.update({ where: { id }, data });
      if (relations.regularHours) {
        await tx.branchRegularHours.deleteMany({ where: { branchId: id } });
        await tx.branchRegularHours.createMany({ data: relations.regularHours.map((entry) => ({ ...entry, branchId: id })) });
      }
      if (relations.channels) {
        await tx.branchChannel.deleteMany({ where: { branchId: id } });
        await tx.branchChannel.createMany({ data: relations.channels.map((entry) => ({ ...entry, branchId: id })) });
      }
      await recordAudit(tx, req, { action: "BRANCH_UPDATED", entityType: "Branch", entityId: id, metadata: { fields: Object.keys(req.body) } });
    });
    res.json({ success: true });
  }),
);

app.delete(
  "/api/admin/sucursales/:id",
  requireBranchesManage,
  asyncRoute(async (req, res) => {
    const id = parseId(req.params.id);
    const activeCount = await prisma.branch.count({ where: { active: true, id: { not: id } } });
    if (!activeCount) return res.status(409).json({ error: "Debe permanecer al menos una sucursal activa." });
    await prisma.$transaction(async (tx) => {
      await tx.branch.update({ where: { id }, data: { active: false, isDefault: false } });
      await recordAudit(tx, req, { action: "BRANCH_ARCHIVED", entityType: "Branch", entityId: id });
    });
    res.json({ success: true });
  }),
);

app.get(
  "/api/admin/categorias",
  requireProductsManage,
  asyncRoute(async (_req, res) => {
    const categories = await prisma.category.findMany({ include: { _count: { select: { products: true } } }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }] });
    res.json(categories.map((category) => ({ id: category.id, slug: category.slug, nombre: category.name, descripcion: category.description, orden: category.sortOrder, activa: category.active, productos: category._count.products })));
  }),
);

app.get(
  "/api/admin/existencias-productos",
  requireProductsManage,
  asyncRoute(async (req, res) => {
    const branchId = parseId(req.query.sucursalId, "sucursalId");
    const channel = normalizeChannel(req.query.canal || "WEB");
    const branch = await prisma.branch.findFirst({ where: { id: branchId, active: true }, select: { id: true, code: true, name: true } });
    if (!branch) return res.status(404).json({ error: "Sucursal no encontrada o inactiva." });
    const context = { branchId, channel };
    const products = await prisma.product.findMany({
      where: { active: true },
      include: productInclude(req.session.userId, context),
      orderBy: { id: "asc" },
    });
    res.json({
      contexto: { sucursal: branch, canal: channel },
      productos: products.map((product) => ({
        ...productDto(product),
        stockProyectadoGlobal: product.stock,
        ofertaConfigurada: Boolean(product.branchOffers?.[0]),
      })),
    });
  }),
);

app.put(
  "/api/admin/existencias-productos/:id",
  requireProductsManage,
  asyncRoute(async (req, res) => {
    const productId = parseId(req.params.id);
    const branchId = parseId(req.body.sucursalId, "sucursalId");
    const channel = normalizeChannel(req.body.canal || "WEB");
    const stock = Number(req.body.stock);
    if (!Number.isInteger(stock) || stock < 0) return res.status(400).json({ error: "El stock debe ser un entero mayor o igual a cero." });
    const [product, branch] = await Promise.all([
      prisma.product.findFirst({ where: { id: productId, active: true }, select: { id: true, name: true } }),
      prisma.branch.findFirst({ where: { id: branchId, active: true }, select: { id: true, name: true } }),
    ]);
    if (!product) return res.status(404).json({ error: "Producto no encontrado o inactivo." });
    if (!branch) return res.status(404).json({ error: "Sucursal no encontrada o inactiva." });
    await prisma.$transaction(async (tx) => {
      await tx.branchProductOffer.upsert({
        where: { branchId_productId_channel: { branchId, productId, channel } },
        update: { stock, active: req.body.activa === undefined ? true : Boolean(req.body.activa) },
        create: { branchId, productId, channel, stock, active: req.body.activa === undefined ? true : Boolean(req.body.activa) },
      });
      await syncLegacyProductStockProjection(tx, [productId]);
      await recordAudit(tx, req, {
        action: "BRANCH_PRODUCT_STOCK_UPDATED",
        entityType: "BranchProductOffer",
        entityId: `${branchId}:${productId}:${channel}`,
        metadata: { branchId, productId, channel, stock },
      });
    });
    res.json({ success: true, mensaje: `Stock de ${product.name} actualizado para ${branch.name} (${channel}).` });
  }),
);

app.get(
  "/api/admin/configurador",
  requireProductsManage,
  asyncRoute(async (_req, res) => res.json(await adminConfiguratorDto())),
);

app.put(
  "/api/admin/configurador/productos/:id",
  requireProductsManage,
  asyncRoute(async (req, res) => {
    const productId = parseId(req.params.id);
    const input = productConfigurationInput(req.body);
    const [product, existingVariants, groupsCount] = await Promise.all([
      prisma.product.findFirst({ where: { id: productId, active: true }, select: { id: true } }),
      prisma.productVariant.findMany({ where: { productId }, select: { id: true } }),
      prisma.modifierGroup.count({ where: { id: { in: input.groupIds }, active: true } }),
    ]);
    if (!product) return res.status(404).json({ error: "Producto no encontrado." });
    if (groupsCount !== input.groupIds.length) return res.status(400).json({ error: "Uno de los grupos seleccionados ya no está disponible." });
    const existingIds = new Set(existingVariants.map((entry) => entry.id));
    if (input.variants.some((entry) => entry.id && !existingIds.has(entry.id))) {
      return res.status(400).json({ error: "Una variante no pertenece al producto seleccionado." });
    }

    await prisma.$transaction(async (tx) => {
      const retainedIds = [];
      for (const variant of input.variants) {
        const data = {
          name: variant.name,
          priceDelta: variant.priceDelta,
          isDefault: variant.isDefault,
          active: variant.active,
          sortOrder: variant.sortOrder,
        };
        if (variant.id) {
          await tx.productVariant.update({ where: { id: variant.id }, data });
          retainedIds.push(variant.id);
        } else {
          const created = await tx.productVariant.create({ data: { ...data, productId } });
          retainedIds.push(created.id);
        }
      }
      await tx.productVariant.updateMany({
        where: { productId, ...(retainedIds.length ? { id: { notIn: retainedIds } } : {}) },
        data: { active: false, isDefault: false },
      });
      await tx.productModifierGroup.deleteMany({ where: { productId } });
      if (input.groupIds.length) {
        await tx.productModifierGroup.createMany({
          data: input.groupIds.map((groupId, sortOrder) => ({ productId, groupId, sortOrder })),
        });
      }
      await recordAudit(tx, req, {
        action: "PRODUCT_CONFIGURATION_UPDATED",
        entityType: "Product",
        entityId: productId,
        metadata: { variants: input.variants.length, modifierGroups: input.groupIds.length },
      });
    });
    res.json(await adminConfiguratorDto());
  }),
);

app.post(
  "/api/admin/configurador/grupos",
  requireProductsManage,
  asyncRoute(async (req, res) => {
    const input = modifierGroupInput(req.body);
    const group = await prisma.$transaction(async (tx) => {
      const created = await tx.modifierGroup.create({
        data: { ...input.group, options: { create: input.options.map(({ id: _id, ...option }) => option) } },
      });
      await recordAudit(tx, req, { action: "MODIFIER_GROUP_CREATED", entityType: "ModifierGroup", entityId: created.id });
      return created;
    });
    res.status(201).json({ id: group.id, ...(await adminConfiguratorDto()) });
  }),
);

app.put(
  "/api/admin/configurador/grupos/:id",
  requireProductsManage,
  asyncRoute(async (req, res) => {
    const groupId = parseId(req.params.id);
    const input = modifierGroupInput(req.body);
    const currentOptions = await prisma.modifierOption.findMany({ where: { groupId }, select: { id: true } });
    if (!currentOptions.length && !(await prisma.modifierGroup.findUnique({ where: { id: groupId } }))) return res.status(404).json({ error: "Grupo no encontrado." });
    const validIds = new Set(currentOptions.map((entry) => entry.id));
    if (input.options.some((entry) => entry.id && !validIds.has(entry.id))) return res.status(400).json({ error: "Una opción no pertenece al grupo." });
    await prisma.$transaction(async (tx) => {
      await tx.modifierGroup.update({ where: { id: groupId }, data: input.group });
      const retainedIds = [];
      for (const option of input.options) {
        const data = { name: option.name, priceDelta: option.priceDelta, isDefault: option.isDefault, active: option.active, sortOrder: option.sortOrder };
        if (option.id) {
          await tx.modifierOption.update({ where: { id: option.id }, data });
          retainedIds.push(option.id);
        } else {
          const created = await tx.modifierOption.create({ data: { ...data, groupId } });
          retainedIds.push(created.id);
        }
      }
      await tx.modifierOption.updateMany({
        where: { groupId, ...(retainedIds.length ? { id: { notIn: retainedIds } } : {}) },
        data: { active: false, isDefault: false },
      });
      await recordAudit(tx, req, { action: "MODIFIER_GROUP_UPDATED", entityType: "ModifierGroup", entityId: groupId, metadata: { options: input.options.length } });
    });
    res.json(await adminConfiguratorDto());
  }),
);

app.delete(
  "/api/admin/configurador/grupos/:id",
  requireProductsManage,
  asyncRoute(async (req, res) => {
    const groupId = parseId(req.params.id);
    await prisma.$transaction(async (tx) => {
      await tx.productModifierGroup.deleteMany({ where: { groupId } });
      await tx.modifierOption.updateMany({ where: { groupId }, data: { active: false, isDefault: false } });
      await tx.modifierGroup.update({ where: { id: groupId }, data: { active: false } });
      await recordAudit(tx, req, { action: "MODIFIER_GROUP_ARCHIVED", entityType: "ModifierGroup", entityId: groupId });
    });
    res.json(await adminConfiguratorDto());
  }),
);

app.get(
  "/api/admin/configuracion-comercial",
  requireSettingsManage,
  asyncRoute(async (_req, res) => {
    const settings = await prisma.commerceSettings.findUnique({ where: { id: 1 } });
    res.json(settings ? {
      moneda: settings.currency,
      preciosIncluyenImpuestos: settings.pricesIncludeTax,
      tasaImpuesto: Number(settings.taxRate),
      propinasSugeridas: settings.tipPercentages,
      compraInvitado: settings.allowGuestCheckout,
      pedidosProgramados: settings.allowScheduledOrders,
      diasMaximosProgramacion: settings.maxScheduledDays,
      intervaloPedidosMinutos: settings.orderIntervalMinutes,
      ventanaCancelacionMinutos: settings.cancellationWindowMin,
      fidelidadHabilitada: settings.loyaltyEnabled,
      puntosPorMoneda: Number(settings.pointsPerCurrency),
      valorMonedaPorPunto: Number(settings.currencyPerPoint),
      minimoCanjePuntos: settings.minimumRedeemPoints,
      maximoCanjePorcentaje: Number(settings.maximumRedeemPercent),
      vencimientoPuntosDias: settings.pointsExpirationDays,
    } : null);
  }),
);

app.put(
  "/api/admin/configuracion-comercial",
  requireSettingsManage,
  asyncRoute(async (req, res) => {
    const taxRate = Number(req.body.tasaImpuesto);
    const tips = Array.isArray(req.body.propinasSugeridas)
      ? [...new Set(req.body.propinasSugeridas.map(Number))].filter((value) => Number.isFinite(value) && value >= 0 && value <= 100)
      : [0, 10, 15, 20];
    if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) return res.status(400).json({ error: "La tasa de impuesto no es válida." });
    if (!tips.length) return res.status(400).json({ error: "Configura al menos una opción de propina." });
    const pointsPerCurrency = Number(req.body.puntosPorMoneda ?? 1), currencyPerPoint = Number(req.body.valorMonedaPorPunto ?? 0.1), minimumRedeemPoints = Number(req.body.minimoCanjePuntos ?? 10), maximumRedeemPercent = Number(req.body.maximoCanjePorcentaje ?? 50), pointsExpirationDays = Number(req.body.vencimientoPuntosDias ?? 365);
    if (!Number.isInteger(pointsExpirationDays) || pointsExpirationDays < 30 || pointsExpirationDays > 3650) return res.status(400).json({ error: "El vencimiento de puntos debe estar entre 30 y 3650 dÃ­as." });
    if (![pointsPerCurrency, currencyPerPoint, maximumRedeemPercent].every(Number.isFinite) || pointsPerCurrency < 0 || currencyPerPoint <= 0 || maximumRedeemPercent <= 0 || maximumRedeemPercent > 100 || !Number.isInteger(minimumRedeemPoints) || minimumRedeemPoints < 1) return res.status(400).json({ error: "La configuración de fidelidad no es válida." });
    await prisma.$transaction(async (tx) => {
      await tx.commerceSettings.upsert({
        where: { id: 1 },
        update: {
          currency: String(req.body.moneda || "MXN").toUpperCase().slice(0, 3),
          pricesIncludeTax: Boolean(req.body.preciosIncluyenImpuestos),
          taxRate,
          tipPercentages: tips,
          allowGuestCheckout: req.body.compraInvitado !== false,
          allowScheduledOrders: req.body.pedidosProgramados !== false,
          maxScheduledDays: Math.max(0, Number.parseInt(req.body.diasMaximosProgramacion || 0, 10)),
          orderIntervalMinutes: Math.max(5, Number.parseInt(req.body.intervaloPedidosMinutos || 15, 10)),
          cancellationWindowMin: Math.max(0, Number.parseInt(req.body.ventanaCancelacionMinutos || 0, 10)),
          loyaltyEnabled: req.body.fidelidadHabilitada !== false,
          pointsPerCurrency,
          currencyPerPoint,
          minimumRedeemPoints,
          maximumRedeemPercent,
          pointsExpirationDays,
        },
        create: {
          id: 1,
          currency: String(req.body.moneda || "MXN").toUpperCase().slice(0, 3),
          pricesIncludeTax: Boolean(req.body.preciosIncluyenImpuestos),
          taxRate,
          tipPercentages: tips,
          loyaltyEnabled: req.body.fidelidadHabilitada !== false,
          pointsPerCurrency,
          currencyPerPoint,
          minimumRedeemPoints,
          maximumRedeemPercent,
          pointsExpirationDays,
        },
      });
      await recordAudit(tx, req, { action: "COMMERCE_SETTINGS_UPDATED", entityType: "CommerceSettings", entityId: 1 });
    });
    res.json({ success: true });
  }),
);

const promotionInclude = { products: true, categories: true, _count: { select: { redemptions: { where: { status: "APPLIED" } } } } };

function promotionDto(promotion) {
  return { id: promotion.id, codigo: promotion.code, nombre: promotion.name, descripcion: promotion.description || "", tipo: promotion.type, valor: Number(promotion.value), subtotalMinimo: Number(promotion.minimumSubtotal), descuentoMaximo: promotion.maximumDiscount === null ? null : Number(promotion.maximumDiscount), iniciaEn: promotion.startsAt.toISOString(), terminaEn: promotion.endsAt?.toISOString() || null, estado: promotion.status, combinacion: promotion.stackPolicy, prioridad: promotion.priority, requiereCupon: promotion.couponRequired, limiteUsos: promotion.usageLimit, limitePorUsuario: promotion.perUserLimit, canales: promotion.channels || [], modalidades: promotion.fulfillmentModes || [], productosIds: promotion.products.map((entry) => entry.productId), categoriasIds: promotion.categories.map((entry) => entry.categoryId), usos: promotion._count?.redemptions || 0 };
}

function promotionInput(body) {
  const code = String(body.codigo || "").trim().toUpperCase(), name = String(body.nombre || "").trim(), type = String(body.tipo || "").toUpperCase(), status = String(body.estado || "DRAFT").toUpperCase(), stackPolicy = String(body.combinacion || "EXCLUSIVE").toUpperCase();
  const value = Number(body.valor), minimumSubtotal = Number(body.subtotalMinimo || 0), maximumDiscount = body.descuentoMaximo === null || body.descuentoMaximo === "" || body.descuentoMaximo === undefined ? null : Number(body.descuentoMaximo), priority = Number(body.prioridad ?? 100);
  const startsAt = body.iniciaEn ? new Date(body.iniciaEn) : new Date(), endsAt = body.terminaEn ? new Date(body.terminaEn) : null;
  const usageLimit = body.limiteUsos === null || body.limiteUsos === "" || body.limiteUsos === undefined ? null : Number(body.limiteUsos), perUserLimit = body.limitePorUsuario === null || body.limitePorUsuario === "" || body.limitePorUsuario === undefined ? null : Number(body.limitePorUsuario);
  const channels = [...new Set(Array.isArray(body.canales) ? body.canales.map((value) => String(value).toUpperCase()) : [])], fulfillmentModes = [...new Set(Array.isArray(body.modalidades) ? body.modalidades.map((value) => String(value).toUpperCase()) : [])];
  const productIds = parseIdList(body.productosIds || [], "productosIds"), categoryIds = parseIdList(body.categoriasIds || [], "categoriasIds");
  if (!/^[A-Z0-9_-]{2,50}$/.test(code) || !name || name.length > 150 || !new Set(["PERCENTAGE", "FIXED_AMOUNT", "FREE_DELIVERY"]).has(type) || !new Set(["DRAFT", "ACTIVE", "PAUSED", "ARCHIVED"]).has(status) || !new Set(["EXCLUSIVE", "STACKABLE"]).has(stackPolicy)) throw Object.assign(new Error("Los datos principales de la promoción no son válidos."), { status: 400 });
  if (!Number.isFinite(value) || value < 0 || (type === "PERCENTAGE" && value > 100) || !Number.isFinite(minimumSubtotal) || minimumSubtotal < 0 || (maximumDiscount !== null && (!Number.isFinite(maximumDiscount) || maximumDiscount <= 0)) || !Number.isInteger(priority) || priority < 0 || Number.isNaN(startsAt.getTime()) || (endsAt && (Number.isNaN(endsAt.getTime()) || endsAt <= startsAt))) throw Object.assign(new Error("Valor, vigencia o prioridad de promoción no válidos."), { status: 400 });
  if ((usageLimit !== null && (!Number.isInteger(usageLimit) || usageLimit < 1)) || (perUserLimit !== null && (!Number.isInteger(perUserLimit) || perUserLimit < 1)) || channels.some((value) => !new Set(["WEB", "COUNTER", "DELIVERY"]).has(value)) || fulfillmentModes.some((value) => !new Set(["PICKUP", "DINE_IN", "DELIVERY"]).has(value))) throw Object.assign(new Error("Los límites o alcances de promoción no son válidos."), { status: 400 });
  return { data: { code, name, description: String(body.descripcion || "").trim().slice(0, 500) || null, type, value, minimumSubtotal, maximumDiscount, startsAt, endsAt, status, stackPolicy, priority, couponRequired: Boolean(body.requiereCupon), usageLimit, perUserLimit, channels, fulfillmentModes }, productIds, categoryIds };
}

app.get("/api/admin/promociones", requirePromotionsManage, asyncRoute(async (_req, res) => {
  const promotions = await prisma.promotion.findMany({ include: promotionInclude, orderBy: [{ priority: "asc" }, { createdAt: "desc" }] });
  res.json(promotions.map(promotionDto));
}));

app.post("/api/admin/promociones", requirePromotionsManage, asyncRoute(async (req, res) => {
  const input = promotionInput(req.body);
  const [products, categories] = await Promise.all([prisma.product.count({ where: { id: { in: input.productIds }, active: true } }), prisma.category.count({ where: { id: { in: input.categoryIds }, active: true } })]);
  if (products !== input.productIds.length || categories !== input.categoryIds.length) return res.status(404).json({ error: "Uno de los productos o categorías no existe." });
  const promotion = await prisma.$transaction(async (tx) => { const created = await tx.promotion.create({ data: { ...input.data, products: { create: input.productIds.map((productId) => ({ productId })) }, categories: { create: input.categoryIds.map((categoryId) => ({ categoryId })) } }, include: promotionInclude }); await recordAudit(tx, req, { action: "PROMOTION_CREATED", entityType: "Promotion", entityId: created.id, metadata: { code: created.code, status: created.status } }); return created; });
  res.status(201).json(promotionDto(promotion));
}));

app.put("/api/admin/promociones/:id", requirePromotionsManage, asyncRoute(async (req, res) => {
  const id = parseId(req.params.id), input = promotionInput(req.body);
  if (!await prisma.promotion.findUnique({ where: { id } })) return res.status(404).json({ error: "Promoción no encontrada." });
  const promotion = await prisma.$transaction(async (tx) => { await tx.promotionProduct.deleteMany({ where: { promotionId: id } }); await tx.promotionCategory.deleteMany({ where: { promotionId: id } }); const updated = await tx.promotion.update({ where: { id }, data: { ...input.data, products: { create: input.productIds.map((productId) => ({ productId })) }, categories: { create: input.categoryIds.map((categoryId) => ({ categoryId })) } }, include: promotionInclude }); await recordAudit(tx, req, { action: "PROMOTION_UPDATED", entityType: "Promotion", entityId: id, metadata: { status: updated.status } }); return updated; });
  res.json(promotionDto(promotion));
}));

app.post("/api/admin/promociones/simular", requirePromotionsManage, asyncRoute(async (req, res) => {
  const subtotal = Number(req.body.subtotal), deliveryFee = Number(req.body.envio || 0);
  if (!Number.isFinite(subtotal) || subtotal < 0 || !Number.isFinite(deliveryFee) || deliveryFee < 0) return res.status(400).json({ error: "Los importes de simulación no son válidos." });
  const promotions = await prisma.promotion.findMany({ where: { status: "ACTIVE" }, include: promotionInclude });
  const lines = Array.isArray(req.body.lineas) ? req.body.lineas : [];
  const eligibleSubtotalByPromotion = Object.fromEntries(promotions.map((promotion) => { const productIds = new Set(promotion.products.map((entry) => entry.productId)), categoryIds = new Set(promotion.categories.map((entry) => entry.categoryId)); const scoped = !productIds.size && !categoryIds.size ? subtotal : lines.filter((line) => productIds.has(Number(line.productoId)) || categoryIds.has(Number(line.categoriaId))).reduce((sum, line) => sum + Number(line.subtotal || 0), 0); return [promotion.id, scoped]; }));
  const selected = selectPromotions(promotions, { subtotal, deliveryFee, channel: String(req.body.canal || "WEB").toUpperCase(), fulfillmentMode: String(req.body.modalidad || "PICKUP").toUpperCase(), couponCode: String(req.body.cupon || "").trim(), eligibleSubtotalByPromotion });
  res.json({ promociones: selected.map((entry) => ({ ...promotionDto(entry.promotion), descuentoAplicado: entry.discount })), descuentoTotal: Number(selected.reduce((sum, entry) => sum + entry.discount, 0).toFixed(2)), total: Number(Math.max(0, subtotal + deliveryFee - selected.reduce((sum, entry) => sum + entry.discount, 0)).toFixed(2)) });
}));

app.get("/api/usuarios/fidelidad", requireRegisteredUser, asyncRoute(async (req, res) => {
  await prisma.$transaction(async (tx) => {
    await tx.loyaltyAccount.upsert({ where: { userId: req.session.userId }, update: {}, create: { userId: req.session.userId } });
    await processLoyaltyExpirations(tx, { userId: req.session.userId });
  });
  const account = await prisma.loyaltyAccount.findUnique({ where: { userId: req.session.userId }, include: { transactions: { orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: 50 } } });
  res.json({ puntosDisponibles: account.availablePoints, puntosReservados: account.reservedPoints, puntosHistoricos: account.lifetimePoints, movimientos: account.transactions.map((entry) => ({ id: entry.id, tipo: entry.type, puntos: entry.pointsDelta, reservados: entry.reservedDelta, pedidoId: entry.orderId, motivo: entry.reason, vence: entry.expiresAt?.toISOString() || null, fecha: entry.createdAt.toISOString() })) });
}));

app.post("/api/admin/fidelidad/vencimientos/procesar", requireLoyaltyAdjust, asyncRoute(async (req, res) => {
  const result = await prisma.$transaction(async (tx) => {
    const processed = await processLoyaltyExpirations(tx, { actorUserId: req.session.userId });
    await recordAudit(tx, req, { action: "LOYALTY_EXPIRATIONS_PROCESSED", entityType: "LoyaltyAccount", metadata: processed });
    return processed;
  });
  res.json({ success: true, cuentasProcesadas: result.processedAccounts, cuentasPospuestas: result.postponedAccounts, movimientosCreados: result.movements, puntosVencidos: result.expiredPoints });
}));

app.post("/api/admin/fidelidad/:userId/ajustar", requireLoyaltyAdjust, asyncRoute(async (req, res) => {
  const userId = parseId(req.params.userId), points = Number(req.body.puntos), reason = String(req.body.motivo || "").trim(), key = String(req.get("Idempotency-Key") || req.body.claveIdempotencia || "").trim();
  if (!Number.isInteger(points) || points === 0 || reason.length < 5 || key.length < 8) return res.status(400).json({ error: "Puntos, motivo o clave idempotente no válidos." });
  const result = await prisma.$transaction(async (tx) => { const account = await tx.loyaltyAccount.upsert({ where: { userId }, update: {}, create: { userId } }); const previous = await tx.loyaltyTransaction.findUnique({ where: { loyaltyAccountId_idempotencyKey: { loyaltyAccountId: account.id, idempotencyKey: key } } }); if (previous) return { account, repeated: true }; await tx.$queryRaw`SELECT id FROM loyalty_accounts WHERE id = ${account.id} FOR UPDATE`; const locked = await tx.loyaltyAccount.findUnique({ where: { id: account.id } }); const next = applyLoyaltyDelta(locked, { pointsDelta: points, lifetimeDelta: points > 0 ? points : 0 }); const updated = await tx.loyaltyAccount.update({ where: { id: account.id }, data: { ...next, version: { increment: 1 } } }); await tx.loyaltyTransaction.create({ data: { loyaltyAccountId: account.id, type: "ADJUST", pointsDelta: points, idempotencyKey: key, reason, actorUserId: req.session.userId } }); await recordAudit(tx, req, { action: "LOYALTY_ADJUSTED", entityType: "User", entityId: userId, metadata: { points, reason } }); return { account: updated, repeated: false }; });
  res.json({ success: true, repetido: result.repeated, puntosDisponibles: result.account.availablePoints });
}));

app.post(
  "/api/admin/categorias",
  requireProductsManage,
  asyncRoute(async (req, res) => {
    const data = categoryInput(req.body);
    const category = await prisma.$transaction(async (tx) => {
      const created = await tx.category.create({ data });
      const branches = await tx.branch.findMany({ where: { active: true }, select: { id: true } });
      if (branches.length) await tx.categoryBranchRule.createMany({ data: branches.map((branch) => ({ branchId: branch.id, categoryId: created.id, active: true, sortOrder: created.sortOrder })) });
      await recordAudit(tx, req, { action: "CATEGORY_CREATED", entityType: "Category", entityId: created.id });
      return created;
    });
    res.status(201).json({ id: category.id, slug: category.slug, nombre: category.name });
  }),
);

app.put(
  "/api/admin/categorias/:id",
  requireProductsManage,
  asyncRoute(async (req, res) => {
    const id = parseId(req.params.id);
    const current = await prisma.category.findUnique({ where: { id } });
    if (!current) return res.status(404).json({ error: "Categoría no encontrada." });
    const data = categoryInput(req.body, current);
    await prisma.$transaction(async (tx) => {
      await tx.category.update({ where: { id }, data });
      await tx.product.updateMany({ where: { categoryId: id }, data: { category: data.name } });
      await tx.categoryBranchRule.updateMany({ where: { categoryId: id }, data: { active: data.active, sortOrder: data.sortOrder } });
      await recordAudit(tx, req, { action: "CATEGORY_UPDATED", entityType: "Category", entityId: id });
    });
    res.json({ success: true });
  }),
);

app.delete(
  "/api/admin/categorias/:id",
  requireProductsManage,
  asyncRoute(async (req, res) => {
    const id = parseId(req.params.id);
    await prisma.$transaction(async (tx) => {
      await tx.category.update({ where: { id }, data: { active: false } });
      await tx.categoryBranchRule.updateMany({ where: { categoryId: id }, data: { active: false } });
      await recordAudit(tx, req, { action: "CATEGORY_ARCHIVED", entityType: "Category", entityId: id });
    });
    res.json({ success: true });
  }),
);

app.get(
  "/api/admin/pedidos",
  requireOrdersRead,
  asyncRoute(async (_req, res) => {
    const orders = await prisma.order.findMany({ include: orderInclude, orderBy: { createdAt: "asc" } });
    res.json(orders.map(orderDto));
  }),
);

app.get(
  "/api/admin/caja",
  requireCashShiftsManage,
  asyncRoute(async (req, res) => {
    const registerCode = normalizeRegisterCode(req.query.caja || "MAIN");
    const branchId = req.query.sucursalId
      ? parseId(req.query.sucursalId, "sucursalId")
      : (await prisma.branch.findFirst({ where: { active: true }, orderBy: [{ isDefault: "desc" }, { id: "asc" }] }))?.id;
    if (!branchId) return res.status(404).json({ error: "No existe una sucursal activa." });
    const [openShift, recent] = await Promise.all([
      prisma.cashShift.findFirst({ where: { branchId, registerCode, status: "OPEN" }, include: cashShiftInclude }),
      prisma.cashShift.findMany({ where: { branchId, registerCode, status: "CLOSED" }, include: cashShiftInclude, orderBy: { closedAt: "desc" }, take: 10 }),
    ]);
    res.json({ turnoAbierto: cashShiftDto(openShift), turnosRecientes: recent.map(cashShiftDto) });
  }),
);

app.get(
  "/api/admin/operacion",
  requireBranchesManage,
  asyncRoute(async (req, res) => {
    const branchId = parseId(req.query.sucursalId, "sucursalId");
    const now = new Date();
    const [stations, pauses] = await Promise.all([
      prisma.productionStation.findMany({ where: { branchId, active: true }, include: { _count: { select: { tasks: { where: { status: "IN_PROGRESS" } } } } }, orderBy: [{ sortOrder: "asc" }, { id: "asc" }] }),
      prisma.operationalPause.findMany({ where: { branchId, endedAt: null, startsAt: { lte: now }, OR: [{ endsAt: null }, { endsAt: { gt: now } }] }, include: { createdBy: { select: { id: true, name: true } }, station: { select: { id: true, name: true } } }, orderBy: { createdAt: "desc" } }),
    ]);
    res.json({
      estaciones: stations.map((station) => ({ id: station.id, codigo: station.code, nombre: station.name, color: station.color, capacidad: station.capacity, enPreparacion: station._count.tasks })),
      pausas: pauses.map((pause) => ({ id: pause.id, alcance: pause.scope, modalidad: pause.fulfillmentMode, estacionId: pause.stationId, estacion: pause.station?.name || null, motivo: pause.reason, iniciaEn: pause.startsAt.toISOString(), terminaEn: pause.endsAt?.toISOString() || null, creadoPor: pause.createdBy.name })),
    });
  }),
);

app.post(
  "/api/admin/operacion/pausas",
  requireBranchesManage,
  asyncRoute(async (req, res) => {
    const branchId = parseId(req.body.sucursalId, "sucursalId");
    let input;
    try { input = validateOperationalPause(req.body); } catch (error) { return res.status(400).json({ error: error.message }); }
    const branch = await prisma.branch.findFirst({ where: { id: branchId, active: true } });
    if (!branch) return res.status(404).json({ error: "Sucursal activa no encontrada." });
    if (input.scope === "STATION") {
      const station = await prisma.productionStation.findFirst({ where: { id: input.stationId, branchId, active: true } });
      if (!station) return res.status(404).json({ error: "La estación no pertenece a la sucursal." });
    }
    const now = new Date();
    const duplicate = await prisma.operationalPause.findFirst({ where: { branchId, scope: input.scope, fulfillmentMode: input.fulfillmentMode, stationId: input.stationId, endedAt: null, startsAt: { lte: now }, OR: [{ endsAt: null }, { endsAt: { gt: now } }] } });
    if (duplicate) return res.status(409).json({ error: "Ya existe una pausa activa para ese alcance." });
    const pause = await prisma.$transaction(async (tx) => {
      const created = await tx.operationalPause.create({ data: { branchId, ...input, createdById: req.session.userId } });
      await recordAudit(tx, req, { action: "OPERATIONAL_PAUSE_STARTED", entityType: "OperationalPause", entityId: created.id, metadata: { branchId, scope: input.scope, fulfillmentMode: input.fulfillmentMode, stationId: input.stationId, endsAt: input.endsAt?.toISOString() || null } });
      return created;
    });
    res.status(201).json({ id: pause.id, success: true });
  }),
);

app.post(
  "/api/admin/operacion/pausas/:id/reanudar",
  requireBranchesManage,
  asyncRoute(async (req, res) => {
    const id = parseId(req.params.id);
    const pause = await prisma.operationalPause.findUnique({ where: { id } });
    if (!pause || pause.endedAt) return res.status(409).json({ error: "La pausa ya terminó o no existe." });
    await prisma.$transaction(async (tx) => {
      await tx.operationalPause.update({ where: { id }, data: { endedAt: new Date(), endedById: req.session.userId } });
      await recordAudit(tx, req, { action: "OPERATIONAL_PAUSE_ENDED", entityType: "OperationalPause", entityId: id, metadata: { branchId: pause.branchId, scope: pause.scope } });
    });
    res.json({ success: true });
  }),
);

app.put(
  "/api/admin/operacion/estaciones/:id/capacidad",
  requireBranchesManage,
  asyncRoute(async (req, res) => {
    const id = parseId(req.params.id);
    let capacity;
    try { capacity = validateStationCapacity(req.body.capacidad); } catch (error) { return res.status(400).json({ error: error.message }); }
    const station = await prisma.productionStation.findUnique({ where: { id } });
    if (!station) return res.status(404).json({ error: "Estación no encontrada." });
    await prisma.$transaction(async (tx) => {
      await tx.productionStation.update({ where: { id }, data: { capacity } });
      await recordAudit(tx, req, { action: "STATION_CAPACITY_UPDATED", entityType: "ProductionStation", entityId: id, metadata: { previousCapacity: station.capacity, capacity } });
    });
    res.json({ success: true, capacidad: capacity });
  }),
);

app.get(
  "/api/admin/pos/catalogo",
  requirePosSalesCreate,
  asyncRoute(async (req, res) => {
    const branchId = parseId(req.query.sucursalId, "sucursalId");
    const fulfillmentMode = normalizeFulfillmentMode(req.query.modalidad || "PICKUP");
    if (fulfillmentMode === "DELIVERY") return res.status(400).json({ error: "El POS admite recoger o comer en sucursal." });
    res.json(await getCatalog(req.session.userId, false, { sucursal: branchId, canal: "COUNTER", modalidad: fulfillmentMode }));
  }),
);

app.get(
  "/api/admin/pos/clientes",
  requirePosSalesCreate,
  asyncRoute(async (req, res) => {
    const query = String(req.query.q || "").trim();
    if (query.length < 2) return res.json([]);
    const users = await prisma.user.findMany({
      where: { role: "CUSTOMER", active: true, provider: { not: "GUEST" }, OR: [{ name: { contains: query } }, { email: { contains: query } }, { phone: { contains: query } }] },
      select: { id: true, name: true, email: true, phone: true },
      orderBy: { name: "asc" },
      take: 10,
    });
    res.json(users.map((user) => ({ id: user.id, nombre: user.name, email: user.email, telefono: user.phone })));
  }),
);

app.post(
  "/api/admin/pos/ventas",
  requirePosSalesCreate,
  asyncRoute(async (req, res) => {
    const branchId = parseId(req.body.sucursalId, "sucursalId");
    const fulfillmentMode = normalizeFulfillmentMode(req.body.modalidad || "PICKUP");
    if (fulfillmentMode === "DELIVERY") return res.status(400).json({ error: "El POS admite recoger o comer en sucursal." });
    const method = req.body.metodoPago === "Efectivo" || req.body.metodoPago === "CASH" ? "CASH"
      : req.body.metodoPago === "Tarjeta" || req.body.metodoPago === "CARD_TEST" ? "CARD_TEST" : null;
    if (!method) return res.status(400).json({ error: "Método de pago no válido." });
    if (isProduction && method === "CARD_TEST") return res.status(409).json({ error: "El pago de tarjeta de prueba está deshabilitado en producción." });
    const rawItems = Array.isArray(req.body.productos) ? req.body.productos : [];
    if (!rawItems.length || rawItems.length > 100) return res.status(400).json({ error: "Agrega entre 1 y 100 líneas al pedido POS." });
    const key = String(req.get("Idempotency-Key") || req.body.claveIdempotencia || "").trim();
    if (key.length < 8 || key.length > 100 || !/^[A-Za-z0-9._:-]+$/.test(key)) return res.status(400).json({ error: "La clave de idempotencia no es válida." });
    const requestHash = createHash("sha256").update(JSON.stringify({ branchId, fulfillmentMode, method, customerId: req.body.clienteId || null, table: req.body.referenciaMesa || "", couponCode: String(req.body.cupon || "").trim().toUpperCase(), redeemPoints: Number(req.body.puntosCanjear || 0), tipPercent: Number(req.body.propinaPorcentaje || 0), items: rawItems })).digest("hex");
    const previous = await prisma.idempotencyKey.findUnique({ where: { userId_scope_key: { userId: req.session.userId, scope: "POS_SALE", key } } });
    if (previous) {
      if (previous.requestHash !== requestHash) return res.status(409).json({ error: "La clave ya fue usada con otra venta POS." });
      if (previous.status === "COMPLETED" && previous.responseBody) return res.json(previous.responseBody);
      return res.status(409).json({ error: "La venta POS todavía está en proceso." });
    }
    const context = await resolveCatalogContext({ sucursal: branchId, canal: "COUNTER", modalidad: fulfillmentMode });
    const settings = await prisma.commerceSettings.findUnique({ where: { id: 1 } });
    const channelSettings = context.branch.channels.find((entry) => entry.enabled && entry.channel === "COUNTER" && entry.fulfillmentMode === fulfillmentMode);
    const customerId = req.body.clienteId ? parseId(req.body.clienteId, "clienteId") : null;
    const customer = customerId ? await prisma.user.findFirst({ where: { id: customerId, role: "CUSTOMER", active: true } }) : null;
    if (customerId && !customer) return res.status(404).json({ error: "Cliente no encontrado." });
    const preparedItems = [];
    for (const raw of rawItems) {
      const productId = parseId(raw.productoId, "productoId");
      const quantity = Number(raw.cantidad || 1);
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) return res.status(400).json({ error: "La cantidad por línea debe estar entre 1 y 99." });
      const product = await prisma.product.findFirst({ where: { id: productId, active: true }, include: productInclude(req.session.userId, { branchId, channel: "COUNTER" }) });
      const effective = product ? effectiveProductOffer(product) : null;
      if (!product || !effective?.available) return res.status(409).json({ error: `El producto ${product?.name || productId} no está disponible en mostrador.` });
      const configuration = await resolveProductConfiguration(productId, raw.varianteId ? parseId(raw.varianteId, "varianteId") : null, parseIdList(raw.modificadoresIds || [], "modificadoresIds"));
      const extraIds = parseIdList(raw.extrasIds || [], "extrasIds");
      const addonValidation = validateAddonSelection(product, extraIds);
      if (!addonValidation.valid) return res.status(400).json({ error: `${product.name}: ${addonValidation.errors[0]}` });
      const extras = extraIds.length ? await prisma.product.findMany({ where: { id: { in: extraIds }, active: true }, include: { branchOffers: { where: { branchId, channel: "COUNTER" }, take: 1 } } }) : [];
      if (extras.length !== extraIds.length || extras.some((extra) => !effectiveProductOffer(extra).available)) return res.status(409).json({ error: `Uno de los extras de ${product.name} no está disponible.` });
      const configuredBase = effective.price + Number(configuration.variant?.priceDelta || 0);
      const finalPrice = discountedPrice({ price: configuredBase, discountPercent: product.discountPercent });
      preparedItems.push({ product, effective, configuration, extras, quantity, configuredBase, finalPrice, notes: String(raw.instrucciones || "").trim().slice(0, 500) });
    }
    const calculationItems = preparedItems.map((line) => ({
      unitPrice: line.configuredBase,
      finalPrice: line.finalPrice,
      quantity: line.quantity,
      extras: line.extras.map((extra) => ({ price: discountedPrice({ price: effectiveProductOffer(extra).price, discountPercent: extra.discountPercent }) })),
      modifiers: line.configuration.selectedOptions.map((option) => ({ priceDelta: Number(option.priceDelta), quantity: 1 })),
    }));
    const tipPercent = Number(req.body.propinaPorcentaje || 0);
    const baseTotals = calculateCheckoutTotals(calculationItems, { pricesIncludeTax: settings?.pricesIncludeTax ?? true, taxRate: Number(settings?.taxRate || 0), tipPercent, fulfillmentMode });
    const promotionLines = preparedItems.flatMap((line, index) => [{ productId: line.product.id, categoryId: line.product.categoryId, subtotal: roundMoney((line.finalPrice + line.configuration.selectedOptions.reduce((sum, option) => sum + Number(option.priceDelta), 0)) * line.quantity) }, ...line.extras.map((extra, extraIndex) => ({ productId: extra.id, categoryId: extra.categoryId, subtotal: roundMoney(Number(calculationItems[index].extras[extraIndex].price) * line.quantity) }))]);
    const cashShift = method === "CASH" ? await prisma.cashShift.findFirst({ where: { branchId, status: "OPEN" }, orderBy: { openedAt: "asc" } }) : null;
    if (method === "CASH" && !cashShift) return res.status(409).json({ error: "Abre un turno de caja antes de cobrar una venta POS en efectivo." });
    const tracking = createTrackingToken();
    const paymentProvider = paymentProviderForMethod(method);
    const paymentReference = method === "CARD_TEST" ? `POS-TEST-${randomUUID()}` : `POS-CASH-${randomUUID()}`;
    const promisedAt = new Date(Date.now() + Number(channelSettings?.leadTimeMinutes || 35) * 60_000);
    const response = await prisma.$transaction(async (tx) => {
      await tx.idempotencyKey.create({ data: { userId: req.session.userId, scope: "POS_SALE", key, requestHash, status: "PROCESSING", expiresAt: new Date(Date.now() + 86_400_000) } });
      const reservedProductIds = [];
      for (const line of preparedItems) {
        const needs = [{ product: line.product, quantity: line.quantity }, ...line.extras.map((extra) => ({ product: extra, quantity: line.quantity }))];
        for (const need of needs) {
          const local = await tx.branchProductOffer.updateMany({ where: { branchId, productId: need.product.id, channel: "COUNTER", active: true, stock: { gte: need.quantity } }, data: { stock: { decrement: need.quantity } } });
          if (!local.count) throw Object.assign(new Error(`Stock insuficiente para ${need.product.name} en mostrador.`), { status: 409 });
          reservedProductIds.push(need.product.id);
        }
      }
      await syncLegacyProductStockProjection(tx, reservedProductIds);
      if (cashShift) {
        const locked = await tx.cashShift.updateMany({ where: { id: cashShift.id, status: "OPEN", version: cashShift.version }, data: { version: { increment: 1 } } });
        if (!locked.count) throw Object.assign(new Error("La caja cambió o fue cerrada. Recarga antes de cobrar."), { status: 409 });
      }
      const appliedPromotions = await selectOrderPromotions(tx, { lines: promotionLines, subtotal: baseTotals.itemsSubtotal, deliveryFee: 0, channel: "COUNTER", fulfillmentMode, couponCode: String(req.body.cupon || "").trim().toUpperCase(), userId: customer?.id || null });
      const promotionTotals = totalsWithPromotions(baseTotals, appliedPromotions, settings, tipPercent);
      const loyaltyQuote = await quoteLoyaltyRedemption(tx, { user: customer, settings, requestedPoints: req.body.puntosCanjear, payableTotal: promotionTotals.total });
      const totals = loyaltyQuote ? { ...promotionTotals, discountTotal: roundMoney(promotionTotals.discountTotal + loyaltyQuote.discount), total: roundMoney(promotionTotals.total - loyaltyQuote.discount), loyaltyDiscount: loyaltyQuote.discount } : promotionTotals;
      const created = await tx.order.create({
        data: {
          folio: generateOrderFolio(), userId: customer?.id || null, email: customer?.email || null, branchId, branchName: context.branch.name, channel: "COUNTER", fulfillmentMode,
          status: "PENDING", itemsSubtotal: totals.itemsSubtotal, discountTotal: totals.discountTotal, taxTotal: totals.taxTotal, deliveryFee: 0, tipTotal: totals.tipTotal, currency: settings?.currency || "MXN", total: totals.total,
          promisedAt, fulfillmentDetails: fulfillmentMode === "DINE_IN" ? { type: "DINE_IN", tableReference: String(req.body.referenciaMesa || "").trim() || null } : { type: "PICKUP", recipientName: customer?.name || String(req.body.nombreCliente || "Venta mostrador").trim() },
          customerNotes: String(req.body.notasPedido || "").trim().slice(0, 500) || null, trackingTokenHash: tracking.tokenHash, trackingTokenExpiresAt: tracking.expiresAt,
          payment: { create: { method, status: "PAID", provider: paymentProvider, amount: totals.total, externalReference: paymentReference, paidAt: new Date(), attempts: { create: { idempotencyKey: key, provider: paymentProvider, providerReference: paymentReference, status: "SUCCEEDED", amount: totals.total, currency: settings?.currency || "MXN", metadata: { channel: "COUNTER", pos: true }, completedAt: new Date() } }, events: { create: { type: "PAYMENT_CAPTURED", payload: { method, provider: paymentProvider, amount: totals.total, channel: "COUNTER" } } } } },
          items: { create: preparedItems.map((line, index) => { const extras = calculationItems[index].extras; const modifiers = line.configuration.selectedOptions; const unitPrice = line.finalPrice + extras.reduce((sum, extra) => sum + Number(extra.price), 0) + modifiers.reduce((sum, option) => sum + Number(option.priceDelta), 0); return { productId: line.product.id, name: line.product.name, variantName: line.configuration.variant?.name || null, variantPriceDelta: Number(line.configuration.variant?.priceDelta || 0), specialInstructions: line.notes || null, unitPrice, quantity: line.quantity, subtotal: Number((unitPrice * line.quantity).toFixed(2)), extras: { create: line.extras.map((extra, extraIndex) => ({ productId: extra.id, name: extra.name, price: extras[extraIndex].price })) }, modifiers: { create: modifiers.map((option) => ({ groupName: option.group.name, optionName: option.name, priceDelta: Number(option.priceDelta), quantity: 1 })) } }; }) },
          events: { create: [{ type: "ORDER_CREATED", toStatus: "PENDING", actorUserId: req.session.userId, metadata: { channel: "COUNTER", fulfillmentMode, source: "POS", customerId: customer?.id || null } }, { type: "PAYMENT_CAPTURED", actorUserId: req.session.userId, metadata: { method, amount: totals.total, cashShiftId: cashShift?.id || null } }] },
          promotionRedemptions: appliedPromotions.length ? { create: appliedPromotions.map((entry) => ({ promotionId: entry.promotion.id, userId: customer?.id || null, discountAmount: entry.discount, couponCode: entry.promotion.couponRequired ? String(req.body.cupon || "").trim().toUpperCase() : null })) } : undefined,
        }, include: orderInclude,
      });
      await reserveOrderIngredients(tx, { branchId, orderId: created.id, actorUserId: req.session.userId, items: created.items });
      await reserveLoyaltyPoints(tx, { quote: loyaltyQuote, orderId: created.id, actorUserId: req.session.userId });
      if (cashShift) await tx.cashMovement.create({ data: { cashShiftId: cashShift.id, type: "CASH_SALE", amount: totals.total, orderId: created.id, paymentId: created.payment.id, actorUserId: req.session.userId, idempotencyKey: `POS-CASH-SALE-${created.payment.id}`, reason: `Venta POS ${created.folio}` } });
      await recordAudit(tx, req, { action: "POS_SALE_CREATED", entityType: "Order", entityId: created.id, metadata: { branchId, method, total: totals.total, cashShiftId: cashShift?.id || null } });
      const finalizedOrder = loyaltyQuote ? await tx.order.findUnique({ where: { id: created.id }, include: orderInclude }) : created;
      const payload = { pedido: orderDto(finalizedOrder), seguimientoToken: tracking.token, seguimientoUrl: `/seguimiento#token=${encodeURIComponent(tracking.token)}`, seguimientoExpira: tracking.expiresAt.toISOString() };
      await tx.idempotencyKey.update({ where: { userId_scope_key: { userId: req.session.userId, scope: "POS_SALE", key } }, data: { status: "COMPLETED", responseStatus: 200, responseBody: payload, resourceType: "Order", resourceId: String(created.id) } });
      return payload;
    });
    res.status(201).json(response);
  }),
);

app.post(
  "/api/admin/caja/abrir",
  requireCashShiftsManage,
  asyncRoute(async (req, res) => {
    const branchId = parseId(req.body.sucursalId, "sucursalId");
    const registerCode = normalizeRegisterCode(req.body.codigoCaja || "MAIN");
    const openingFloat = validateCashAmount(req.body.fondoInicial, { allowZero: true });
    const notes = String(req.body.notas || "").trim();
    if (notes.length > 500) return res.status(400).json({ error: "Las notas no pueden superar 500 caracteres." });
    const branch = await prisma.branch.findFirst({ where: { id: branchId, active: true } });
    if (!branch) return res.status(404).json({ error: "Sucursal activa no encontrada." });
    try {
      const shift = await prisma.$transaction(async (tx) => {
        const created = await tx.cashShift.create({
          data: { branchId, registerCode, openKey: `${branchId}:${registerCode}`, openingFloat, openingNotes: notes || null, openedById: req.session.userId },
        });
        await tx.cashMovement.create({
          data: { cashShiftId: created.id, type: "OPENING_FLOAT", amount: openingFloat, actorUserId: req.session.userId, idempotencyKey: `OPEN-${created.id}`, reason: "Fondo inicial de apertura" },
        });
        await recordAudit(tx, req, { action: "CASH_SHIFT_OPENED", entityType: "CashShift", entityId: created.id, metadata: { branchId, registerCode, openingFloat } });
        return tx.cashShift.findUnique({ where: { id: created.id }, include: cashShiftInclude });
      });
      res.status(201).json(cashShiftDto(shift));
    } catch (error) {
      if (error?.code === "P2002") return res.status(409).json({ error: `La caja ${registerCode} ya tiene un turno abierto.` });
      throw error;
    }
  }),
);

app.post(
  "/api/admin/caja/:id/movimientos",
  requireCashShiftsManage,
  asyncRoute(async (req, res) => {
    const id = parseId(req.params.id);
    let movement;
    try { movement = signedCashMovement(req.body.tipo, req.body.monto); } catch (error) { return res.status(400).json({ error: error.message }); }
    const reason = String(req.body.motivo || "").trim();
    if (reason.length < 5 || reason.length > 500) return res.status(400).json({ error: "Describe el movimiento entre 5 y 500 caracteres." });
    const key = String(req.get("Idempotency-Key") || req.body.claveIdempotencia || randomUUID()).trim();
    if (key.length < 8 || key.length > 100 || !/^[A-Za-z0-9._:-]+$/.test(key)) return res.status(400).json({ error: "La clave de idempotencia no es válida." });
    const shift = await prisma.cashShift.findUnique({ where: { id }, include: cashShiftInclude });
    if (!shift || shift.status !== "OPEN") return res.status(409).json({ error: "El turno de caja no está abierto." });
    const existing = shift.movements.find((entry) => entry.idempotencyKey === key);
    if (existing) {
      if (existing.type !== movement.type || Number(existing.amount) !== movement.amount || existing.reason !== reason) return res.status(409).json({ error: "La clave ya fue usada con otro movimiento." });
      return res.json(cashShiftDto(shift));
    }
    await prisma.$transaction(async (tx) => {
      await tx.cashMovement.create({ data: { cashShiftId: id, ...movement, actorUserId: req.session.userId, idempotencyKey: key, reason } });
      await recordAudit(tx, req, { action: "CASH_MOVEMENT_CREATED", entityType: "CashShift", entityId: id, metadata: { type: movement.type, amount: movement.amount, reason } });
    });
    res.json(cashShiftDto(await prisma.cashShift.findUnique({ where: { id }, include: cashShiftInclude })));
  }),
);

app.post(
  "/api/admin/caja/:id/cerrar",
  requireCashShiftsManage,
  asyncRoute(async (req, res) => {
    const id = parseId(req.params.id);
    const shift = await prisma.cashShift.findUnique({ where: { id }, include: cashShiftInclude });
    if (!shift || shift.status !== "OPEN") return res.status(409).json({ error: "El turno de caja no está abierto." });
    const expectedVersion = req.body.versionEsperada === undefined ? shift.version : Number(req.body.versionEsperada);
    if (!Number.isInteger(expectedVersion) || expectedVersion !== shift.version) return res.status(409).json({ error: "El turno cambió en otra pantalla. Recarga antes de cerrarlo." });
    const countedCash = validateCashAmount(req.body.efectivoContado, { allowZero: true });
    const notes = String(req.body.notas || "").trim();
    if (notes.length > 500) return res.status(400).json({ error: "Las notas no pueden superar 500 caracteres." });
    const expectedCash = cashShiftSummary(shift).expectedCash;
    const difference = Number((countedCash - expectedCash).toFixed(2));
    await prisma.$transaction(async (tx) => {
      const updated = await tx.cashShift.updateMany({
        where: { id, status: "OPEN", version: expectedVersion },
        data: { status: "CLOSED", openKey: null, countedCash, difference, closingNotes: notes || null, closedById: req.session.userId, closedAt: new Date(), version: { increment: 1 } },
      });
      if (!updated.count) throw Object.assign(new Error("El turno cambió en otra pantalla. Recarga antes de cerrarlo."), { status: 409 });
      await recordAudit(tx, req, { action: "CASH_SHIFT_CLOSED", entityType: "CashShift", entityId: id, metadata: { expectedCash, countedCash, difference } });
    });
    res.json(cashShiftDto(await prisma.cashShift.findUnique({ where: { id }, include: cashShiftInclude })));
  }),
);

app.post(
  "/api/admin/pedidos/:id/aceptar",
  requireOrdersUpdate,
  asyncRoute(async (req, res) => {
    const id = parseId(req.params.id);
    const order = await prisma.order.findUnique({ where: { id }, include: orderInclude });
    if (!order) return res.status(404).json({ error: "Pedido no encontrado." });
    if (order.status !== "PENDING") return res.status(409).json({ error: "Sólo se pueden aceptar pedidos pendientes." });
    if (order.payment?.method === "CARD" && order.payment.status !== "PAID") return res.status(409).json({ error: "Espera la confirmación de Mercado Pago antes de aceptar el pedido." });
    if (order.production?.status === "REJECTED") return res.status(409).json({ error: "El pedido ya fue rechazado." });
    if (order.production?.status === "ACCEPTED") return res.json(orderDto(order));
    const expectedVersion = req.body.versionEsperada === undefined ? order.version : Number(req.body.versionEsperada);
    if (!Number.isInteger(expectedVersion) || expectedVersion !== order.version) return res.status(409).json({ error: "El pedido cambió en otra sesión. Recarga antes de aceptarlo." });
    const promisedAt = req.body.prometidoPara ? new Date(req.body.prometidoPara) : order.promisedAt;
    if (promisedAt && Number.isNaN(promisedAt.getTime())) return res.status(400).json({ error: "La hora prometida no es válida." });
    const accepted = await prisma.$transaction(async (tx) => {
      const branch = order.branchId
        ? await tx.branch.findUnique({ where: { id: order.branchId } })
        : await tx.branch.findFirst({ where: { active: true }, orderBy: [{ isDefault: "desc" }, { id: "asc" }] });
      if (!branch) throw Object.assign(new Error("No existe una sucursal operativa para producir el pedido."), { status: 409 });
      const stations = await tx.productionStation.findMany({
        where: { branchId: branch.id, active: true },
        include: { productRules: true },
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
      });
      if (!stations.length) throw Object.assign(new Error("Configura las estaciones de producción de la sucursal antes de aceptar pedidos."), { status: 409 });
      const fallback = stations.find((station) => station.code === "HOT_KITCHEN") || stations[0];
      const stationByProduct = new Map();
      for (const station of stations) for (const rule of station.productRules) if (!stationByProduct.has(rule.productId)) stationByProduct.set(rule.productId, station);
      const production = await tx.productionOrder.upsert({
        where: { orderId: id },
        update: { status: "ACCEPTED", acceptedById: req.session.userId, acceptedAt: new Date(), promisedAt, rejectionReason: null, rejectedAt: null, version: { increment: 1 } },
        create: { orderId: id, status: "ACCEPTED", acceptedById: req.session.userId, acceptedAt: new Date(), promisedAt },
      });
      await tx.productionTask.createMany({
        data: order.items.map((item) => ({
          productionOrderId: production.id,
          orderItemId: item.id,
          stationId: (stationByProduct.get(item.productId) || fallback).id,
          quantity: item.quantity,
          preparationNotes: item.specialInstructions || null,
        })),
        skipDuplicates: true,
      });
      const updated = await tx.order.updateMany({ where: { id, version: expectedVersion, status: "PENDING" }, data: { promisedAt, version: { increment: 1 } } });
      if (!updated.count) throw Object.assign(new Error("El pedido cambió en otra sesión. Recarga antes de aceptarlo."), { status: 409 });
      await tx.orderEvent.create({ data: { orderId: id, type: "ORDER_ACCEPTED", actorUserId: req.session.userId, metadata: { productionOrderId: production.id, promisedAt: promisedAt?.toISOString() || null, taskCount: order.items.length } } });
      await recordAudit(tx, req, { action: "ORDER_ACCEPTED", entityType: "Order", entityId: id, metadata: { productionOrderId: production.id, taskCount: order.items.length } });
      return tx.order.findUnique({ where: { id }, include: orderInclude });
    });
    res.json(orderDto(accepted));
  }),
);

app.post(
  "/api/admin/pedidos/:id/rechazar",
  requireOrdersUpdate,
  asyncRoute(async (req, res) => {
    const id = parseId(req.params.id);
    const reason = String(req.body.motivo || "").trim();
    if (reason.length < 5 || reason.length > 500) return res.status(400).json({ error: "Explica el rechazo entre 5 y 500 caracteres." });
    let order = await prisma.order.findUnique({ where: { id }, include: orderInclude });
    if (!order) return res.status(404).json({ error: "Pedido no encontrado." });
    if (order.status !== "PENDING" || order.production?.status === "ACCEPTED") return res.status(409).json({ error: "El pedido ya fue aceptado o inició su preparación." });
    const expectedVersion = req.body.versionEsperada === undefined ? order.version : Number(req.body.versionEsperada);
    if (!Number.isInteger(expectedVersion) || expectedVersion !== order.version) return res.status(409).json({ error: "El pedido cambió en otra sesión. Recarga antes de rechazarlo." });
    order = await refundMercadoPagoBeforeCancellation(order, req.session.userId, reason, `PRODUCTION-REJECT-${id}`);
    const rejected = await prisma.$transaction(async (tx) => {
      const updated = await tx.order.updateMany({ where: { id, version: expectedVersion, status: "PENDING" }, data: { status: "CANCELLED", version: { increment: 1 } } });
      if (!updated.count) throw Object.assign(new Error("El pedido cambió en otra sesión. Recarga antes de rechazarlo."), { status: 409 });
      await tx.productionOrder.upsert({
        where: { orderId: id },
        update: { status: "REJECTED", acceptedById: req.session.userId, rejectedAt: new Date(), rejectionReason: reason, version: { increment: 1 } },
        create: { orderId: id, status: "REJECTED", acceptedById: req.session.userId, rejectedAt: new Date(), rejectionReason: reason },
      });
      await restoreOrderStock(tx, order);
      await settleOrderIngredients(tx, { orderId: id, actorUserId: req.session.userId, action: "RELEASE" });
      await reverseOrderPromotions(tx, id);
      await releaseOrderLoyalty(tx, id, req.session.userId);
      await cancelOrderDelivery(tx, id, req.session.userId, reason);
      await cancelOrRefundPayment(tx, order, req.session.userId, reason, `PRODUCTION-REJECT-${id}`);
      await tx.orderEvent.create({ data: { orderId: id, type: "ORDER_REJECTED", fromStatus: "PENDING", toStatus: "CANCELLED", actorUserId: req.session.userId, metadata: { reason, stockRestored: true } } });
      await recordAudit(tx, req, { action: "ORDER_REJECTED", entityType: "Order", entityId: id, metadata: { reason } });
      return tx.order.findUnique({ where: { id }, include: orderInclude });
    });
    res.json(orderDto(rejected));
  }),
);

app.put(
  "/api/admin/produccion/tareas/:id",
  requireOrdersUpdate,
  asyncRoute(async (req, res) => {
    const id = parseId(req.params.id);
    const requested = normalizeProductionTaskStatus(req.body.estado);
    if (!requested) return res.status(400).json({ error: "Estado de tarea no válido." });
    const task = await prisma.productionTask.findUnique({ where: { id }, include: { productionOrder: { include: { order: true } }, station: true } });
    if (!task) return res.status(404).json({ error: "Tarea de producción no encontrada." });
    if (!canTransitionProductionTask(task.status, requested)) return res.status(409).json({ error: `No se puede cambiar la tarea de ${productionTaskStatusLabel(task.status)} a ${productionTaskStatusLabel(requested)}.` });
    const expectedVersion = req.body.versionEsperada === undefined ? task.version : Number(req.body.versionEsperada);
    if (!Number.isInteger(expectedVersion) || expectedVersion !== task.version) return res.status(409).json({ error: "La tarea cambió en otra pantalla. Recarga antes de actualizar." });
    const notes = String(req.body.notas ?? task.preparationNotes ?? "").trim();
    if (notes.length > 500) return res.status(400).json({ error: "Las notas no pueden superar 500 caracteres." });
    await prisma.$transaction(async (tx) => {
      if (requested === "IN_PROGRESS" && task.status !== "IN_PROGRESS") {
        await tx.$queryRaw`SELECT id FROM production_stations WHERE id = ${task.stationId} FOR UPDATE`;
        const now = new Date();
        const pause = await tx.operationalPause.findFirst({ where: { branchId: task.station.branchId, endedAt: null, startsAt: { lte: now }, OR: [{ endsAt: null }, { endsAt: { gt: now } }], AND: [{ OR: [{ scope: "BRANCH" }, { scope: "STATION", stationId: task.stationId }] }] } });
        if (pause) throw Object.assign(new Error(pause.reason || "La estación está pausada."), { status: 409 });
        const activeTasks = await tx.productionTask.count({ where: { stationId: task.stationId, status: "IN_PROGRESS", id: { not: id } } });
        if (activeTasks >= task.station.capacity) throw Object.assign(new Error(`La estación ${task.station.name} alcanzó su capacidad de ${task.station.capacity} tareas simultáneas.`), { status: 409 });
      }
      const updated = await tx.productionTask.updateMany({
        where: { id, version: expectedVersion, status: task.status },
        data: {
          status: requested,
          version: { increment: 1 },
          assigneeId: req.session.userId,
          preparationNotes: notes || null,
          startedAt: requested === "IN_PROGRESS" && !task.startedAt ? new Date() : task.startedAt,
          completedAt: requested === "COMPLETED" ? new Date() : requested === "IN_PROGRESS" ? null : task.completedAt,
        },
      });
      if (!updated.count) throw Object.assign(new Error("La tarea cambió en otra pantalla. Recarga antes de actualizar."), { status: 409 });
      if (requested === "IN_PROGRESS" && task.productionOrder.order.status === "PENDING") {
        await tx.order.update({ where: { id: task.productionOrder.orderId }, data: { status: "PREPARING", version: { increment: 1 } } });
        await tx.orderEvent.create({ data: { orderId: task.productionOrder.orderId, type: "ORDER_STATUS_CHANGED", fromStatus: "PENDING", toStatus: "PREPARING", actorUserId: req.session.userId, metadata: { source: "PRODUCTION_TASK", taskId: id } } });
      }
      await tx.orderEvent.create({ data: { orderId: task.productionOrder.orderId, type: "PRODUCTION_TASK_STATUS_CHANGED", actorUserId: req.session.userId, metadata: { taskId: id, stationId: task.stationId, previousStatus: task.status, nextStatus: requested } } });
      await recordAudit(tx, req, { action: "PRODUCTION_TASK_STATUS_CHANGED", entityType: "ProductionTask", entityId: id, metadata: { previousStatus: task.status, nextStatus: requested } });
    });
    const refreshed = await prisma.order.findUnique({ where: { id: task.productionOrder.orderId }, include: orderInclude });
    res.json(orderDto(refreshed));
  }),
);

app.post(
  "/api/admin/produccion/tareas/:id/incidencias",
  requireOrdersUpdate,
  asyncRoute(async (req, res) => {
    const id = parseId(req.params.id);
    let input;
    try { input = validateProductionIssue(req.body); } catch (error) { return res.status(400).json({ error: error.message }); }
    const task = await prisma.productionTask.findUnique({ where: { id }, include: { productionOrder: true } });
    if (!task) return res.status(404).json({ error: "Tarea de producción no encontrada." });
    const issue = await prisma.$transaction(async (tx) => {
      const created = await tx.productionIssue.create({ data: { productionOrderId: task.productionOrderId, productionTaskId: id, ...input, reportedById: req.session.userId } });
      await tx.productionTask.update({
        where: { id },
        data: input.type === "REMAKE"
          ? { status: "IN_PROGRESS", remakeCount: { increment: 1 }, version: { increment: 1 }, assigneeId: req.session.userId, startedAt: new Date(), completedAt: null }
          : { status: "BLOCKED", version: { increment: 1 }, assigneeId: req.session.userId },
      });
      await tx.orderEvent.create({ data: { orderId: task.productionOrder.orderId, type: "PRODUCTION_ISSUE_REPORTED", actorUserId: req.session.userId, metadata: { issueId: created.id, taskId: id, type: input.type, priceAdjustment: input.priceAdjustment } } });
      await recordAudit(tx, req, { action: "PRODUCTION_ISSUE_REPORTED", entityType: "ProductionIssue", entityId: created.id, metadata: { taskId: id, type: input.type } });
      return created;
    });
    res.status(201).json({ id: issue.id, success: true });
  }),
);

app.post(
  "/api/admin/produccion/incidencias/:id/resolver",
  requireOrdersUpdate,
  asyncRoute(async (req, res) => {
    const id = parseId(req.params.id);
    const issue = await prisma.productionIssue.findUnique({ where: { id }, include: { productionOrder: true } });
    if (!issue) return res.status(404).json({ error: "Incidencia no encontrada." });
    if (issue.status !== "OPEN") return res.status(409).json({ error: "La incidencia ya fue resuelta o cancelada." });
    await prisma.$transaction(async (tx) => {
      await tx.productionIssue.update({ where: { id }, data: { status: "RESOLVED", resolvedById: req.session.userId, resolvedAt: new Date() } });
      if (issue.productionTaskId) {
        const openIssues = await tx.productionIssue.count({ where: { productionTaskId: issue.productionTaskId, status: "OPEN", id: { not: id } } });
        if (!openIssues) await tx.productionTask.updateMany({ where: { id: issue.productionTaskId, status: "BLOCKED" }, data: { status: "QUEUED", version: { increment: 1 }, assigneeId: null } });
      }
      await tx.orderEvent.create({ data: { orderId: issue.productionOrder.orderId, type: "PRODUCTION_ISSUE_RESOLVED", actorUserId: req.session.userId, metadata: { issueId: id, taskId: issue.productionTaskId } } });
      await recordAudit(tx, req, { action: "PRODUCTION_ISSUE_RESOLVED", entityType: "ProductionIssue", entityId: id });
    });
    res.json({ success: true });
  }),
);

app.put(
  "/api/admin/pedidos/:id/estado",
  requireOrdersUpdate,
  asyncRoute(async (req, res) => {
    const id = parseId(req.params.id);
    const statusInput = String(req.body.estado || "").trim();
    const requested = normalizeOrderStatus(statusInput);
    if (!requested) return res.status(400).json({ error: "Estado no válido." });
    let order = await prisma.order.findUnique({ where: { id }, include: orderInclude });
    if (!order) return res.status(404).json({ error: "Pedido no encontrado." });
    if (requested === "PREPARING" && order.production?.status !== "ACCEPTED") {
      return res.status(409).json({ error: "Acepta el pedido y crea sus tareas antes de iniciar la preparación." });
    }
    if (requested === "READY" && order.production?.status === "ACCEPTED" && !order.production.tasks.every((task) => task.status === "COMPLETED")) {
      return res.status(409).json({ error: "Todas las líneas de producción deben estar terminadas antes de marcar el pedido listo." });
    }
    if (requested === "DELIVERED" && order.fulfillmentMode === "DELIVERY" && order.deliveryAssignment?.status !== "DELIVERED") {
      return res.status(409).json({ error: "Confirma la entrega desde el flujo del repartidor." });
    }
    if (!canTransitionOrder(order.status, requested)) {
      return res.status(409).json({ error: `No se puede cambiar de ${orderStatusLabel(order.status)} a ${statusInput}.` });
    }
    if (deliveryRequiresPayment(requested) && order.payment.status !== "PAID") {
      return res.status(409).json({ error: "Registra el cobro antes de entregar el pedido." });
    }
    const expectedVersion = req.body.versionEsperada === undefined ? order.version : Number(req.body.versionEsperada);
    if (!Number.isInteger(expectedVersion) || expectedVersion !== order.version) return res.status(409).json({ error: "El pedido cambió en otra sesión. Recarga antes de actualizar." });
    if (requested === "CANCELLED") order = await refundMercadoPagoBeforeCancellation(order, req.session.userId, "Cancelación administrativa", `ADMIN-CANCEL-${id}`);
    await prisma.$transaction(async (tx) => {
      const updated = await tx.order.updateMany({ where: { id, version: expectedVersion, status: order.status }, data: { status: requested, version: { increment: 1 } } });
      if (!updated.count) throw Object.assign(new Error("El pedido cambió en otra sesión. Recarga antes de actualizar."), { status: 409 });
      if (requested === "CANCELLED") {
        await restoreOrderStock(tx, order);
        await settleOrderIngredients(tx, { orderId: id, actorUserId: req.session.userId, action: "RELEASE" });
        await reverseOrderPromotions(tx, id);
        await releaseOrderLoyalty(tx, id, req.session.userId);
        await cancelOrderDelivery(tx, id, req.session.userId, String(req.body.motivo || "Pedido cancelado por administraciÃ³n").trim());
        await cancelOrRefundPayment(tx, order, req.session.userId, "Cancelación administrativa", `ADMIN-CANCEL-${id}`);
      }
      if (requested === "DELIVERED") {
        await settleOrderIngredients(tx, { orderId: id, actorUserId: req.session.userId, action: "CONSUME" });
        const loyaltySettings = await tx.commerceSettings.findUnique({ where: { id: 1 } });
        await settleDeliveredOrderLoyalty(tx, order, req.session.userId, loyaltySettings);
      }
      await tx.orderEvent.create({
        data: {
          orderId: id,
          type: requested === "CANCELLED" ? "ORDER_CANCELLED" : "ORDER_STATUS_CHANGED",
          fromStatus: order.status,
          toStatus: requested,
          actorUserId: req.session.userId,
          metadata: requested === "CANCELLED" ? { stockRestored: true, paymentStatus: order.payment.status === "PENDING" ? "CANCELLED" : "REFUNDED" } : undefined,
        },
      });
      await enqueueNotification(tx, { userId: order.userId, eventType: "ORDER_STATUS", idempotencyKey: `ORDER-${id}-STATUS-${requested}-${expectedVersion + 1}`, payload: { orderId: id, folio: order.folio, estado: orderStatusLabel(requested) } });
      await recordAudit(tx, req, {
        action: "ORDER_STATUS_CHANGED",
        entityType: "Order",
        entityId: id,
        metadata: { previousStatus: order.status, nextStatus: requested },
      });
    });
    const orders = await prisma.order.findMany({ include: orderInclude, orderBy: { createdAt: "asc" } });
    res.json(orders.map(orderDto));
  }),
);

app.put(
  "/api/admin/pedidos/:id/pago",
  requireCashCollection,
  asyncRoute(async (req, res) => {
    const id = parseId(req.params.id);
    const order = await prisma.order.findUnique({ where: { id }, include: { payment: { include: paymentRelationsInclude } } });
    if (!order?.payment) return res.status(404).json({ error: "Pedido o pago no encontrado." });
    if (order.payment.method !== "CASH") return res.status(400).json({ error: "El pedido no es de efectivo." });
    if (order.status === "CANCELLED") return res.status(409).json({ error: "No se puede cobrar un pedido cancelado." });
    if (order.payment.status === "PAID") {
      const orders = await prisma.order.findMany({ include: orderInclude, orderBy: { createdAt: "asc" } });
      return res.json(orders.map(orderDto));
    }
    const shift = req.body.cajaId
      ? await prisma.cashShift.findFirst({ where: { id: parseId(req.body.cajaId, "cajaId"), branchId: order.branchId || undefined, status: "OPEN" } })
      : await prisma.cashShift.findFirst({ where: { branchId: order.branchId || undefined, status: "OPEN" }, orderBy: { openedAt: "asc" } });
    if (!shift) return res.status(409).json({ error: "Abre un turno de caja antes de confirmar un cobro en efectivo." });
    const expectedVersion = req.body.versionEsperada === undefined ? order.payment.version : Number(req.body.versionEsperada);
    if (!Number.isInteger(expectedVersion) || expectedVersion !== order.payment.version) return res.status(409).json({ error: "El pago cambió en otra sesión. Recarga antes de cobrar." });
    await prisma.$transaction(async (tx) => {
      const updated = await tx.payment.updateMany({ where: { id: order.payment.id, version: expectedVersion, status: "PENDING" }, data: { status: "PAID", paidAt: new Date(), version: { increment: 1 } } });
      if (!updated.count) throw Object.assign(new Error("El pago cambió en otra sesión. Recarga antes de cobrar."), { status: 409 });
      const shiftUpdated = await tx.cashShift.updateMany({ where: { id: shift.id, status: "OPEN", version: shift.version }, data: { version: { increment: 1 } } });
      if (!shiftUpdated.count) throw Object.assign(new Error("El turno de caja cambió o fue cerrado. Recarga antes de cobrar."), { status: 409 });
      const attempt = order.payment.attempts.find((entry) => entry.status === "CREATED") || await tx.paymentAttempt.create({
        data: { paymentId: order.payment.id, idempotencyKey: `CASH-${id}`, provider: "INTERNAL_CASH", status: "CREATED", amount: order.payment.amount, currency: order.currency },
      });
      await tx.paymentAttempt.update({ where: { id: attempt.id }, data: { status: "SUCCEEDED", completedAt: new Date(), providerReference: `CASH-${randomUUID()}` } });
      await tx.paymentEvent.create({ data: { paymentId: order.payment.id, attemptId: attempt.id, type: "CASH_PAYMENT_COLLECTED", payload: { amount: Number(order.payment.amount), actorUserId: req.session.userId } } });
      await tx.cashMovement.create({
        data: { cashShiftId: shift.id, type: "CASH_SALE", amount: order.payment.amount, orderId: id, paymentId: order.payment.id, actorUserId: req.session.userId, idempotencyKey: `CASH-SALE-${order.payment.id}`, reason: `Cobro del pedido ${id}` },
      });
      await tx.orderEvent.create({
        data: {
          orderId: id,
          type: "CASH_PAYMENT_COLLECTED",
          actorUserId: req.session.userId,
          metadata: { paymentId: order.payment.id, amount: Number(order.payment.amount), cashShiftId: shift.id },
        },
      });
      await recordAudit(tx, req, {
        action: "CASH_PAYMENT_COLLECTED",
        entityType: "Payment",
        entityId: order.payment.id,
        metadata: { orderId: id, amount: Number(order.payment.amount), cashShiftId: shift.id },
      });
    });
    const orders = await prisma.order.findMany({ include: orderInclude, orderBy: { createdAt: "asc" } });
    res.json(orders.map(orderDto));
  }),
);

app.post(
  "/api/admin/pedidos/:id/reembolsos",
  requirePaymentsRefund,
  asyncRoute(async (req, res) => {
    const id = parseId(req.params.id);
    const reason = String(req.body.motivo || "").trim();
    if (reason.length < 5 || reason.length > 500) return res.status(400).json({ error: "El motivo debe tener entre 5 y 500 caracteres." });
    const key = String(req.get("Idempotency-Key") || req.body.claveIdempotencia || "").trim();
    if (key.length < 8 || key.length > 100 || !/^[A-Za-z0-9._:-]+$/.test(key)) return res.status(400).json({ error: "La clave de idempotencia no es válida." });
    const order = await prisma.order.findUnique({ where: { id }, include: orderInclude });
    if (!order?.payment) return res.status(404).json({ error: "Pedido o pago no encontrado." });
    const amount = req.body.monto === undefined ? Number(order.payment.amount) - Number(order.payment.refundedAmount) : Number(req.body.monto);
    const existing = await prisma.refund.findUnique({ where: { paymentId_idempotencyKey: { paymentId: order.payment.id, idempotencyKey: key } } });
    if (existing) {
      if (Number(existing.amount) !== Number(amount) || existing.reason !== reason) return res.status(409).json({ error: "La clave de idempotencia ya fue usada con otro reembolso." });
      if (existing.status === "PENDING") return res.status(409).json({ error: "El reembolso todavía está siendo procesado." });
      if (existing.status === "SUCCEEDED") {
        const refreshed = await prisma.order.findUnique({ where: { id }, include: orderInclude });
        return res.json(orderDto(refreshed));
      }
    }
    if (order.payment.provider === "MERCADO_PAGO") {
      await refundMercadoPagoOrder(order, { actorUserId: req.session.userId, amount, reason, idempotencyKey: key });
      const refund = await prisma.refund.findUnique({ where: { paymentId_idempotencyKey: { paymentId: order.payment.id, idempotencyKey: key } } });
      await recordAudit(prisma, req, { action: "PAYMENT_REFUNDED", entityType: "Refund", entityId: refund.id, metadata: { orderId: id, paymentId: order.payment.id, amount, reason, provider: "MERCADO_PAGO" } });
    } else {
      await prisma.$transaction(async (tx) => {
        const refund = await createSucceededRefund(tx, { order, actorUserId: req.session.userId, amount, reason, idempotencyKey: key });
        await recordAudit(tx, req, { action: "PAYMENT_REFUNDED", entityType: "Refund", entityId: refund.id, metadata: { orderId: id, paymentId: order.payment.id, amount: Number(refund.amount), reason } });
      });
    }
    const refreshed = await prisma.order.findUnique({ where: { id }, include: orderInclude });
    res.json(orderDto(refreshed));
  }),
);

app.get("/api/usuarios/notificaciones/preferencias", requireRegisteredUser, asyncRoute(async (req, res) => {
  const preference = await prisma.notificationPreference.upsert({ where: { userId: req.session.userId }, update: {}, create: { userId: req.session.userId } });
  res.json({ enAplicacion: preference.inAppEnabled, correo: preference.emailEnabled, pedidos: preference.orderUpdates, entregas: preference.deliveryUpdates, soporte: preference.supportUpdates, marketing: preference.marketing });
}));

app.put("/api/usuarios/notificaciones/preferencias", requireRegisteredUser, asyncRoute(async (req, res) => {
  const preference = await prisma.notificationPreference.upsert({ where: { userId: req.session.userId }, update: { inAppEnabled: req.body.enAplicacion !== false, emailEnabled: req.body.correo !== false, orderUpdates: req.body.pedidos !== false, deliveryUpdates: req.body.entregas !== false, supportUpdates: req.body.soporte !== false, marketing: Boolean(req.body.marketing) }, create: { userId: req.session.userId, inAppEnabled: req.body.enAplicacion !== false, emailEnabled: req.body.correo !== false, orderUpdates: req.body.pedidos !== false, deliveryUpdates: req.body.entregas !== false, supportUpdates: req.body.soporte !== false, marketing: Boolean(req.body.marketing) } });
  res.json({ enAplicacion: preference.inAppEnabled, correo: preference.emailEnabled, pedidos: preference.orderUpdates, entregas: preference.deliveryUpdates, soporte: preference.supportUpdates, marketing: preference.marketing });
}));

app.get("/api/usuarios/notificaciones", requireRegisteredUser, noStore, asyncRoute(async (req, res) => {
  await processNotificationQueue(prisma, { limit: 50 });
  const notifications = await prisma.notificationDelivery.findMany({ where: { userId: req.session.userId, channel: "IN_APP", status: "SENT" }, orderBy: { createdAt: "desc" }, take: 100 });
  res.json(notifications.map((entry) => ({ id: entry.id, tipo: entry.eventType, asunto: entry.subject, mensaje: entry.body, datos: entry.payload, leida: Boolean(entry.readAt), fecha: entry.createdAt.toISOString() })));
}));

app.post("/api/usuarios/notificaciones/:id/leer", requireRegisteredUser, asyncRoute(async (req, res) => {
  const id = parseId(req.params.id); const updated = await prisma.notificationDelivery.updateMany({ where: { id, userId: req.session.userId, channel: "IN_APP", status: "SENT" }, data: { readAt: new Date() } });
  if (!updated.count) return res.status(404).json({ error: "NotificaciÃ³n no encontrada." }); res.json({ success: true });
}));

app.get("/api/admin/notificaciones", requireNotificationsManage, asyncRoute(async (_req, res) => {
  const [templates, deliveries] = await Promise.all([prisma.notificationTemplate.findMany({ orderBy: [{ eventType: "asc" }, { channel: "asc" }] }), prisma.notificationDelivery.findMany({ orderBy: { createdAt: "desc" }, take: 200 })]);
  res.json({ transporteCorreo: { modo: emailTransport.mode, configurado: emailTransport.configured }, plantillas: templates.map((entry) => ({ id: entry.id, codigo: entry.code, evento: entry.eventType, canal: entry.channel, asunto: entry.subjectTemplate, cuerpo: entry.bodyTemplate, activa: entry.active, version: entry.version })), cola: deliveries.map((entry) => ({ id: entry.id, usuarioId: entry.userId, evento: entry.eventType, canal: entry.channel, estado: entry.status, intentos: entry.attempts, maximoIntentos: entry.maxAttempts, siguienteIntento: entry.nextAttemptAt.toISOString(), referenciaProveedor: entry.providerReference, error: entry.lastError, fecha: entry.createdAt.toISOString() })) });
}));

app.put("/api/admin/notificaciones/plantillas/:id", requireNotificationsManage, asyncRoute(async (req, res) => {
  const id = parseId(req.params.id), subject = req.body.asunto === null ? null : String(req.body.asunto || "").trim(), body = String(req.body.cuerpo || "").trim();
  if (!body || body.length > 10000 || (subject && subject.length > 255)) return res.status(400).json({ error: "La plantilla no es vÃ¡lida." });
  await prisma.$transaction(async (tx) => { await tx.notificationTemplate.update({ where: { id }, data: { subjectTemplate: subject || null, bodyTemplate: body, active: req.body.activa !== false, version: { increment: 1 } } }); await recordAudit(tx, req, { action: "NOTIFICATION_TEMPLATE_UPDATED", entityType: "NotificationTemplate", entityId: id }); }); res.json({ success: true });
}));

app.post("/api/admin/notificaciones/procesar", requireNotificationsManage, asyncRoute(async (req, res) => {
  const result = await processNotificationQueue(prisma, { limit: Number(req.body.limite || 100) });
  await recordAudit(prisma, req, { action: "NOTIFICATION_QUEUE_PROCESSED", entityType: "NotificationDelivery", metadata: result });
  res.json({ procesadas: result.processed, enviadas: result.sent, fallidas: result.failed, recuperadas: result.recovered });
}));

app.get("/api/soporte/tickets", requireRegisteredUser, asyncRoute(async (req, res) => {
  const tickets = await prisma.supportTicket.findMany({ where: { userId: req.session.userId }, include: supportTicketInclude, orderBy: { createdAt: "desc" } });
  res.json(tickets.map((ticket) => supportTicketDto(ticket)));
}));

app.post("/api/soporte/tickets", requireRegisteredUser, asyncRoute(async (req, res) => {
  const type = String(req.body.tipo || "GENERAL").toUpperCase(), subject = String(req.body.asunto || "").trim(), description = String(req.body.descripcion || "").trim();
  if (!new Set(["GENERAL", "ORDER_ISSUE", "PAYMENT", "DELIVERY", "PRODUCT_QUALITY", "ACCOUNT"]).has(type) || subject.length < 5 || subject.length > 180 || description.length < 10 || description.length > 5000) return res.status(400).json({ error: "Tipo, asunto o descripciÃ³n del ticket no vÃ¡lidos." });
  const orderId = req.body.pedidoId ? parseId(req.body.pedidoId, "pedidoId") : null;
  const order = orderId ? await prisma.order.findFirst({ where: { id: orderId, userId: req.session.userId } }) : null;
  if (orderId && !order) return res.status(404).json({ error: "Pedido no encontrado." });
  const priority = defaultSupportPriority(type), createdAt = new Date();
  const ticket = await prisma.supportTicket.create({ data: { folio: supportFolio(), userId: req.session.userId, orderId, branchId: order?.branchId || null, type, priority, subject, description, slaDueAt: supportSlaDueAt(priority, createdAt), createdAt }, include: supportTicketInclude });
  res.status(201).json(supportTicketDto(ticket));
}));

app.post("/api/soporte/tickets/:id/mensajes", requireRegisteredUser, asyncRoute(async (req, res) => {
  const id = parseId(req.params.id), body = String(req.body.mensaje || "").trim();
  if (body.length < 1 || body.length > 5000) return res.status(400).json({ error: "El mensaje no es vÃ¡lido." });
  const ticket = await prisma.supportTicket.findFirst({ where: { id, userId: req.session.userId } });
  if (!ticket) return res.status(404).json({ error: "Ticket no encontrado." });
  if (ticket.status === "CLOSED") return res.status(409).json({ error: "El ticket estÃ¡ cerrado." });
  await prisma.$transaction(async (tx) => { await tx.supportMessage.create({ data: { ticketId: id, authorId: req.session.userId, visibility: "PUBLIC", body } }); await tx.supportTicket.update({ where: { id }, data: { status: ticket.status === "WAITING_CUSTOMER" ? "IN_PROGRESS" : ticket.status } }); });
  const updated = await prisma.supportTicket.findUnique({ where: { id }, include: supportTicketInclude });
  res.json(supportTicketDto(updated));
}));

app.get("/api/admin/soporte/tickets", requireSupportManage, asyncRoute(async (req, res) => {
  const where = {};
  if (req.query.estado) where.status = String(req.query.estado).toUpperCase();
  if (req.query.prioridad) where.priority = String(req.query.prioridad).toUpperCase();
  const tickets = await prisma.supportTicket.findMany({ where, include: supportTicketInclude, orderBy: [{ slaDueAt: "asc" }, { createdAt: "asc" }], take: 300 });
  res.json(tickets.map((ticket) => supportTicketDto(ticket, true)));
}));

app.put("/api/admin/soporte/tickets/:id", requireSupportManage, asyncRoute(async (req, res) => {
  const id = parseId(req.params.id), ticket = await prisma.supportTicket.findUnique({ where: { id } });
  if (!ticket) return res.status(404).json({ error: "Ticket no encontrado." });
  const status = req.body.estado ? String(req.body.estado).toUpperCase() : ticket.status, priority = req.body.prioridad ? String(req.body.prioridad).toUpperCase() : ticket.priority;
  if (!new Set(["OPEN", "IN_PROGRESS", "WAITING_CUSTOMER", "RESOLVED", "CLOSED"]).has(status) || !new Set(["LOW", "NORMAL", "HIGH", "URGENT"]).has(priority)) return res.status(400).json({ error: "Estado o prioridad no vÃ¡lidos." });
  const assignedToId = req.body.asignadoAId ? parseId(req.body.asignadoAId, "asignadoAId") : req.session.userId;
  const assignee = await prisma.user.findFirst({ where: { id: assignedToId, active: true } });
  if (!assignee || !hasCapability(assignee.role, CAPABILITIES.SUPPORT_MANAGE)) return res.status(400).json({ error: "Responsable de soporte no vÃ¡lido." });
  await prisma.$transaction(async (tx) => {
    await tx.supportTicket.update({ where: { id }, data: { status, priority, assignedToId, slaDueAt: priority !== ticket.priority ? supportSlaDueAt(priority, ticket.createdAt) : ticket.slaDueAt, resolvedAt: status === "RESOLVED" ? new Date() : ticket.resolvedAt, closedAt: status === "CLOSED" ? new Date() : null } });
    await recordAudit(tx, req, { action: "SUPPORT_TICKET_UPDATED", entityType: "SupportTicket", entityId: id, metadata: { previousStatus: ticket.status, status, priority, assignedToId } });
  });
  const updated = await prisma.supportTicket.findUnique({ where: { id }, include: supportTicketInclude });
  res.json(supportTicketDto(updated, true));
}));

app.post("/api/admin/soporte/tickets/:id/mensajes", requireSupportManage, asyncRoute(async (req, res) => {
  const id = parseId(req.params.id), body = String(req.body.mensaje || "").trim(), visibility = req.body.interna ? "INTERNAL" : "PUBLIC";
  if (body.length < 1 || body.length > 5000) return res.status(400).json({ error: "El mensaje no es vÃ¡lido." });
  const ticket = await prisma.supportTicket.findUnique({ where: { id } });
  if (!ticket) return res.status(404).json({ error: "Ticket no encontrado." });
  await prisma.$transaction(async (tx) => {
    const message = await tx.supportMessage.create({ data: { ticketId: id, authorId: req.session.userId, visibility, body } });
    await tx.supportTicket.update({ where: { id }, data: { status: visibility === "PUBLIC" ? "WAITING_CUSTOMER" : undefined, assignedToId: req.session.userId } });
    if (visibility === "PUBLIC") await enqueueNotification(tx, { userId: ticket.userId, eventType: "SUPPORT_REPLY", idempotencyKey: `SUPPORT-${id}-REPLY-${message.id}`, payload: { ticket: ticket.folio, ticketId: id } });
    await recordAudit(tx, req, { action: "SUPPORT_MESSAGE_CREATED", entityType: "SupportTicket", entityId: id, metadata: { visibility } });
  });
  const updated = await prisma.supportTicket.findUnique({ where: { id }, include: supportTicketInclude });
  res.json(supportTicketDto(updated, true));
}));

app.get(
  "/api/admin/sugerencias",
  requireSuggestionsManage,
  asyncRoute(async (_req, res) => {
    const suggestions = await prisma.customerSuggestion.findMany({
      where: { status: { not: "ARCHIVED" } },
      orderBy: { createdAt: "desc" },
    });
    res.json(suggestions.map(suggestionDto));
  }),
);

app.put(
  "/api/admin/sugerencias/:id/estado",
  requireSuggestionsManage,
  asyncRoute(async (req, res) => {
    const allowed = new Set(["NEW", "IN_REVIEW", "RESOLVED", "DISMISSED", "ARCHIVED"]);
    if (!allowed.has(req.body.estado)) return res.status(400).json({ error: "Estado no válido." });
    const id = parseId(req.params.id);
    await prisma.$transaction(async (tx) => {
      const current = await tx.customerSuggestion.findUnique({ where: { id } });
      if (!current) {
        const error = new Error("Sugerencia no encontrada.");
        error.status = 404;
        throw error;
      }
      await tx.customerSuggestion.update({ where: { id }, data: { status: req.body.estado } });
      await recordAudit(tx, req, {
        action: "SUGGESTION_STATUS_CHANGED",
        entityType: "CustomerSuggestion",
        entityId: id,
        metadata: { previousStatus: current.status, nextStatus: req.body.estado },
      });
    });
    const suggestions = await prisma.customerSuggestion.findMany({ where: { status: { not: "ARCHIVED" } } });
    res.json(suggestions.map(suggestionDto));
  }),
);

app.delete(
  "/api/admin/sugerencias/:id",
  requireSuggestionsManage,
  asyncRoute(async (req, res) => {
    const id = parseId(req.params.id);
    await prisma.$transaction(async (tx) => {
      await tx.customerSuggestion.update({ where: { id }, data: { status: "ARCHIVED" } });
      await recordAudit(tx, req, {
        action: "SUGGESTION_ARCHIVED",
        entityType: "CustomerSuggestion",
        entityId: id,
      });
    });
    const suggestions = await prisma.customerSuggestion.findMany({
      where: { status: { not: "ARCHIVED" } },
      orderBy: { createdAt: "desc" },
    });
    res.json(suggestions.map(suggestionDto));
  }),
);

app.post(
  "/api/productos",
  requireProductsManage,
  productImageUpload,
  asyncRoute(async (req, res) => {
    const { nombre, descripcion, precio, categoria, destacado, descuento, stock } = req.body;
    if (!nombre || precio === undefined || stock === undefined || !categoria) {
      return res.status(400).json({ error: "Nombre, precio, stock y categoría son obligatorios." });
    }
    const numericPrice = Number(precio);
    const numericStock = Number(stock);
    const numericDiscount = Number(descuento || 0);
    if (!Number.isFinite(numericPrice) || numericPrice < 0) return res.status(400).json({ error: "El precio no es válido." });
    if (!Number.isInteger(numericStock) || numericStock < 0) return res.status(400).json({ error: "El stock debe ser un entero mayor o igual a cero." });
    if (!Number.isInteger(numericDiscount) || numericDiscount < 0 || numericDiscount > 100) {
      return res.status(400).json({ error: "El descuento debe estar entre 0 y 100." });
    }
    const suggestionIds = parseIdList(req.body.sugerencias);
    const extraIds = parseIdList(req.body.extrasPermitidos);
    await prisma.$transaction(async (tx) => {
      const categoryEntity = await tx.category.upsert({
        where: { slug: slugifyCategory(categoria) },
        update: { name: categoria, active: true },
        create: { slug: slugifyCategory(categoria), name: categoria },
      });
      const product = await tx.product.create({
        data: {
        name: nombre,
        description: descripcion || "",
        price: numericPrice,
        image: req.file ? `img/productos/${req.file.filename}` : "img/default.svg",
        category: categoria,
        categoryId: categoryEntity.id,
        featuredManual: destacado === "true" || destacado === true,
        discountPercent: numericDiscount,
        stock: numericStock,
        suggestionsFrom: { create: suggestionIds.map((suggestedId, position) => ({ suggestedId, position })) },
        },
      });
      await syncDefaultAddonGroup(tx, { productId: product.id, productName: product.name, extraIds });
      const branches = await tx.branch.findMany({ where: { active: true }, select: { id: true } });
      if (branches.length) {
        await tx.branchProductOffer.createMany({
          data: branches.flatMap((branch) => ["WEB", "COUNTER", "DELIVERY"].map((channel) => ({
            branchId: branch.id,
            productId: product.id,
            channel,
            active: true,
            stock: numericStock,
          }))),
        });
        for (const branch of branches) {
          await tx.categoryBranchRule.upsert({
            where: { branchId_categoryId: { branchId: branch.id, categoryId: categoryEntity.id } },
            update: { active: true },
            create: { branchId: branch.id, categoryId: categoryEntity.id, active: true },
          });
        }
      }
      await recordAudit(tx, req, {
        action: "PRODUCT_CREATED",
        entityType: "Product",
        entityId: product.id,
        metadata: { name: product.name, category: product.category },
      });
    });
    await refreshAutomaticFeatured();
    res.status(201).json(await getCatalog(req.session.userId));
  }),
);

app.put(
  "/api/productos/:id",
  requireProductsManage,
  productImageUpload,
  asyncRoute(async (req, res) => {
    const id = parseId(req.params.id);
    const current = await prisma.product.findUnique({ where: { id } });
    if (!current) return res.status(404).json({ error: "Producto no encontrado." });
    let image = current.image;
    if (req.file) image = `img/productos/${req.file.filename}`;
    else if (req.body.imagenExistente !== undefined && /^(img\/|\/img\/)/.test(req.body.imagenExistente)) image = req.body.imagenExistente;

    const data = { image };
    if (req.body.nombre !== undefined) data.name = req.body.nombre;
    if (req.body.descripcion !== undefined) data.description = req.body.descripcion;
    if (req.body.precio !== undefined) {
      const price = Number(req.body.precio);
      if (!Number.isFinite(price) || price < 0) return res.status(400).json({ error: "El precio no es válido." });
      data.price = price;
    }
    if (req.body.categoria !== undefined) data.category = req.body.categoria;
    if (req.body.destacado !== undefined) data.featuredManual = req.body.destacado === "true" || req.body.destacado === true;
    if (req.body.descuento !== undefined) {
      const discount = Number(req.body.descuento || 0);
      if (!Number.isInteger(discount) || discount < 0 || discount > 100) {
        return res.status(400).json({ error: "El descuento debe estar entre 0 y 100." });
      }
      data.discountPercent = discount;
    }
    if (req.body.stock !== undefined) {
      const stock = Number(req.body.stock || 0);
      if (!Number.isInteger(stock) || stock < 0) return res.status(400).json({ error: "El stock debe ser un entero mayor o igual a cero." });
      data.stock = stock;
    }
    if (req.body.sugerencias !== undefined) {
      const ids = parseIdList(req.body.sugerencias);
      data.suggestionsFrom = {
        deleteMany: {},
        create: ids.map((suggestedId, position) => ({ suggestedId, position })),
      };
    }
    const requestedExtraIds = req.body.extrasPermitidos === undefined ? null : parseIdList(req.body.extrasPermitidos);
    await prisma.$transaction(async (tx) => {
      if (req.body.categoria !== undefined) {
        const categoryEntity = await tx.category.upsert({
          where: { slug: slugifyCategory(req.body.categoria) },
          update: { name: req.body.categoria, active: true },
          create: { slug: slugifyCategory(req.body.categoria), name: req.body.categoria },
        });
        data.categoryId = categoryEntity.id;
      }
      const updatedProduct = await tx.product.update({ where: { id }, data });
      if (requestedExtraIds) {
        await syncDefaultAddonGroup(tx, {
          productId: id,
          productName: updatedProduct.name,
          extraIds: requestedExtraIds,
        });
      }
      if (data.stock !== undefined) {
        await tx.branchProductOffer.updateMany({ where: { productId: id }, data: { stock: data.stock } });
      }
      await recordAudit(tx, req, {
        action: "PRODUCT_UPDATED",
        entityType: "Product",
        entityId: id,
        metadata: { fields: Object.keys(data) },
      });
    });
    if (req.file && current.image?.startsWith("img/productos/")) {
      const oldFile = path.join(__dirname, "public", current.image);
      const resolvedUploadDir = path.resolve(uploadDir);
      const resolvedOldFile = path.resolve(oldFile);
      if (resolvedOldFile.startsWith(`${resolvedUploadDir}${path.sep}`) && fs.existsSync(resolvedOldFile)) fs.unlinkSync(resolvedOldFile);
    }
    await refreshAutomaticFeatured();
    res.json(await getCatalog(req.session.userId));
  }),
);

app.delete(
  "/api/productos/:id",
  requireProductsManage,
  asyncRoute(async (req, res) => {
    const id = parseId(req.params.id);
    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: "Producto no encontrado." });
    await prisma.$transaction(async (tx) => {
      await tx.product.update({ where: { id }, data: { active: false, archivedAt: new Date(), featuredAutomatic: false } });
      await recordAudit(tx, req, {
        action: "PRODUCT_ARCHIVED",
        entityType: "Product",
        entityId: id,
        metadata: { name: existing.name },
      });
    });
    res.json(await getCatalog(req.session.userId));
  }),
);

app.get(
  "/api/admin/inventario/ingredientes",
  requireInventoryUpdate,
  asyncRoute(async (req, res) => {
    const branchId = parseId(req.query.sucursalId, "sucursalId");
    const [units, ingredients] = await Promise.all([
      prisma.measurementUnit.findMany({ where: { active: true }, orderBy: [{ dimension: "asc" }, { baseFactor: "asc" }] }),
      prisma.ingredient.findMany({ include: { stockUnit: true, lots: { where: { branchId }, orderBy: [{ expiresAt: "asc" }, { id: "asc" }] }, recipeComponents: { select: { recipeVersionId: true } } }, orderBy: { name: "asc" } }),
    ]);
    res.json({
      unidades: units.map((unit) => ({ id: unit.id, codigo: unit.code, nombre: unit.name, simbolo: unit.symbol, dimension: unit.dimension, factorBase: Number(unit.baseFactor) })),
      ingredientes: ingredients.map((ingredient) => {
        const onHand = ingredient.lots.reduce((sum, lot) => sum + Number(lot.quantityOnHand), 0);
        const reserved = ingredient.lots.reduce((sum, lot) => sum + Number(lot.reservedQuantity), 0);
        return { id: ingredient.id, sku: ingredient.sku, nombre: ingredient.name, unidad: { id: ingredient.stockUnit.id, codigo: ingredient.stockUnit.code, simbolo: ingredient.stockUnit.symbol }, costoBase: Number(ingredient.baseCost), minimo: Number(ingredient.minimumStock), puntoReorden: Number(ingredient.reorderPoint), vidaUtilDias: ingredient.shelfLifeDays, notasAlergenos: ingredient.allergenNotes || "", activo: ingredient.active, existencia: Number(onHand.toFixed(4)), reservado: Number(reserved.toFixed(4)), disponible: Number((onHand - reserved).toFixed(4)), bajoMinimo: onHand - reserved <= Number(ingredient.reorderPoint), recetas: new Set(ingredient.recipeComponents.map((entry) => entry.recipeVersionId)).size, lotes: ingredient.lots.map((lot) => ({ id: lot.id, codigo: lot.lotCode, estado: lot.status, recibidoEn: lot.receivedAt.toISOString(), caducaEn: lot.expiresAt?.toISOString() || null, existencia: Number(lot.quantityOnHand), reservado: Number(lot.reservedQuantity), disponible: lotAvailableQuantity(lot), costoUnitario: Number(lot.unitCost) })) };
      }),
    });
  }),
);

app.post(
  "/api/admin/inventario/ingredientes",
  requireInventoryUpdate,
  asyncRoute(async (req, res) => {
    const sku = String(req.body.sku || "").trim().toUpperCase();
    const name = String(req.body.nombre || "").trim();
    const stockUnitId = parseId(req.body.unidadId, "unidadId");
    const baseCost = Number(req.body.costoBase || 0), minimumStock = Number(req.body.minimo || 0), reorderPoint = Number(req.body.puntoReorden || 0);
    const shelfLifeDays = req.body.vidaUtilDias === null || req.body.vidaUtilDias === "" ? null : Number(req.body.vidaUtilDias);
    if (!/^[A-Z0-9_-]{2,80}$/.test(sku) || !name || name.length > 150) return res.status(400).json({ error: "SKU y nombre del ingrediente no son válidos." });
    if (![baseCost, minimumStock, reorderPoint].every((value) => Number.isFinite(value) && value >= 0) || (shelfLifeDays !== null && (!Number.isInteger(shelfLifeDays) || shelfLifeDays < 1 || shelfLifeDays > 3650))) return res.status(400).json({ error: "Los valores de costo, stock o vida útil no son válidos." });
    const unit = await prisma.measurementUnit.findFirst({ where: { id: stockUnitId, active: true } });
    if (!unit) return res.status(404).json({ error: "Unidad no encontrada." });
    const ingredient = await prisma.$transaction(async (tx) => {
      const created = await tx.ingredient.create({ data: { sku, name, stockUnitId, baseCost, minimumStock, reorderPoint, shelfLifeDays, allergenNotes: String(req.body.notasAlergenos || "").trim().slice(0, 500) || null } });
      await recordAudit(tx, req, { action: "INGREDIENT_CREATED", entityType: "Ingredient", entityId: created.id, metadata: { sku, stockUnitId } });
      return created;
    });
    res.status(201).json({ id: ingredient.id, success: true });
  }),
);

app.post(
  "/api/admin/inventario/recetas/:productId/versiones",
  requireInventoryUpdate,
  asyncRoute(async (req, res) => {
    const productId = parseId(req.params.productId, "productId");
    let components;
    try { components = validateRecipeComponents(req.body.componentes); } catch (error) { return res.status(400).json({ error: error.message }); }
    const status = String(req.body.estado || "DRAFT").toUpperCase();
    if (!new Set(["DRAFT", "ACTIVE"]).has(status)) return res.status(400).json({ error: "El estado de receta no es válido." });
    const yieldQuantity = Number(req.body.rendimiento || 1);
    if (!Number.isFinite(yieldQuantity) || yieldQuantity <= 0) return res.status(400).json({ error: "El rendimiento no es válido." });
    const [product, count] = await Promise.all([prisma.product.findUnique({ where: { id: productId } }), prisma.ingredient.count({ where: { id: { in: components.map((entry) => entry.ingredientId) }, active: true } })]);
    if (!product || count !== components.length) return res.status(404).json({ error: "Producto o ingrediente no encontrado." });
    const latest = await prisma.recipeVersion.findFirst({ where: { productId }, orderBy: { version: "desc" } });
    const recipe = await prisma.$transaction(async (tx) => {
      if (status === "ACTIVE") await tx.recipeVersion.updateMany({ where: { productId, status: "ACTIVE" }, data: { status: "ARCHIVED", effectiveTo: new Date() } });
      const created = await tx.recipeVersion.create({ data: { productId, version: (latest?.version || 0) + 1, status, yieldQuantity, effectiveFrom: status === "ACTIVE" ? new Date() : null, notes: String(req.body.notas || "").trim().slice(0, 500) || null, createdById: req.session.userId, components: { create: components } }, include: { components: true } });
      await recordAudit(tx, req, { action: "RECIPE_VERSION_CREATED", entityType: "RecipeVersion", entityId: created.id, metadata: { productId, version: created.version, status, components: components.length } });
      return created;
    });
    res.status(201).json({ id: recipe.id, version: recipe.version, estado: recipe.status, success: true });
  }),
);

app.post(
  "/api/admin/inventario/lotes",
  requireInventoryUpdate,
  asyncRoute(async (req, res) => {
    const branchId = parseId(req.body.sucursalId, "sucursalId"), ingredientId = parseId(req.body.ingredienteId, "ingredienteId");
    const lotCode = String(req.body.codigoLote || "").trim().toUpperCase();
    const quantity = Number(req.body.cantidad), unitCost = Number(req.body.costoUnitario || 0);
    const expiresAt = req.body.caducaEn ? new Date(req.body.caducaEn) : null;
    const key = String(req.get("Idempotency-Key") || req.body.claveIdempotencia || "").trim();
    if (!lotCode || lotCode.length > 100 || !Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(unitCost) || unitCost < 0 || (expiresAt && Number.isNaN(expiresAt.getTime())) || key.length < 8) return res.status(400).json({ error: "Los datos del lote o su clave idempotente no son válidos." });
    const previous = await prisma.inventoryMovement.findUnique({ where: { branchId_idempotencyKey: { branchId, idempotencyKey: key } } });
    if (previous) return res.json({ id: previous.lotId, success: true, repetido: true });
    const lot = await prisma.$transaction(async (tx) => {
      const created = await tx.inventoryLot.create({ data: { branchId, ingredientId, lotCode, quantityOnHand: quantity, unitCost, expiresAt } });
      await tx.inventoryMovement.create({ data: { branchId, ingredientId, lotId: created.id, type: "PURCHASE_RECEIPT", quantityDelta: quantity, unitCost, referenceType: "MANUAL_RECEIPT", referenceId: lotCode, idempotencyKey: key, actorUserId: req.session.userId, reason: String(req.body.motivo || "Recepción manual de lote").trim().slice(0, 500) } });
      await recordAudit(tx, req, { action: "INVENTORY_LOT_RECEIVED", entityType: "InventoryLot", entityId: created.id, metadata: { branchId, ingredientId, quantity, unitCost } });
      return created;
    });
    res.status(201).json({ id: lot.id, success: true });
  }),
);

app.post(
  "/api/admin/inventario/lotes/:id/movimientos",
  requireInventoryUpdate,
  asyncRoute(async (req, res) => {
    const id = parseId(req.params.id);
    const type = String(req.body.tipo || "").toUpperCase();
    if (!new Set(["WASTE", "ADJUSTMENT", "COUNT"]).has(type)) return res.status(400).json({ error: "Tipo de movimiento manual no válido." });
    const inputQuantity = Number(req.body.cantidad);
    const reason = String(req.body.motivo || "").trim();
    const key = String(req.get("Idempotency-Key") || req.body.claveIdempotencia || "").trim();
    if (!Number.isFinite(inputQuantity) || (type !== "COUNT" && inputQuantity === 0) || reason.length < 5 || reason.length > 500 || key.length < 8) return res.status(400).json({ error: "Cantidad, motivo o clave idempotente no válidos." });
    const lot = await prisma.inventoryLot.findUnique({ where: { id } });
    if (!lot) return res.status(404).json({ error: "Lote no encontrado." });
    const existing = await prisma.inventoryMovement.findUnique({ where: { branchId_idempotencyKey: { branchId: lot.branchId, idempotencyKey: key } } });
    if (existing) return res.json({ success: true, repetido: true });
    const quantityDelta = type === "WASTE" ? -Math.abs(inputQuantity) : type === "COUNT" ? Number((inputQuantity - Number(lot.quantityOnHand)).toFixed(4)) : inputQuantity;
    let next;
    try { next = applyInventoryDelta(lot, { quantityDelta }); } catch (error) { return res.status(409).json({ error: error.message }); }
    const result = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM inventory_lots WHERE id = ${id} FOR UPDATE`;
      const current = await tx.inventoryLot.findUnique({ where: { id } });
      const lockedNext = applyInventoryDelta(current, { quantityDelta });
      await tx.inventoryLot.update({ where: { id }, data: { quantityOnHand: lockedNext.quantityOnHand, status: lockedNext.quantityOnHand === 0 ? "DEPLETED" : current.status === "DEPLETED" ? "ACTIVE" : current.status } });
      await tx.inventoryMovement.create({ data: { branchId: lot.branchId, ingredientId: lot.ingredientId, lotId: id, type, quantityDelta, idempotencyKey: key, actorUserId: req.session.userId, reason } });
      await recordAudit(tx, req, { action: "INVENTORY_MOVEMENT_CREATED", entityType: "InventoryLot", entityId: id, metadata: { type, quantityDelta, resultingQuantity: lockedNext.quantityOnHand } });
      return lockedNext;
    });
    res.json({ success: true, existencia: result.quantityOnHand });
  }),
);

app.get(
  "/api/admin/inventario/kardex",
  requireInventoryUpdate,
  asyncRoute(async (req, res) => {
    const branchId = parseId(req.query.sucursalId, "sucursalId");
    const ingredientId = req.query.ingredienteId ? parseId(req.query.ingredienteId, "ingredienteId") : undefined;
    const movements = await prisma.inventoryMovement.findMany({ where: { branchId, ingredientId }, include: { ingredient: { include: { stockUnit: true } }, lot: true, actor: { select: { id: true, name: true } } }, orderBy: [{ createdAt: "desc" }, { id: "desc" }], take: Math.min(500, Math.max(1, Number(req.query.limite || 100))) });
    res.json(movements.map((movement) => ({ id: movement.id, ingredienteId: movement.ingredientId, ingrediente: movement.ingredient.name, unidad: movement.ingredient.stockUnit.symbol, loteId: movement.lotId, lote: movement.lot?.lotCode || null, tipo: movement.type, cantidad: Number(movement.quantityDelta), reservado: Number(movement.reservedDelta), costoUnitario: movement.unitCost === null ? null : Number(movement.unitCost), referencia: movement.referenceType ? `${movement.referenceType}:${movement.referenceId || ""}` : null, motivo: movement.reason, actor: movement.actor.name, fecha: movement.createdAt.toISOString() })));
  }),
);

const inventoryTransferInclude = {
  sourceBranch: { select: { id: true, code: true, name: true } },
  destinationBranch: { select: { id: true, code: true, name: true } },
  createdBy: { select: { id: true, name: true } },
  receivedBy: { select: { id: true, name: true } },
  lines: { include: { ingredient: { include: { stockUnit: true } }, sourceLot: true }, orderBy: { id: "asc" } },
};

function inventoryTransferDto(transfer) {
  return { id: transfer.id, folio: transfer.folio, estado: transfer.status, origen: { id: transfer.sourceBranch.id, codigo: transfer.sourceBranch.code, nombre: transfer.sourceBranch.name }, destino: { id: transfer.destinationBranch.id, codigo: transfer.destinationBranch.code, nombre: transfer.destinationBranch.name }, motivo: transfer.reason, notas: transfer.notes || "", creadoPor: transfer.createdBy.name, recibidoPor: transfer.receivedBy?.name || null, enviadoEn: transfer.dispatchedAt.toISOString(), recibidoEn: transfer.receivedAt?.toISOString() || null, lineas: transfer.lines.map((line) => ({ id: line.id, ingredienteId: line.ingredientId, ingrediente: line.ingredient.name, unidad: line.ingredient.stockUnit.symbol, loteOrigenId: line.sourceLotId, loteOrigen: line.sourceLot.lotCode, loteDestino: line.destinationLotCode, cantidad: Number(line.quantity), costoUnitario: Number(line.unitCost), caducaEn: line.expiresAt?.toISOString() || null })) };
}

app.get("/api/admin/inventario/transferencias", requireInventoryUpdate, asyncRoute(async (req, res) => {
  const branchId = parseId(req.query.sucursalId, "sucursalId");
  const transfers = await prisma.inventoryTransfer.findMany({ where: { OR: [{ sourceBranchId: branchId }, { destinationBranchId: branchId }] }, include: inventoryTransferInclude, orderBy: { dispatchedAt: "desc" }, take: 100 });
  res.json(transfers.map(inventoryTransferDto));
}));

app.post("/api/admin/inventario/transferencias", requireInventoryUpdate, asyncRoute(async (req, res) => {
  const sourceBranchId = parseId(req.body.sucursalOrigenId, "sucursalOrigenId"), destinationBranchId = parseId(req.body.sucursalDestinoId, "sucursalDestinoId");
  const key = String(req.get("Idempotency-Key") || req.body.claveIdempotencia || "").trim(), reason = String(req.body.motivo || "").trim();
  const rawLines = Array.isArray(req.body.lineas) ? req.body.lineas : [];
  if (sourceBranchId === destinationBranchId || key.length < 8 || key.length > 120 || reason.length < 5 || reason.length > 500 || !rawLines.length || rawLines.length > 100) return res.status(400).json({ error: "La transferencia, sus sucursales o su clave no son válidas." });
  const lines = rawLines.map((line) => ({ lotId: parseId(line.loteId, "loteId"), quantity: Number(line.cantidad) }));
  if (new Set(lines.map((line) => line.lotId)).size !== lines.length || lines.some((line) => !Number.isFinite(line.quantity) || line.quantity <= 0)) return res.status(400).json({ error: "Las líneas de transferencia no son válidas." });
  const previous = await prisma.inventoryTransfer.findUnique({ where: { dispatchKey: key }, include: inventoryTransferInclude });
  if (previous) return res.json({ ...inventoryTransferDto(previous), repetida: true });
  const transfer = await prisma.$transaction(async (tx) => {
    const branches = await tx.branch.count({ where: { id: { in: [sourceBranchId, destinationBranchId] }, active: true } });
    if (branches !== 2) throw Object.assign(new Error("Las sucursales de la transferencia deben estar activas."), { status: 404 });
    const sourceLots = [];
    for (const input of lines) {
      await tx.$queryRaw`SELECT id FROM inventory_lots WHERE id = ${input.lotId} FOR UPDATE`;
      const lot = await tx.inventoryLot.findFirst({ where: { id: input.lotId, branchId: sourceBranchId, status: "ACTIVE" } });
      if (!lot || Number(lot.quantityOnHand) - Number(lot.reservedQuantity) < input.quantity) throw Object.assign(new Error("Un lote no existe en el origen o no tiene existencia disponible."), { status: 409 });
      sourceLots.push({ ...input, lot });
    }
    const created = await tx.inventoryTransfer.create({ data: { folio: `TR-${Date.now()}-${randomUUID().slice(0, 6).toUpperCase()}`, sourceBranchId, destinationBranchId, dispatchKey: key, reason, notes: String(req.body.notas || "").trim().slice(0, 500) || null, createdById: req.session.userId } });
    for (const input of sourceLots) {
      const remaining = Number(input.lot.quantityOnHand) - input.quantity;
      await tx.inventoryLot.update({ where: { id: input.lot.id }, data: { quantityOnHand: remaining, status: remaining <= 0 ? "DEPLETED" : input.lot.status } });
      const destinationLotCode = `TR${created.id}-${input.lot.lotCode}`.slice(0, 100);
      await tx.inventoryTransferLine.create({ data: { inventoryTransferId: created.id, ingredientId: input.lot.ingredientId, sourceLotId: input.lot.id, quantity: input.quantity, unitCost: input.lot.unitCost, destinationLotCode, expiresAt: input.lot.expiresAt } });
      await tx.inventoryMovement.create({ data: { branchId: sourceBranchId, ingredientId: input.lot.ingredientId, lotId: input.lot.id, type: "TRANSFER_OUT", quantityDelta: -input.quantity, unitCost: input.lot.unitCost, referenceType: "INVENTORY_TRANSFER", referenceId: String(created.id), idempotencyKey: `${key}-L${input.lot.id}`, actorUserId: req.session.userId, reason } });
    }
    await recordAudit(tx, req, { action: "INVENTORY_TRANSFER_DISPATCHED", entityType: "InventoryTransfer", entityId: created.id, metadata: { sourceBranchId, destinationBranchId, lines: lines.length } });
    return tx.inventoryTransfer.findUnique({ where: { id: created.id }, include: inventoryTransferInclude });
  });
  res.status(201).json(inventoryTransferDto(transfer));
}));

app.post("/api/admin/inventario/transferencias/:id/recibir", requireInventoryUpdate, asyncRoute(async (req, res) => {
  const id = parseId(req.params.id), key = String(req.get("Idempotency-Key") || req.body.claveIdempotencia || "").trim();
  if (key.length < 8 || key.length > 120) return res.status(400).json({ error: "La clave de recepción no es válida." });
  const transfer = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM inventory_transfers WHERE id = ${id} FOR UPDATE`;
    let current = await tx.inventoryTransfer.findUnique({ where: { id }, include: inventoryTransferInclude });
    if (!current) throw Object.assign(new Error("Transferencia no encontrada."), { status: 404 });
    if (current.status === "RECEIVED" && current.receiptKey === key) return current;
    if (current.status !== "IN_TRANSIT") throw Object.assign(new Error("La transferencia ya no puede recibirse."), { status: 409 });
    for (const line of current.lines) {
      const lotKey = { branchId_ingredientId_lotCode: { branchId: current.destinationBranchId, ingredientId: line.ingredientId, lotCode: line.destinationLotCode } };
      let lot = await tx.inventoryLot.findUnique({ where: lotKey });
      if (lot) lot = await tx.inventoryLot.update({ where: { id: lot.id }, data: { quantityOnHand: { increment: line.quantity }, unitCost: line.unitCost, expiresAt: line.expiresAt || lot.expiresAt, status: "ACTIVE" } });
      else lot = await tx.inventoryLot.create({ data: { branchId: current.destinationBranchId, ingredientId: line.ingredientId, lotCode: line.destinationLotCode, quantityOnHand: line.quantity, unitCost: line.unitCost, expiresAt: line.expiresAt } });
      await tx.inventoryMovement.create({ data: { branchId: current.destinationBranchId, ingredientId: line.ingredientId, lotId: lot.id, type: "TRANSFER_IN", quantityDelta: line.quantity, unitCost: line.unitCost, referenceType: "INVENTORY_TRANSFER", referenceId: String(id), idempotencyKey: `${key}-L${line.id}`, actorUserId: req.session.userId, reason: current.reason } });
    }
    await tx.inventoryTransfer.update({ where: { id }, data: { status: "RECEIVED", receiptKey: key, receivedById: req.session.userId, receivedAt: new Date() } });
    await recordAudit(tx, req, { action: "INVENTORY_TRANSFER_RECEIVED", entityType: "InventoryTransfer", entityId: id, metadata: { destinationBranchId: current.destinationBranchId, lines: current.lines.length } });
    current = await tx.inventoryTransfer.findUnique({ where: { id }, include: inventoryTransferInclude });
    return current;
  });
  res.json(inventoryTransferDto(transfer));
}));

const purchaseOrderInclude = {
  supplier: true,
  branch: { select: { id: true, code: true, name: true } },
  createdBy: { select: { id: true, name: true } },
  approvedBy: { select: { id: true, name: true } },
  lines: { include: { ingredient: { include: { stockUnit: true } } }, orderBy: { id: "asc" } },
  receipts: { include: { receivedBy: { select: { id: true, name: true } }, lines: { include: { lot: true } } }, orderBy: { receivedAt: "desc" } },
};

function purchaseOrderDto(order) {
  return {
    id: order.id,
    folio: order.folio,
    estado: order.status,
    sucursal: { id: order.branch.id, codigo: order.branch.code, nombre: order.branch.name },
    proveedor: { id: order.supplier.id, codigo: order.supplier.code, nombre: order.supplier.name },
    esperadoEn: order.expectedAt?.toISOString() || null,
    notas: order.notes || "",
    creadoPor: order.createdBy.name,
    creadoEn: order.createdAt.toISOString(),
    aprobadoPor: order.approvedBy?.name || null,
    aprobadoEn: order.approvedAt?.toISOString() || null,
    enviadoEn: order.sentAt?.toISOString() || null,
    lineas: order.lines.map((line) => ({ id: line.id, ingredienteId: line.ingredientId, ingrediente: line.ingredient.name, unidad: line.ingredient.stockUnit.symbol, solicitado: Number(line.orderedQuantity), recibido: Number(line.receivedQuantity), pendiente: Number((Number(line.orderedQuantity) - Number(line.receivedQuantity)).toFixed(4)), costoUnitario: Number(line.unitCost) })),
    recepciones: order.receipts.map((receipt) => ({ id: receipt.id, recibidoEn: receipt.receivedAt.toISOString(), recibidoPor: receipt.receivedBy.name, notas: receipt.notes || "", documentoProveedor: receipt.supplierDocumentRef || null, documentoUrl: receipt.documentUrl || null, lotes: receipt.lines.map((line) => { const expected = order.lines.find((orderLine) => orderLine.id === line.purchaseOrderLineId); return { loteId: line.lotId, lote: line.lot.lotCode, cantidad: Number(line.quantity), costoUnitario: Number(line.unitCost), costoEsperado: Number(expected?.unitCost || 0), diferenciaUnitaria: Number((Number(line.unitCost) - Number(expected?.unitCost || 0)).toFixed(4)) }; }) })),
  };
}

app.get(
  "/api/admin/compras",
  requirePurchasesManage,
  asyncRoute(async (req, res) => {
    const branchId = parseId(req.query.sucursalId, "sucursalId");
    const [suppliers, orders] = await Promise.all([
      prisma.supplier.findMany({ where: { active: true }, include: { ingredients: { include: { ingredient: { include: { stockUnit: true } } }, orderBy: { ingredient: { name: "asc" } } } }, orderBy: { name: "asc" } }),
      prisma.purchaseOrder.findMany({ where: { branchId }, include: purchaseOrderInclude, orderBy: { createdAt: "desc" }, take: 100 }),
    ]);
    res.json({
      proveedores: suppliers.map((supplier) => ({ id: supplier.id, codigo: supplier.code, nombre: supplier.name, rfc: supplier.taxId || "", correo: supplier.email || "", telefono: supplier.phone || "", entregaDias: supplier.leadTimeDays, notas: supplier.notes || "", ingredientes: supplier.ingredients.map((link) => ({ ingredienteId: link.ingredientId, ingrediente: link.ingredient.name, unidad: link.ingredient.stockUnit.symbol, skuProveedor: link.supplierSku || "", costoUnitario: Number(link.unitCost), compraMinima: Number(link.minimumOrder), preferido: link.preferred })) })),
      ordenes: orders.map(purchaseOrderDto),
    });
  }),
);

app.post(
  "/api/admin/compras/proveedores",
  requirePurchasesManage,
  asyncRoute(async (req, res) => {
    const code = String(req.body.codigo || "").trim().toUpperCase();
    const name = String(req.body.nombre || "").trim();
    const leadTimeDays = Number(req.body.entregaDias || 1);
    const links = Array.isArray(req.body.ingredientes) ? req.body.ingredientes : [];
    if (!/^[A-Z0-9_-]{2,50}$/.test(code) || !name || name.length > 150 || !Number.isInteger(leadTimeDays) || leadTimeDays < 0 || leadTimeDays > 365) return res.status(400).json({ error: "Código, nombre o tiempo de entrega no válidos." });
    const ingredientIds = links.map((link) => parseId(link.ingredienteId, "ingredienteId"));
    if (new Set(ingredientIds).size !== ingredientIds.length || await prisma.ingredient.count({ where: { id: { in: ingredientIds }, active: true } }) !== ingredientIds.length) return res.status(400).json({ error: "La lista de ingredientes del proveedor no es válida." });
    const supplier = await prisma.$transaction(async (tx) => {
      const created = await tx.supplier.create({ data: { code, name, taxId: String(req.body.rfc || "").trim().slice(0, 30) || null, email: String(req.body.correo || "").trim().slice(0, 191) || null, phone: String(req.body.telefono || "").trim().slice(0, 30) || null, leadTimeDays, notes: String(req.body.notas || "").trim().slice(0, 500) || null, ingredients: { create: links.map((link, index) => ({ ingredientId: ingredientIds[index], supplierSku: String(link.skuProveedor || "").trim().slice(0, 100) || null, unitCost: Number(link.costoUnitario || 0), minimumOrder: Number(link.compraMinima || 0), preferred: Boolean(link.preferido) })) } } });
      await recordAudit(tx, req, { action: "SUPPLIER_CREATED", entityType: "Supplier", entityId: created.id, metadata: { code, ingredients: links.length } });
      return created;
    });
    res.status(201).json({ id: supplier.id, success: true });
  }),
);

app.post(
  "/api/admin/compras/ordenes",
  requirePurchasesManage,
  asyncRoute(async (req, res) => {
    const branchId = parseId(req.body.sucursalId, "sucursalId");
    const supplierId = parseId(req.body.proveedorId, "proveedorId");
    const rawLines = Array.isArray(req.body.lineas) ? req.body.lineas : [];
    if (!rawLines.length || rawLines.length > 100) return res.status(400).json({ error: "La orden debe contener entre 1 y 100 líneas." });
    const lines = rawLines.map((line) => ({ ingredientId: parseId(line.ingredienteId, "ingredienteId"), orderedQuantity: Number(line.cantidad), unitCost: Number(line.costoUnitario || 0) }));
    if (new Set(lines.map((line) => line.ingredientId)).size !== lines.length || lines.some((line) => !Number.isFinite(line.orderedQuantity) || line.orderedQuantity <= 0 || !Number.isFinite(line.unitCost) || line.unitCost < 0)) return res.status(400).json({ error: "Las cantidades o costos de la orden no son válidos." });
    const [branch, supplier, ingredientCount] = await Promise.all([prisma.branch.findFirst({ where: { id: branchId, active: true } }), prisma.supplier.findFirst({ where: { id: supplierId, active: true } }), prisma.ingredient.count({ where: { id: { in: lines.map((line) => line.ingredientId) }, active: true } })]);
    if (!branch || !supplier || ingredientCount !== lines.length) return res.status(404).json({ error: "Sucursal, proveedor o ingrediente no encontrado." });
    const expectedAt = req.body.esperadoEn ? new Date(req.body.esperadoEn) : null;
    if (expectedAt && Number.isNaN(expectedAt.getTime())) return res.status(400).json({ error: "La fecha esperada no es válida." });
    const order = await prisma.$transaction(async (tx) => {
      const created = await tx.purchaseOrder.create({ data: { folio: `OC-${Date.now()}-${randomUUID().slice(0, 6).toUpperCase()}`, branchId, supplierId, status: "DRAFT", expectedAt, notes: String(req.body.notas || "").trim().slice(0, 500) || null, createdById: req.session.userId, lines: { create: lines } }, include: purchaseOrderInclude });
      await recordAudit(tx, req, { action: "PURCHASE_ORDER_CREATED", entityType: "PurchaseOrder", entityId: created.id, metadata: { branchId, supplierId, lines: lines.length } });
      return created;
    });
    res.status(201).json(purchaseOrderDto(order));
  }),
);

app.post(
  "/api/admin/compras/ordenes/:id/aprobar",
  requirePurchasesApprove,
  asyncRoute(async (req, res) => {
    const id = parseId(req.params.id);
    const updated = await prisma.$transaction(async (tx) => {
      const changed = await tx.purchaseOrder.updateMany({ where: { id, status: "DRAFT" }, data: { status: "SENT", approvedById: req.session.userId, approvedAt: new Date(), sentAt: new Date() } });
      if (!changed.count) throw Object.assign(new Error("Sólo una orden en borrador puede aprobarse y emitirse."), { status: 409 });
      await recordAudit(tx, req, { action: "PURCHASE_ORDER_APPROVED", entityType: "PurchaseOrder", entityId: id });
      return tx.purchaseOrder.findUnique({ where: { id }, include: purchaseOrderInclude });
    });
    res.json(purchaseOrderDto(updated));
  }),
);

app.post(
  "/api/admin/compras/ordenes/:id/recibir",
  requirePurchasesManage,
  asyncRoute(async (req, res) => {
    const id = parseId(req.params.id);
    const key = String(req.get("Idempotency-Key") || req.body.claveIdempotencia || "").trim();
    const rawLines = Array.isArray(req.body.lineas) ? req.body.lineas : [];
    if (key.length < 8 || key.length > 80 || !rawLines.length || rawLines.length > 100) return res.status(400).json({ error: "La recepción y su clave idempotente no son válidas." });
    const previous = await prisma.purchaseReceipt.findUnique({ where: { purchaseOrderId_idempotencyKey: { purchaseOrderId: id, idempotencyKey: key } } });
    if (previous) return res.json({ id: previous.id, success: true, repetido: true });
    const receiptLines = rawLines.map((line) => ({ orderLineId: parseId(line.lineaId, "lineaId"), quantity: Number(line.cantidad), unitCost: line.costoUnitario === undefined ? null : Number(line.costoUnitario), lotCode: String(line.codigoLote || "").trim().toUpperCase(), expiresAt: line.caducaEn ? new Date(line.caducaEn) : null }));
    if (new Set(receiptLines.map((line) => line.orderLineId)).size !== receiptLines.length || receiptLines.some((line) => !Number.isFinite(line.quantity) || line.quantity <= 0 || (line.unitCost !== null && (!Number.isFinite(line.unitCost) || line.unitCost < 0)) || !line.lotCode || line.lotCode.length > 100 || (line.expiresAt && Number.isNaN(line.expiresAt.getTime())))) return res.status(400).json({ error: "Las líneas de recepción no son válidas." });
    const supplierDocumentRef = String(req.body.documentoProveedor || "").trim().slice(0, 100) || null;
    const documentUrl = String(req.body.documentoUrl || "").trim().slice(0, 500) || null;
    if (documentUrl) { try { if (new URL(documentUrl).protocol !== "https:") throw new Error(); } catch { return res.status(400).json({ error: "La referencia documental debe usar una URL HTTPS válida." }); } }
    const receipt = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM purchase_orders WHERE id = ${id} FOR UPDATE`;
      const order = await tx.purchaseOrder.findUnique({ where: { id }, include: { lines: true } });
      if (!order || !new Set(["SENT", "PARTIALLY_RECEIVED"]).has(order.status)) throw Object.assign(new Error("La orden debe estar aprobada, emitida y tener saldo pendiente para recibir mercancía."), { status: 409 });
      const lineById = new Map(order.lines.map((line) => [line.id, line]));
      for (const input of receiptLines) {
        const line = lineById.get(input.orderLineId);
        if (!line || Number(line.receivedQuantity) + input.quantity > Number(line.orderedQuantity)) throw Object.assign(new Error("La recepción excede una línea pendiente de la orden."), { status: 409 });
      }
      const created = await tx.purchaseReceipt.create({ data: { purchaseOrderId: id, idempotencyKey: key, receivedById: req.session.userId, notes: String(req.body.notas || "").trim().slice(0, 500) || null, supplierDocumentRef, documentUrl } });
      let totalVariance = 0;
      for (const input of receiptLines) {
        const line = lineById.get(input.orderLineId);
        const actualUnitCost = input.unitCost ?? Number(line.unitCost);
        totalVariance += (actualUnitCost - Number(line.unitCost)) * input.quantity;
        const lotKey = { branchId_ingredientId_lotCode: { branchId: order.branchId, ingredientId: line.ingredientId, lotCode: input.lotCode } };
        let lot = await tx.inventoryLot.findUnique({ where: lotKey });
        if (lot) {
          await tx.$queryRaw`SELECT id FROM inventory_lots WHERE id = ${lot.id} FOR UPDATE`;
          lot = await tx.inventoryLot.update({ where: { id: lot.id }, data: { quantityOnHand: { increment: input.quantity }, unitCost: actualUnitCost, expiresAt: input.expiresAt || lot.expiresAt, status: "ACTIVE" } });
        } else {
          lot = await tx.inventoryLot.create({ data: { branchId: order.branchId, ingredientId: line.ingredientId, lotCode: input.lotCode, quantityOnHand: input.quantity, unitCost: actualUnitCost, expiresAt: input.expiresAt } });
        }
        await tx.purchaseReceiptLine.create({ data: { purchaseReceiptId: created.id, purchaseOrderLineId: line.id, lotId: lot.id, quantity: input.quantity, unitCost: actualUnitCost } });
        await tx.purchaseOrderLine.update({ where: { id: line.id }, data: { receivedQuantity: { increment: input.quantity } } });
        await tx.inventoryMovement.create({ data: { branchId: order.branchId, ingredientId: line.ingredientId, lotId: lot.id, type: "PURCHASE_RECEIPT", quantityDelta: input.quantity, unitCost: actualUnitCost, referenceType: "PURCHASE_ORDER", referenceId: String(id), idempotencyKey: `${key}-L${line.id}`, actorUserId: req.session.userId, reason: `Recepción de orden ${order.folio}` } });
      }
      const updatedLines = await tx.purchaseOrderLine.findMany({ where: { purchaseOrderId: id } });
      const complete = updatedLines.every((line) => Number(line.receivedQuantity) >= Number(line.orderedQuantity));
      await tx.purchaseOrder.update({ where: { id }, data: { status: complete ? "RECEIVED" : "PARTIALLY_RECEIVED" } });
      await recordAudit(tx, req, { action: "PURCHASE_ORDER_RECEIVED", entityType: "PurchaseOrder", entityId: id, metadata: { receiptId: created.id, lines: receiptLines.length, complete, supplierDocumentRef, totalCostVariance: Number(totalVariance.toFixed(4)) } });
      return created;
    });
    res.status(201).json({ id: receipt.id, success: true });
  }),
);

app.post(
  "/api/productos/:id/like",
  requireRegisteredUser,
  asyncRoute(async (req, res) => {
    const productId = parseId(req.params.id);
    const product = await prisma.product.findFirst({ where: { id: productId, active: true } });
    if (!product) return res.status(404).json({ error: "Producto no encontrado." });
    const key = { productId_userId: { productId, userId: req.session.userId } };
    const existing = await prisma.productLike.findUnique({ where: key });
    if (existing) await prisma.productLike.delete({ where: key });
    else await prisma.productLike.create({ data: { productId, userId: req.session.userId } });
    await refreshAutomaticFeatured();
    const count = await prisma.productLike.count({ where: { productId } });
    res.json({ success: true, liked: !existing, likes: count });
  }),
);

app.post(
  "/api/productos/:id/favorito",
  requireUser,
  asyncRoute(async (req, res) => {
    const productId = parseId(req.params.id);
    const key = { productId_userId: { productId, userId: req.session.userId } };
    const existing = await prisma.productFavorite.findUnique({ where: key });
    if (existing) await prisma.productFavorite.delete({ where: key });
    else await prisma.productFavorite.create({ data: { productId, userId: req.session.userId } });
    res.json({ success: true, favorite: !existing });
  }),
);

app.post(
  "/api/productos/:id/resenas",
  requireRegisteredUser,
  asyncRoute(async (req, res) => {
    const productId = parseId(req.params.id);
    const rating = Number.parseInt(req.body.estrellas || req.body.calificacion, 10);
    const comment = String(req.body.comentario || "").trim();
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ error: "La calificación debe estar entre 1 y 5." });
    }
    if (comment.length < 3 || comment.length > 1000) return res.status(400).json({ error: "La reseÃ±a debe tener entre 3 y 1000 caracteres." });
    const [product, user, deliveredOrder] = await Promise.all([
      prisma.product.findFirst({ where: { id: productId, active: true } }),
      prisma.user.findUnique({ where: { id: req.session.userId } }),
      prisma.order.findFirst({ where: { userId: req.session.userId, status: "DELIVERED", items: { some: { productId } } }, orderBy: { createdAt: "desc" }, select: { id: true } }),
    ]);
    if (!product) return res.status(404).json({ error: "Producto no encontrado." });
    if (!deliveredOrder) return res.status(409).json({ error: "Puedes reseÃ±ar este producto despuÃ©s de recibir un pedido que lo incluya." });
    await prisma.productReview.upsert({
      where: { userId_productId: { userId: user.id, productId } },
      update: { orderId: deliveredOrder.id, displayName: user.name, photo: user.photo || null, rating, comment, verifiedPurchase: true, status: "PUBLISHED", moderationReason: null, moderatedById: null, moderatedAt: null },
      create: { productId, userId: user.id, orderId: deliveredOrder.id, displayName: user.name, photo: user.photo || null, rating, comment, verifiedPurchase: true },
    });
    const updated = await prisma.product.findUnique({ where: { id: productId }, include: productInclude(req.session.userId) });
    res.json(productDto(updated));
  }),
);

app.get(
  "/api/admin/productos/:id/resenas",
  requireReviewsModerate,
  asyncRoute(async (req, res) => {
    const productId = parseId(req.params.id);
    if (!await prisma.product.findUnique({ where: { id: productId } })) return res.status(404).json({ error: "Producto no encontrado." });
    const reviews = await prisma.productReview.findMany({ where: { productId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }] });
    res.json(reviews.map(reviewDto));
  }),
);

app.put(
  "/api/admin/productos/:productId/resenas/:reviewId/moderar",
  requireReviewsModerate,
  asyncRoute(async (req, res) => {
    const productId = parseId(req.params.productId), reviewId = parseId(req.params.reviewId);
    const status = String(req.body.estado || "").toUpperCase();
    const reason = String(req.body.motivo || "").trim();
    if (!new Set(["PUBLISHED", "HIDDEN"]).has(status)) return res.status(400).json({ error: "Estado de moderaciÃ³n no vÃ¡lido." });
    if (status === "HIDDEN" && reason.length < 5) return res.status(400).json({ error: "Indica un motivo de al menos 5 caracteres para ocultar la reseÃ±a." });
    const review = await prisma.productReview.findFirst({ where: { id: reviewId, productId } });
    if (!review) return res.status(404).json({ error: "ReseÃ±a no encontrada." });
    await prisma.$transaction(async (tx) => {
      await tx.productReview.update({ where: { id: reviewId }, data: { status, moderationReason: status === "HIDDEN" ? reason : null, moderatedById: req.session.userId, moderatedAt: new Date() } });
      await recordAudit(tx, req, { action: status === "HIDDEN" ? "PRODUCT_REVIEW_HIDDEN" : "PRODUCT_REVIEW_RESTORED", entityType: "ProductReview", entityId: reviewId, metadata: { productId, reason: status === "HIDDEN" ? reason : null } });
    });
    const reviews = await prisma.productReview.findMany({ where: { productId }, orderBy: [{ createdAt: "desc" }, { id: "desc" }] });
    res.json(reviews.map(reviewDto));
  }),
);

app.delete(
  "/api/admin/productos/:id/resenas",
  requireReviewsModerate,
  asyncRoute(async (req, res) => {
    const productId = parseId(req.params.id);
    if (!req.body.fecha) return res.status(400).json({ error: "Falta la fecha de la reseña." });
    await prisma.$transaction(async (tx) => {
      const deleted = await tx.productReview.updateMany({ where: { productId, createdAt: new Date(req.body.fecha) }, data: { status: "HIDDEN", moderationReason: "Ocultada desde endpoint de moderaciÃ³n legado", moderatedById: req.session.userId, moderatedAt: new Date() } });
      await recordAudit(tx, req, {
        action: "PRODUCT_REVIEW_HIDDEN_LEGACY",
        entityType: "ProductReview",
        entityId: `${productId}:${req.body.fecha}`,
        metadata: { productId, deletedCount: deleted.count },
      });
    });
    res.json(await getCatalog(req.session.userId));
  }),
);

app.post(
  "/api/sugerencias",
  requireUser,
  asyncRoute(async (req, res) => {
    const comment = String(req.body.comentario || "").trim();
    if (!comment) return res.status(400).json({ error: "El comentario no puede estar vacío." });
    const suggestion = await prisma.customerSuggestion.create({
      data: { userId: req.session.userId, comment },
    });
    res.json({ success: true, sugerencia: suggestionDto(suggestion) });
  }),
);

app.use("/api", (_req, res) => res.status(404).json({ error: "Ruta de API no encontrada." }));

app.use((error, _req, res, _next) => {
  if (!error.status || error.status >= 500) console.error(error);
  if (error.code === "P2025") return res.status(404).json({ error: "Registro no encontrado." });
  if (error.code === "P2002") return res.status(409).json({ error: "El registro ya existe." });
  if (error.name === "MulterError") return res.status(400).json({ error: error.message });
  res.status(error.status || 500).json({ error: error.status ? error.message : "Error interno del servidor." });
});

let httpServer;

function validateRuntimeConfiguration() {
  emailTransportConfiguration(process.env, { isProduction });
  if (!isProduction) return;
  const secret = String(process.env.SESSION_SECRET || "");
  if (secret.length < 32 || secret === "development-only-session-secret" || /^change_/i.test(secret)) throw new Error("SESSION_SECRET debe ser único y tener al menos 32 caracteres en producción.");
  let appBaseUrl;
  try { appBaseUrl = new URL(String(process.env.APP_BASE_URL || "")); }
  catch { throw new Error("APP_BASE_URL debe ser una URL HTTPS válida en producción."); }
  if (appBaseUrl.protocol !== "https:") throw new Error("APP_BASE_URL debe usar HTTPS en producción.");
  if (!process.env.DATABASE_URL && !(process.env.DATABASE_HOST && process.env.DATABASE_USER && process.env.DATABASE_PASSWORD && process.env.DATABASE_NAME)) throw new Error("La conexión MySQL de producción no está completa.");
  if (String(process.env.NOTIFICATION_EMAIL_MODE || "disabled").toLowerCase() === "log") throw new Error("NOTIFICATION_EMAIL_MODE=log no puede usarse en producción.");
}

export async function startServer() {
  validateRuntimeConfiguration();
  await prisma.$queryRaw`SELECT 1`;
  await sessionStore.onReady();
  await refreshAutomaticFeatured();
  httpServer = app.listen(PORT, () => {
    console.log(`Mokka Lab con MySQL disponible en http://localhost:${PORT}`);
  });
  return httpServer;
}

async function shutdown() {
  if (httpServer) await new Promise((resolve) => httpServer.close(resolve));
  emailTransport.close();
  await sessionStore.close();
  await disconnectDatabase();
}

export async function stopServer() {
  await shutdown();
  httpServer = undefined;
}

process.once("SIGINT", () => shutdown().finally(() => process.exit(0)));
process.once("SIGTERM", () => shutdown().finally(() => process.exit(0)));

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  startServer().catch((error) => {
    console.error("No se pudo iniciar Mokka Lab:", error);
    process.exitCode = 1;
  });
}

export default app;
