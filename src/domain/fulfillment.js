const WEEKDAYS = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];

function validationError(message, status = 400) {
  return Object.assign(new Error(message), { status });
}

function integer(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) ? parsed : fallback;
}

function localDateParts(date, timeZone) {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const values = Object.fromEntries(formatter.formatToParts(date).map((part) => [part.type, part.value]));
  const localDate = new Date(Date.UTC(Number(values.year), Number(values.month) - 1, Number(values.day)));
  return {
    dateKey: `${values.year}-${values.month}-${values.day}`,
    weekday: WEEKDAYS[localDate.getUTCDay()],
    minutes: Number(values.hour) * 60 + Number(values.minute),
    seconds: Number(values.second),
  };
}

function minutes(value) {
  const [hours, minute] = String(value || "").split(":").map(Number);
  if (!Number.isInteger(hours) || !Number.isInteger(minute) || hours < 0 || hours > 23 || minute < 0 || minute > 59) {
    throw validationError("La sucursal tiene un horario inválido.", 500);
  }
  return hours * 60 + minute;
}

function dateKey(value) {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value || "").slice(0, 10);
}

export function isServiceTimeOpen(date, { timeZone, regularHours = [], specialHours = [] }) {
  const local = localDateParts(date, timeZone);
  const special = specialHours.find((entry) => dateKey(entry.date) === local.dateKey);
  const hours = special || regularHours.find((entry) => entry.weekday === local.weekday);
  if (!hours || hours.isClosed || !hours.opensAt || !hours.closesAt) return false;
  const opens = minutes(hours.opensAt);
  const closes = minutes(hours.closesAt);
  if (opens === closes) return true;
  if (opens < closes) return local.minutes >= opens && local.minutes < closes;
  return local.minutes >= opens || local.minutes < closes;
}

export function resolveRequestedServiceTime(input, options = {}) {
  const now = options.now instanceof Date ? options.now : new Date(options.now || Date.now());
  const leadTimeMinutes = Math.max(0, integer(options.leadTimeMinutes, 0));
  const requested = input === undefined || input === null || input === "" ? null : new Date(input);
  if (!requested) {
    return { scheduledFor: null, promisedAt: new Date(now.getTime() + leadTimeMinutes * 60_000), scheduled: false };
  }
  if (Number.isNaN(requested.getTime())) throw validationError("La fecha programada no es válida.");
  if (!options.allowScheduledOrders) throw validationError("Los pedidos programados no están habilitados.", 409);

  const minimum = new Date(now.getTime() + leadTimeMinutes * 60_000);
  if (requested < minimum) throw validationError(`Selecciona un horario con al menos ${leadTimeMinutes} minutos de anticipación.`, 409);
  const maxDays = Math.max(1, integer(options.maxScheduledDays, 7));
  if (requested > new Date(now.getTime() + maxDays * 86_400_000)) {
    throw validationError(`Sólo puedes programar con hasta ${maxDays} días de anticipación.`, 409);
  }

  const intervalMinutes = Math.max(1, integer(options.orderIntervalMinutes, 15));
  const local = localDateParts(requested, options.timeZone || "America/Mexico_City");
  if (local.minutes % intervalMinutes !== 0 || local.seconds !== 0 || requested.getUTCMilliseconds() !== 0) {
    throw validationError(`El horario debe coincidir con intervalos de ${intervalMinutes} minutos.`);
  }
  if (!isServiceTimeOpen(requested, options)) throw validationError("La sucursal está cerrada en el horario seleccionado.", 409);
  return { scheduledFor: requested, promisedAt: requested, scheduled: true };
}

export function capacityWindow(date, intervalMinutes = 15) {
  const interval = Math.max(1, integer(intervalMinutes, 15)) * 60_000;
  const start = new Date(Math.floor(date.getTime() / interval) * interval);
  return { start, end: new Date(start.getTime() + interval) };
}
