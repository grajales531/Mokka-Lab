export function isOperationalPauseActive(pause, now = new Date()) {
  if (!pause || pause.endedAt) return false;
  const startsAt = new Date(pause.startsAt);
  const endsAt = pause.endsAt ? new Date(pause.endsAt) : null;
  return startsAt <= now && (!endsAt || endsAt > now);
}

export function validateOperationalPause(input = {}, now = new Date()) {
  const scope = String(input.alcance || input.scope || "").trim().toUpperCase();
  if (!new Set(["BRANCH", "FULFILLMENT", "STATION"]).has(scope)) throw new RangeError("El alcance de la pausa no es válido.");
  const reason = String(input.motivo || input.reason || "").trim();
  if (reason.length < 5 || reason.length > 500) throw new RangeError("Explica la pausa entre 5 y 500 caracteres.");
  const fulfillmentMode = scope === "FULFILLMENT" ? String(input.modalidad || input.fulfillmentMode || "").trim().toUpperCase() : null;
  if (scope === "FULFILLMENT" && !new Set(["PICKUP", "DINE_IN", "DELIVERY"]).has(fulfillmentMode)) throw new RangeError("Selecciona una modalidad válida.");
  const stationId = scope === "STATION" ? Number(input.estacionId || input.stationId) : null;
  if (scope === "STATION" && (!Number.isInteger(stationId) || stationId <= 0)) throw new RangeError("Selecciona una estación válida.");
  const endsAt = input.terminaEn || input.endsAt ? new Date(input.terminaEn || input.endsAt) : null;
  if (endsAt && (Number.isNaN(endsAt.getTime()) || endsAt <= now || endsAt > new Date(now.getTime() + 30 * 86_400_000))) throw new RangeError("La vigencia de la pausa no es válida.");
  return { scope, fulfillmentMode, stationId, reason, endsAt };
}

export function validateStationCapacity(value) {
  const capacity = Number(value);
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 500) throw new RangeError("La capacidad debe estar entre 1 y 500 tareas simultáneas.");
  return capacity;
}
