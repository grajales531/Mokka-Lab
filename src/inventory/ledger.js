export function convertQuantity(quantity, fromUnit, toUnit) {
  const value = Number(quantity);
  const fromFactor = Number(fromUnit?.baseFactor);
  const toFactor = Number(toUnit?.baseFactor);
  if (!Number.isFinite(value) || value < 0 || !Number.isFinite(fromFactor) || fromFactor <= 0 || !Number.isFinite(toFactor) || toFactor <= 0) throw new RangeError("La cantidad o conversión no es válida.");
  if (fromUnit.dimension !== toUnit.dimension) throw new RangeError("No se pueden convertir unidades de dimensiones diferentes.");
  return Number(((value * fromFactor) / toFactor).toFixed(4));
}

export function lotAvailableQuantity(lot) {
  return Number((Number(lot.quantityOnHand) - Number(lot.reservedQuantity)).toFixed(4));
}

export function applyInventoryDelta(lot, { quantityDelta = 0, reservedDelta = 0 }) {
  const quantityOnHand = Number((Number(lot.quantityOnHand) + Number(quantityDelta)).toFixed(4));
  const reservedQuantity = Number((Number(lot.reservedQuantity) + Number(reservedDelta)).toFixed(4));
  if (!Number.isFinite(quantityOnHand) || !Number.isFinite(reservedQuantity) || quantityOnHand < 0 || reservedQuantity < 0 || reservedQuantity > quantityOnHand) {
    throw new RangeError("El movimiento dejaría el lote con existencias inválidas.");
  }
  return { quantityOnHand, reservedQuantity, availableQuantity: Number((quantityOnHand - reservedQuantity).toFixed(4)) };
}

export function allocateFefo(lots, requestedQuantity, now = new Date()) {
  let remaining = Number(requestedQuantity);
  if (!Number.isFinite(remaining) || remaining <= 0) throw new RangeError("La cantidad solicitada no es válida.");
  const allocations = [];
  const eligible = [...lots].filter((lot) => lot.status === "ACTIVE" && (!lot.expiresAt || new Date(lot.expiresAt) > now) && lotAvailableQuantity(lot) > 0)
    .sort((left, right) => (left.expiresAt ? new Date(left.expiresAt).getTime() : Number.MAX_SAFE_INTEGER) - (right.expiresAt ? new Date(right.expiresAt).getTime() : Number.MAX_SAFE_INTEGER) || left.id - right.id);
  for (const lot of eligible) {
    const quantity = Math.min(remaining, lotAvailableQuantity(lot));
    allocations.push({ lotId: lot.id, quantity: Number(quantity.toFixed(4)) });
    remaining = Number((remaining - quantity).toFixed(4));
    if (remaining === 0) break;
  }
  if (remaining > 0) throw new RangeError("No hay existencias disponibles suficientes.");
  return allocations;
}

export function validateRecipeComponents(components) {
  if (!Array.isArray(components) || !components.length || components.length > 100) throw new RangeError("La receta debe contener entre 1 y 100 ingredientes.");
  const seen = new Set();
  return components.map((component) => {
    const ingredientId = Number(component.ingredienteId ?? component.ingredientId);
    const quantity = Number(component.cantidad ?? component.quantity);
    const wastePercent = Number(component.mermaPorcentaje ?? component.wastePercent ?? 0);
    if (!Number.isInteger(ingredientId) || ingredientId <= 0 || seen.has(ingredientId)) throw new RangeError("Los ingredientes de la receta deben ser únicos y válidos.");
    if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 1_000_000) throw new RangeError("La cantidad de receta no es válida.");
    if (!Number.isFinite(wastePercent) || wastePercent < 0 || wastePercent > 100) throw new RangeError("La merma de receta no es válida.");
    seen.add(ingredientId);
    return { ingredientId, quantity: Number(quantity.toFixed(4)), wastePercent: Number(wastePercent.toFixed(3)) };
  });
}
