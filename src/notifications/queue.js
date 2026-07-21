export function renderNotificationTemplate(template, payload = {}) {
  const render = (value) => value == null ? null : String(value).replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_match, key) => String(payload[key] ?? ""));
  return { subject: render(template.subjectTemplate), body: render(template.bodyTemplate) };
}

export function notificationRetryAt(attempts, now = new Date()) {
  const minutes = Math.min(24 * 60, 2 ** Math.max(0, Number(attempts)));
  return new Date(now.getTime() + minutes * 60_000);
}

export function notificationPreferenceAllows(preference, eventType, channel) {
  if (channel === "IN_APP" && !preference.inAppEnabled) return false;
  if (channel === "EMAIL" && !preference.emailEnabled) return false;
  if (eventType.startsWith("ORDER_") && !preference.orderUpdates) return false;
  if (eventType.startsWith("DELIVERY_") && !preference.deliveryUpdates) return false;
  if (eventType.startsWith("SUPPORT_") && !preference.supportUpdates) return false;
  if (eventType.startsWith("MARKETING_") && !preference.marketing) return false;
  return true;
}
