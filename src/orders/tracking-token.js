import { createHash, randomBytes } from "node:crypto";

export function hashTrackingToken(token) {
  return createHash("sha256").update(String(token || "")).digest("hex");
}

export function createTrackingToken(now = new Date(), ttlHours = 168) {
  const hours = Number(ttlHours);
  if (!Number.isFinite(hours) || hours <= 0 || hours > 24 * 30) throw new RangeError("La vigencia del seguimiento no es válida.");
  const token = randomBytes(32).toString("base64url");
  return {
    token,
    tokenHash: hashTrackingToken(token),
    expiresAt: new Date(now.getTime() + hours * 60 * 60 * 1000),
  };
}
