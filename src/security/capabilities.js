export const CAPABILITIES = Object.freeze({
  BACKOFFICE_ACCESS: "backoffice.access",
  SETTINGS_MANAGE: "settings.manage",
  USERS_MANAGE: "users.manage",
  ORDERS_READ: "orders.read",
  ORDERS_UPDATE: "orders.update",
  PAYMENTS_COLLECT_CASH: "payments.collect_cash",
  PAYMENTS_REFUND: "payments.refund",
  CASH_SHIFTS_MANAGE: "cash_shifts.manage",
  POS_SALES_CREATE: "pos.sales.create",
  PRODUCTS_MANAGE: "products.manage",
  BRANCHES_MANAGE: "branches.manage",
  INVENTORY_UPDATE: "inventory.update",
  PURCHASES_MANAGE: "purchases.manage",
  PURCHASES_APPROVE: "purchases.approve",
  PROMOTIONS_MANAGE: "promotions.manage",
  LOYALTY_ADJUST: "loyalty.adjust",
  DELIVERY_MANAGE: "delivery.manage",
  DELIVERY_EXECUTE: "delivery.execute",
  SUPPORT_MANAGE: "support.manage",
  NOTIFICATIONS_MANAGE: "notifications.manage",
  REPORTS_READ: "reports.read",
  REPORTS_EXPORT: "reports.export",
  REVIEWS_MODERATE: "reviews.moderate",
  SUGGESTIONS_MANAGE: "suggestions.manage",
  AUDIT_READ: "audit.read",
  COMPLIANCE_EXECUTE: "compliance.execute",
  COMPLIANCE_MANAGE: "compliance.manage",
});

const ROLE_CAPABILITIES = Object.freeze({
  CUSTOMER: Object.freeze([]),
  CASHIER: Object.freeze([
    CAPABILITIES.BACKOFFICE_ACCESS,
    CAPABILITIES.ORDERS_READ,
    CAPABILITIES.ORDERS_UPDATE,
    CAPABILITIES.PAYMENTS_COLLECT_CASH,
    CAPABILITIES.CASH_SHIFTS_MANAGE,
    CAPABILITIES.POS_SALES_CREATE,
  ]),
  KITCHEN: Object.freeze([CAPABILITIES.BACKOFFICE_ACCESS, CAPABILITIES.ORDERS_READ, CAPABILITIES.ORDERS_UPDATE, CAPABILITIES.COMPLIANCE_EXECUTE]),
  INVENTORY: Object.freeze([CAPABILITIES.BACKOFFICE_ACCESS, CAPABILITIES.INVENTORY_UPDATE, CAPABILITIES.COMPLIANCE_EXECUTE]),
  PURCHASING: Object.freeze([CAPABILITIES.BACKOFFICE_ACCESS, CAPABILITIES.PURCHASES_MANAGE, CAPABILITIES.INVENTORY_UPDATE, CAPABILITIES.COMPLIANCE_EXECUTE]),
  DELIVERY: Object.freeze([CAPABILITIES.BACKOFFICE_ACCESS, CAPABILITIES.ORDERS_READ, CAPABILITIES.DELIVERY_EXECUTE]),
  MANAGER: Object.freeze(Object.values(CAPABILITIES).filter((capability) => ![CAPABILITIES.AUDIT_READ, CAPABILITIES.USERS_MANAGE].includes(capability))),
  ADMIN: Object.freeze(Object.values(CAPABILITIES)),
});

export function hasCapability(role, capability) {
  return Boolean(ROLE_CAPABILITIES[role]?.includes(capability));
}

export function capabilitiesForRole(role) {
  return [...(ROLE_CAPABILITIES[role] || [])];
}
