import { createHmac } from "node:crypto";

export function rateLimitFingerprint({ scope, ip, identity, secret }) {
  return createHmac("sha256", String(secret)).update(`${scope}\u0000${ip}\u0000${identity}`).digest("hex");
}

export async function consumeRateLimit(db, {
  scope,
  ip,
  identity = "anonymous",
  secret,
  windowMs = 15 * 60_000,
  max = 10,
  now = new Date(),
}) {
  const keyHash = rateLimitFingerprint({ scope, ip, identity, secret });
  const expiresAt = new Date(now.getTime() + windowMs);
  const reset = await db.securityRateLimit.updateMany({
    where: { keyHash, expiresAt: { lte: now } },
    data: { scope, count: 1, expiresAt },
  });

  if (!reset.count) {
    try {
      await db.securityRateLimit.create({ data: { keyHash, scope, count: 1, expiresAt } });
    } catch (error) {
      if (error?.code !== "P2002") throw error;
      await db.securityRateLimit.update({ where: { keyHash }, data: { count: { increment: 1 } } });
    }
  }

  const bucket = await db.securityRateLimit.findUnique({ where: { keyHash } });
  if (keyHash.endsWith("0")) await db.securityRateLimit.deleteMany({ where: { expiresAt: { lte: now }, keyHash: { not: keyHash } } });
  return {
    allowed: bucket.count <= max,
    count: bucket.count,
    remaining: Math.max(0, max - bucket.count),
    retryAfterSeconds: Math.max(1, Math.ceil((bucket.expiresAt.getTime() - now.getTime()) / 1000)),
    expiresAt: bucket.expiresAt,
  };
}
