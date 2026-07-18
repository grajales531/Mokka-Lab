const CHANNELS = new Set(["WEB", "COUNTER", "DELIVERY"]);
const FULFILLMENT_MODES = new Set(["PICKUP", "DINE_IN", "DELIVERY"]);

export function normalizeChannel(value, fallback = "WEB") {
  const normalized = String(value || fallback).trim().toUpperCase();
  if (!CHANNELS.has(normalized)) throw Object.assign(new Error("Canal de venta no válido."), { status: 400 });
  return normalized;
}

export function normalizeFulfillmentMode(value, fallback = "PICKUP") {
  const normalized = String(value || fallback).trim().toUpperCase();
  if (!FULFILLMENT_MODES.has(normalized)) throw Object.assign(new Error("Modalidad de entrega no válida."), { status: 400 });
  return normalized;
}

export function slugifyCategory(value) {
  return String(value || "otros")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "otros";
}

export function effectiveProductOffer(product, now = new Date(), options = {}) {
  const allowLegacyFallback = options.allowLegacyFallback === true;
  const offer = product.branchOffers?.[0] || null;
  const startsInFuture = offer?.availableFrom && new Date(offer.availableFrom) > now;
  const alreadyEnded = offer?.availableUntil && new Date(offer.availableUntil) < now;
  const stock = offer ? Number(offer.stock) : allowLegacyFallback ? Number(product.stock) : 0;
  const available = Boolean(product.active && (offer
    ? offer.active && !startsInFuture && !alreadyEnded
    : allowLegacyFallback));
  return {
    offer,
    price: Number(offer?.priceOverride ?? product.price),
    stock,
    available: available && stock > 0,
    stockSource: offer ? "BRANCH_OFFER" : allowLegacyFallback ? "LEGACY_PRODUCT" : "UNAVAILABLE",
  };
}

export function projectedProductStock(offers = []) {
  return offers
    .filter((offer) => offer.active !== false)
    .reduce((maximum, offer) => Math.max(maximum, Number(offer.stock) || 0), 0);
}

export function canonicalCategoryName(product) {
  return product.categoryEntity?.name || product.category || "Otros";
}

export function productBelongsToCategory(product, categorySlug) {
  return String(product.categoryEntity?.slug || slugifyCategory(product.category)) === slugifyCategory(categorySlug);
}

export function categoryAvailableForContext(product) {
  const category = product.categoryEntity;
  if (!category?.active) return false;
  if (!Array.isArray(category.branchRules)) return true;
  return Boolean(category.branchRules[0]?.active);
}

export function branchPaused(branch, now = new Date()) {
  return Boolean(branch.pausedUntil && new Date(branch.pausedUntil) > now);
}
