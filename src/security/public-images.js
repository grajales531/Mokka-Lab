const DEFAULT_PRODUCT_IMAGE = "img/default.svg";
const DEFAULT_PRODUCT_ORIGINS = Object.freeze(["https://images.unsplash.com"]);
const GOOGLE_PROFILE_SOURCE = "https://*.googleusercontent.com";

function normalizedHttpsOrigin(value) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.origin : null;
  } catch {
    return null;
  }
}

function safeLocalImagePath(value) {
  const normalized = String(value || "").trim();
  if (!/^\/?img\/[a-zA-Z0-9_./-]+$/.test(normalized) || normalized.includes("..")) return null;
  return normalized.startsWith("/") ? normalized : normalized;
}

export function publicImagePolicy({ productPublicBaseUrl = "" } = {}) {
  const productOrigins = new Set(DEFAULT_PRODUCT_ORIGINS);
  const configuredOrigin = normalizedHttpsOrigin(productPublicBaseUrl);
  if (configuredOrigin) productOrigins.add(configuredOrigin);
  return Object.freeze({
    productOrigins: Object.freeze([...productOrigins]),
    cspSources: Object.freeze([...productOrigins, GOOGLE_PROFILE_SOURCE]),
  });
}

export function safeProductImageUrl(value, { allowedOrigins = DEFAULT_PRODUCT_ORIGINS } = {}) {
  const local = safeLocalImagePath(value);
  if (local) return local;
  try {
    const url = new URL(String(value || "").trim());
    if (url.protocol === "https:" && new Set(allowedOrigins).has(url.origin)) return url.href;
  } catch {
    // Invalid or relative values outside /img are intentionally replaced.
  }
  return DEFAULT_PRODUCT_IMAGE;
}

export function safeProfilePhotoUrl(value) {
  try {
    const url = new URL(String(value || "").trim());
    const hostname = url.hostname.toLowerCase();
    if (url.protocol === "https:" && (hostname === "googleusercontent.com" || hostname.endsWith(".googleusercontent.com"))) {
      return url.href;
    }
  } catch {
    // An absent or malformed photo uses the local avatar.
  }
  return "";
}
