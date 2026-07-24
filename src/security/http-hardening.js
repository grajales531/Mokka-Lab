export function trustedProxyHops(env = process.env) {
  if (env.TRUST_PROXY_HOPS !== undefined) {
    return Math.max(0, Number.parseInt(env.TRUST_PROXY_HOPS, 10) || 0);
  }
  return env.NODE_ENV === "production" ? 1 : 0;
}

export function securityHeaders({ isProduction = false, imageSources = [] } = {}) {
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
    `img-src 'self' data: blob:${imageSources.length ? ` ${imageSources.join(" ")}` : ""}`,
    "connect-src 'self' https://accounts.google.com",
    "frame-src https://accounts.google.com",
    "manifest-src 'self'",
    "worker-src 'self' blob:",
    ...(isProduction ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
  return (req, res, next) => {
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
  };
}

export function sameOriginMutationGuard(req, res, next) {
  if (!["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) return next();
  if (req.path === "/api/webhooks/mercado-pago") return next();
  const fetchSite = String(req.get("Sec-Fetch-Site") || "").toLowerCase();
  if (fetchSite === "cross-site") return res.status(403).json({ error: "Solicitud entre sitios bloqueada." });
  const origin = req.get("Origin");
  if (origin) {
    try {
      if (new URL(origin).host !== req.get("Host")) return res.status(403).json({ error: "Origen de solicitud no autorizado." });
    } catch {
      return res.status(403).json({ error: "Origen de solicitud no válido." });
    }
  }
  return next();
}

export function noStore(_req, res, next) {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  next();
}
