import { createHash, randomBytes } from "node:crypto";

export const ACCOUNT_TOKEN_TTL_MINUTES = Object.freeze({
  EMAIL_VERIFICATION: 24 * 60,
  PASSWORD_RESET: 30,
});

export function hashAccountToken(token) {
  return createHash("sha256").update(String(token)).digest("hex");
}

export function createAccountToken(type, now = new Date()) {
  const ttlMinutes = ACCOUNT_TOKEN_TTL_MINUTES[type];
  if (!ttlMinutes) throw new RangeError("Tipo de token de cuenta no válido.");
  const token = randomBytes(32).toString("base64url");
  return {
    token,
    tokenHash: hashAccountToken(token),
    expiresAt: new Date(now.getTime() + ttlMinutes * 60 * 1000),
  };
}
