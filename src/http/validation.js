export function parseId(value, field = "id") {
  const normalized = typeof value === "number" ? String(value) : String(value || "");
  if (!/^\d+$/.test(normalized)) {
    const error = new Error(`${field} no es válido.`);
    error.status = 400;
    throw error;
  }
  const parsed = Number(normalized);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    const error = new Error(`${field} no es válido.`);
    error.status = 400;
    throw error;
  }
  return parsed;
}

export function parseIdList(value) {
  if (value === undefined || value === null || value === "") return [];
  const source = Array.isArray(value) ? value : String(value).split(",");
  const parsed = source.map((entry) => String(entry).trim()).filter((entry) => /^\d+$/.test(entry)).map(Number);
  return [...new Set(parsed.filter((entry) => Number.isSafeInteger(entry) && entry > 0))];
}

export function validatePassword(password) {
  return typeof password === "string" && password.length >= 8 && password.length <= 72;
}
