export function normalizeRegisterCode(value) {
  const code = String(value || "MAIN").trim().toUpperCase().replace(/[^A-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
  if (!code || code.length > 50) throw new RangeError("El código de caja no es válido.");
  return code;
}

export function validateCashAmount(value, { allowZero = false, maximum = 1_000_000 } = {}) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0 || (!allowZero && amount === 0) || amount > maximum) {
    throw new RangeError("El monto de caja no es válido.");
  }
  return Number(amount.toFixed(2));
}

export function signedCashMovement(type, amount) {
  const normalized = String(type || "").trim().toUpperCase();
  const allowed = new Set(["CASH_IN", "CASH_OUT", "ADJUSTMENT"]);
  if (!allowed.has(normalized)) throw new RangeError("El tipo de movimiento manual no es válido.");
  const numeric = Number(amount);
  if (!Number.isFinite(numeric) || numeric === 0 || Math.abs(numeric) > 1_000_000) throw new RangeError("El monto del movimiento no es válido.");
  if (normalized === "CASH_OUT") return { type: normalized, amount: -Math.abs(Number(numeric.toFixed(2))) };
  if (normalized === "CASH_IN") return { type: normalized, amount: Math.abs(Number(numeric.toFixed(2))) };
  return { type: normalized, amount: Number(numeric.toFixed(2)) };
}

export function cashShiftSummary(shift) {
  const movements = shift?.movements || [];
  const expectedCash = Number(movements.reduce((sum, movement) => sum + Number(movement.amount), 0).toFixed(2));
  const countedCash = shift?.countedCash === null || shift?.countedCash === undefined ? null : Number(shift.countedCash);
  return {
    expectedCash,
    countedCash,
    difference: countedCash === null ? null : Number((countedCash - expectedCash).toFixed(2)),
    salesCash: Number(movements.filter((movement) => movement.type === "CASH_SALE").reduce((sum, movement) => sum + Number(movement.amount), 0).toFixed(2)),
    refundsCash: Math.abs(Number(movements.filter((movement) => movement.type === "CASH_REFUND").reduce((sum, movement) => sum + Number(movement.amount), 0).toFixed(2))),
  };
}
