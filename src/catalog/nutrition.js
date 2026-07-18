export const NUTRIENT_FIELDS = Object.freeze([
  "caloriesKcal",
  "proteinG",
  "carbohydratesG",
  "sugarsG",
  "fatG",
  "saturatedFatG",
  "fiberG",
  "sodiumMg",
  "caffeineMg",
]);

function finiteNonNegative(value, field, { nullable = true } = {}) {
  if ((value === "" || value === null || value === undefined) && nullable) return null;
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0 || number > 1_000_000) {
    throw Object.assign(new Error(`${field} debe ser un número no negativo.`), { status: 400 });
  }
  return Number(number.toFixed(3));
}

export function normalizeNutritionValues(input = {}, { requireAny = true } = {}) {
  const normalized = Object.fromEntries(NUTRIENT_FIELDS.map((field) => [field, finiteNonNegative(input[field], field)]));
  if (requireAny && NUTRIENT_FIELDS.every((field) => normalized[field] === null)) {
    throw Object.assign(new Error("Registra al menos un nutriente verificado."), { status: 400 });
  }
  return normalized;
}

export function nutritionProfileDto(profile) {
  if (!profile) return { disponible: false, motivo: "SIN_DATOS_VERIFICADOS" };
  return {
    disponible: true,
    porcion: {
      descripcion: profile.servingDescription,
      cantidad: Number(profile.servingQuantity),
      unidad: profile.servingUnit,
    },
    nutrientes: Object.fromEntries(NUTRIENT_FIELDS.map((field) => [field, profile[field] === null ? null : Number(profile[field])])),
    fuenteUrl: profile.sourceUrl,
    metodologia: profile.methodology,
    pais: profile.countryCode,
    verificadoEn: profile.verifiedAt.toISOString(),
  };
}

function addValues(total, values, multiplier = 1) {
  if (!values) return;
  for (const field of NUTRIENT_FIELDS) {
    const value = values[field];
    if (value !== null && value !== undefined && Number.isFinite(Number(value))) {
      total[field] = Number((total[field] + Number(value) * multiplier).toFixed(3));
    }
  }
}

export function calculateNutritionSnapshot(items = []) {
  const total = Object.fromEntries(NUTRIENT_FIELDS.map((field) => [field, 0]));
  const missing = [];
  const sources = [];

  const consumeProduct = (product, quantity, variantDelta = null, modifierDeltas = []) => {
    if (!product?.nutritionProfile) {
      missing.push({ productoId: product?.id || null, nombre: product?.name || "Producto no disponible" });
      return;
    }
    addValues(total, product.nutritionProfile, quantity);
    addValues(total, variantDelta, quantity);
    for (const delta of modifierDeltas) addValues(total, delta.values, quantity * delta.quantity);
    sources.push({
      productoId: product.id,
      fuenteUrl: product.nutritionProfile.sourceUrl,
      verificadoEn: product.nutritionProfile.verifiedAt.toISOString(),
    });
  };

  for (const item of items) {
    consumeProduct(
      item.product,
      item.quantity,
      item.variant?.nutritionDelta,
      (item.modifiers || []).map((modifier) => ({ values: modifier.option?.nutritionDelta, quantity: modifier.quantity || 1 })),
    );
    for (const extra of item.extras || []) consumeProduct(extra.product, item.quantity);
  }

  if (missing.length) {
    return {
      disponible: false,
      motivo: "DATOS_INCOMPLETOS",
      faltantes: [...new Map(missing.map((entry) => [entry.productoId || entry.nombre, entry])).values()],
    };
  }
  return { disponible: true, nutrientes: total, fuentes: sources };
}
