const DELIVERY_TRANSITIONS = Object.freeze({
  PENDING_ASSIGNMENT: new Set(["ASSIGNED", "CANCELLED"]),
  ASSIGNED: new Set(["PICKED_UP", "CANCELLED"]),
  PICKED_UP: new Set(["IN_TRANSIT", "FAILED"]),
  IN_TRANSIT: new Set(["DELIVERED", "FAILED"]),
  FAILED: new Set(["ASSIGNED", "CANCELLED"]),
  DELIVERED: new Set(),
  CANCELLED: new Set(),
});

export function canTransitionDelivery(from, to) {
  return Boolean(DELIVERY_TRANSITIONS[from]?.has(to));
}

export function haversineDistanceKm(origin, destination) {
  const raw = [origin?.latitude, origin?.longitude, destination?.latitude, destination?.longitude];
  if (raw.some((value) => value === null || value === undefined || value === "")) return null;
  const values = raw.map(Number);
  if (!values.every(Number.isFinite)) return null;
  const [lat1, lon1, lat2, lon2] = values.map((value) => value * Math.PI / 180);
  const a = Math.sin((lat2 - lat1) / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin((lon2 - lon1) / 2) ** 2;
  return Number((6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
}

export function evaluateDeliveryCoverage(branch, address, radiusKm) {
  const radius = Number(radiusKm);
  if (!Number.isFinite(radius) || radius <= 0) return { status: "NOT_CONFIGURED", distanceKm: null, radiusKm: null, covered: null };
  const distanceKm = haversineDistanceKm(branch, address);
  if (distanceKm === null) return { status: "REVIEW_REQUIRED", distanceKm: null, radiusKm: radius, covered: null };
  return { status: distanceKm <= radius ? "COVERED" : "OUT_OF_RANGE", distanceKm, radiusKm: radius, covered: distanceKm <= radius };
}

export function deliveryRecipientSnapshot(details, accessAllowed) {
  if (!accessAllowed || !details) return null;
  return {
    recipientName: details.recipientName || null,
    phone: details.phone || null,
    line1: details.line1 || null,
    line2: details.line2 || null,
    city: details.city || null,
    postalCode: details.postalCode || null,
    instructions: details.instructions || null,
    latitude: details.latitude ?? null,
    longitude: details.longitude ?? null,
  };
}
