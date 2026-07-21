import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function encodeBase32(buffer) {
  let bits = "", output = "";
  for (const byte of buffer) bits += byte.toString(2).padStart(8, "0");
  for (let index = 0; index < bits.length; index += 5) output += BASE32[Number.parseInt(bits.slice(index, index + 5).padEnd(5, "0"), 2)];
  return output;
}

export function decodeBase32(value) {
  const normalized = String(value || "").toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = "";
  for (const character of normalized) { const index = BASE32.indexOf(character); if (index < 0) throw new Error("Secreto TOTP no válido."); bits += index.toString(2).padStart(5, "0"); }
  const bytes = [];
  for (let index = 0; index + 8 <= bits.length; index += 8) bytes.push(Number.parseInt(bits.slice(index, index + 8), 2));
  return Buffer.from(bytes);
}

export function generateTotpSecret(bytes = 20) {
  return encodeBase32(randomBytes(bytes));
}

export function totpCode(secret, time = Date.now(), { stepSeconds = 30, digits = 6 } = {}) {
  const counter = BigInt(Math.floor(new Date(time).getTime() / 1000 / stepSeconds));
  const buffer = Buffer.alloc(8); buffer.writeBigUInt64BE(counter);
  const digest = createHmac("sha1", decodeBase32(secret)).update(buffer).digest();
  const offset = digest[digest.length - 1] & 15;
  const binary = ((digest[offset] & 127) << 24) | ((digest[offset + 1] & 255) << 16) | ((digest[offset + 2] & 255) << 8) | (digest[offset + 3] & 255);
  return String(binary % (10 ** digits)).padStart(digits, "0");
}

export function verifyTotp(secret, candidate, time = Date.now(), window = 1) {
  const normalized = String(candidate || "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(normalized)) return false;
  for (let offset = -window; offset <= window; offset += 1) {
    const expected = totpCode(secret, new Date(time).getTime() + offset * 30_000);
    if (timingSafeEqual(Buffer.from(expected), Buffer.from(normalized))) return true;
  }
  return false;
}

function normalizeRecoveryCode(code) {
  return String(code || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

export function generateRecoveryCodes(count = 8) {
  const safeCount = Math.min(20, Math.max(1, Number.parseInt(count, 10) || 8));
  const codes = new Set();
  while (codes.size < safeCount) {
    const raw = randomBytes(10).toString("hex").toUpperCase();
    codes.add(raw.match(/.{1,4}/g).join("-"));
  }
  return [...codes];
}

export function hashRecoveryCode(code, masterSecret) {
  const normalized = normalizeRecoveryCode(code);
  if (!/^[A-F0-9]{20}$/.test(normalized)) return null;
  return createHmac("sha256", encryptionKey(masterSecret)).update(normalized).digest("hex");
}

export function consumeRecoveryCode(hashes, candidate, masterSecret) {
  const candidateHash = hashRecoveryCode(candidate, masterSecret);
  if (!candidateHash || !Array.isArray(hashes)) return null;
  const expected = Buffer.from(candidateHash, "utf8");
  const index = hashes.findIndex((value) => {
    const current = Buffer.from(String(value || ""), "utf8");
    return current.length === expected.length && timingSafeEqual(current, expected);
  });
  if (index < 0) return null;
  return hashes.filter((_value, currentIndex) => currentIndex !== index);
}

function encryptionKey(masterSecret) {
  return createHash("sha256").update(String(masterSecret)).digest();
}

export function encryptTotpSecret(secret, masterSecret) {
  const iv = randomBytes(12), cipher = createCipheriv("aes-256-gcm", encryptionKey(masterSecret), iv);
  const encrypted = Buffer.concat([cipher.update(String(secret), "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), encrypted].map((entry) => entry.toString("base64url")).join(".");
}

export function decryptTotpSecret(payload, masterSecret) {
  const [ivValue, tagValue, encryptedValue] = String(payload || "").split(".");
  if (!ivValue || !tagValue || !encryptedValue) throw new Error("Secreto MFA cifrado no válido.");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(masterSecret), Buffer.from(ivValue, "base64url"));
  decipher.setAuthTag(Buffer.from(tagValue, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(encryptedValue, "base64url")), decipher.final()]).toString("utf8");
}

export function totpAuthUri({ secret, account, issuer = "Mokka Lab" }) {
  const label = `${issuer}:${account}`;
  return `otpauth://totp/${encodeURIComponent(label)}?secret=${encodeURIComponent(secret)}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}
