const MONEY_DECIMALS = 2;

export function roundMoney(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) throw new TypeError("El importe debe ser un número finito.");
  return Number(numeric.toFixed(MONEY_DECIMALS));
}

export function discountedPrice(product) {
  const price = Number(product?.price);
  const discountPercent = Number(product?.discountPercent || 0);
  if (!Number.isFinite(price) || price < 0) throw new RangeError("El precio no es válido.");
  if (!Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 100) {
    throw new RangeError("El descuento debe estar entre 0 y 100.");
  }
  return roundMoney(price * (1 - discountPercent / 100));
}

export function calculateCartTotal(items) {
  return roundMoney(
    items.reduce((total, item) => {
      const extras = (item.extras || []).reduce((sum, extra) => sum + Number(extra.price), 0);
      const modifiers = (item.modifiers || []).reduce(
        (sum, modifier) => sum + Number(modifier.priceDelta) * Number(modifier.quantity || 1),
        0,
      );
      return total + (Number(item.finalPrice) + extras + modifiers) * Number(item.quantity);
    }, 0),
  );
}

export function calculateCheckoutTotals(items, {
  pricesIncludeTax = true,
  taxRate = 0,
  tipPercent = 0,
  fulfillmentMode = "PICKUP",
  deliveryFee = 0,
  freeDeliveryFrom = null,
} = {}) {
  const itemsSubtotal = calculateCartTotal(items);
  const rate = Number(taxRate);
  const tip = Number(tipPercent);
  if (!Number.isFinite(rate) || rate < 0 || rate > 100) throw new RangeError("La tasa de impuesto no es válida.");
  if (!Number.isFinite(tip) || tip < 0 || tip > 100) throw new RangeError("La propina no es válida.");
  const discountTotal = roundMoney(items.reduce((sum, item) => (
    sum + Math.max(0, Number(item.unitPrice || item.finalPrice) - Number(item.finalPrice)) * Number(item.quantity)
  ), 0));
  const taxTotal = roundMoney(pricesIncludeTax
    ? itemsSubtotal - itemsSubtotal / (1 + rate / 100)
    : itemsSubtotal * (rate / 100));
  const configuredDeliveryFee = fulfillmentMode === "DELIVERY" ? Number(deliveryFee || 0) : 0;
  const threshold = freeDeliveryFrom === null || freeDeliveryFrom === undefined ? null : Number(freeDeliveryFrom);
  const effectiveDeliveryFee = roundMoney(threshold !== null && itemsSubtotal >= threshold ? 0 : configuredDeliveryFee);
  const tipTotal = roundMoney(itemsSubtotal * (tip / 100));
  const total = roundMoney(itemsSubtotal + (pricesIncludeTax ? 0 : taxTotal) + effectiveDeliveryFee + tipTotal);
  return { itemsSubtotal, discountTotal, taxTotal, deliveryFee: effectiveDeliveryFee, tipTotal, total };
}
