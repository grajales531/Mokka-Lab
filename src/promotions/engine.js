function money(value) {
  return Number(Number(value || 0).toFixed(2));
}

export function promotionDiscount(promotion, context) {
  const subtotal = money(context.eligibleSubtotalByPromotion?.[promotion.id] ?? context.eligibleSubtotal ?? context.subtotal);
  const deliveryFee = money(context.deliveryFee);
  let discount = 0;
  if (promotion.type === "PERCENTAGE") discount = subtotal * Number(promotion.value) / 100;
  if (promotion.type === "FIXED_AMOUNT") discount = Number(promotion.value);
  if (promotion.type === "FREE_DELIVERY") discount = deliveryFee;
  discount = Math.min(discount, promotion.type === "FREE_DELIVERY" ? deliveryFee : subtotal);
  if (promotion.maximumDiscount !== null && promotion.maximumDiscount !== undefined) discount = Math.min(discount, Number(promotion.maximumDiscount));
  return money(Math.max(0, discount));
}

export function promotionIsEligible(promotion, context, now = new Date()) {
  if (promotion.status !== "ACTIVE") return false;
  if (new Date(promotion.startsAt) > now || (promotion.endsAt && new Date(promotion.endsAt) <= now)) return false;
  const eligibleSubtotal = Number(context.eligibleSubtotalByPromotion?.[promotion.id] ?? context.eligibleSubtotal ?? context.subtotal);
  if (eligibleSubtotal < Number(promotion.minimumSubtotal || 0)) return false;
  if (promotion.couponRequired && String(context.couponCode || "").trim().toUpperCase() !== String(promotion.code).toUpperCase()) return false;
  if (Array.isArray(promotion.channels) && promotion.channels.length && !promotion.channels.includes(context.channel)) return false;
  if (Array.isArray(promotion.fulfillmentModes) && promotion.fulfillmentModes.length && !promotion.fulfillmentModes.includes(context.fulfillmentMode)) return false;
  if (promotion.usageLimit !== null && promotion.usageLimit !== undefined && Number(context.globalUsageByPromotion?.[promotion.id] ?? context.globalUsage ?? 0) >= Number(promotion.usageLimit)) return false;
  if (promotion.perUserLimit !== null && promotion.perUserLimit !== undefined && Number(context.userUsageByPromotion?.[promotion.id] ?? context.userUsage ?? 0) >= Number(promotion.perUserLimit)) return false;
  return promotionDiscount(promotion, context) > 0;
}

export function selectPromotions(promotions, context, now = new Date()) {
  const eligible = promotions
    .filter((promotion) => promotionIsEligible(promotion, context, now))
    .map((promotion) => ({ promotion, discount: promotionDiscount(promotion, context) }))
    .sort((left, right) => Number(left.promotion.priority) - Number(right.promotion.priority) || right.discount - left.discount || left.promotion.id - right.promotion.id);
  const exclusive = eligible.filter((entry) => entry.promotion.stackPolicy === "EXCLUSIVE").sort((left, right) => right.discount - left.discount || Number(left.promotion.priority) - Number(right.promotion.priority))[0];
  const stackable = eligible.filter((entry) => entry.promotion.stackPolicy === "STACKABLE");
  if (exclusive && exclusive.discount >= stackable.reduce((sum, entry) => sum + entry.discount, 0)) return [exclusive];
  let remaining = money(Number(context.subtotal) + Number(context.deliveryFee || 0));
  return stackable.map((entry) => {
    const discount = Math.min(entry.discount, remaining);
    remaining = money(remaining - discount);
    return { ...entry, discount: money(discount) };
  }).filter((entry) => entry.discount > 0);
}

export function calculatePointsEarned(eligibleAmount, pointsPerCurrency = 1) {
  const amount = Number(eligibleAmount);
  const rate = Number(pointsPerCurrency);
  if (!Number.isFinite(amount) || amount < 0 || !Number.isFinite(rate) || rate < 0) throw new RangeError("La base o tasa de puntos no es válida.");
  return Math.floor(amount * rate);
}

export function applyLoyaltyDelta(account, { pointsDelta = 0, reservedDelta = 0, lifetimeDelta = 0 }) {
  const availablePoints = Number(account.availablePoints) + Number(pointsDelta);
  const reservedPoints = Number(account.reservedPoints) + Number(reservedDelta);
  const lifetimePoints = Number(account.lifetimePoints) + Number(lifetimeDelta);
  if (![availablePoints, reservedPoints, lifetimePoints].every(Number.isInteger) || availablePoints < 0 || reservedPoints < 0 || lifetimePoints < 0) throw new RangeError("El movimiento dejaría un saldo de puntos inválido.");
  return { availablePoints, reservedPoints, lifetimePoints };
}

export function calculateExpiringBatches(transactions, now = new Date()) {
  const batches = [];
  const byId = new Map();
  const ordered = [...transactions].sort((left, right) => new Date(left.createdAt) - new Date(right.createdAt) || left.id - right.id);
  const consumeOldest = (requested) => {
    let remaining = Math.max(0, Number(requested || 0));
    for (const batch of batches) {
      if (!remaining) break;
      const consumed = Math.min(batch.remaining, remaining);
      batch.remaining -= consumed;
      remaining -= consumed;
    }
  };

  for (const entry of ordered) {
    const points = Number(entry.pointsDelta || 0);
    if ((entry.type === "EARN" || entry.type === "ADJUST" || entry.type === "REVERSE") && points > 0) {
      const batch = { id: entry.id, type: entry.type, points, remaining: points, expiresAt: entry.expiresAt ? new Date(entry.expiresAt) : null };
      batches.push(batch);
      byId.set(batch.id, batch);
      continue;
    }
    if (entry.type === "EXPIRE" && entry.referenceTransactionId) {
      const source = byId.get(entry.referenceTransactionId);
      if (source) source.remaining = Math.max(0, source.remaining - Math.abs(points));
      else consumeOldest(Math.abs(points));
      continue;
    }
    if (entry.type === "REDEEM") consumeOldest(Math.abs(Number(entry.reservedDelta || 0)));
    else if ((entry.type === "ADJUST" || entry.type === "REVERSE") && points < 0) consumeOldest(Math.abs(points));
  }

  return batches
    .filter((batch) => batch.type === "EARN" && batch.remaining > 0 && batch.expiresAt && batch.expiresAt <= now)
    .map((batch) => ({ sourceTransactionId: batch.id, points: batch.remaining, expiresAt: batch.expiresAt }));
}
