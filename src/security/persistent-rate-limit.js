import { consumeRateLimit } from "./rate-limit.js";

export function persistentRateLimit({ db, secret, windowMs = 15 * 60_000, max = 10, scope }) {
  return async (req, res, next) => {
    try {
      const identity = String(req.body?.email || req.body?.usuario || "anonymous").trim().toLowerCase().slice(0, 191);
      const bucket = await consumeRateLimit(db, { scope, ip: req.ip, identity, secret, windowMs, max });
      res.setHeader("RateLimit-Limit", max);
      res.setHeader("RateLimit-Remaining", bucket.remaining);
      res.setHeader("RateLimit-Reset", Math.ceil(bucket.expiresAt.getTime() / 1000));
      if (!bucket.allowed) {
        res.setHeader("Retry-After", bucket.retryAfterSeconds);
        return res.status(429).json({ error: "Demasiados intentos. Espera antes de volver a probar." });
      }
      return next();
    } catch (error) {
      return next(error);
    }
  };
}
