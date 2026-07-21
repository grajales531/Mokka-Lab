const MIME_EXTENSIONS = new Map([
  ["image/jpeg", ".jpg"],
  ["image/png", ".png"],
  ["image/webp", ".webp"],
  ["image/avif", ".avif"],
]);

export function extensionForImageMime(mime) {
  return MIME_EXTENSIONS.get(String(mime || "").toLowerCase()) || null;
}

export function detectImageMime(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  if (buffer.toString("ascii", 4, 8) === "ftyp") {
    const brands = buffer.toString("ascii", 8, Math.min(buffer.length, 32));
    if (brands.includes("avif") || brands.includes("avis")) return "image/avif";
  }
  return null;
}

export function verifyImageUpload(buffer, declaredMime) {
  const declared = String(declaredMime || "").toLowerCase();
  const detected = detectImageMime(buffer);
  return { valid: Boolean(detected && detected === declared), declared, detected };
}
