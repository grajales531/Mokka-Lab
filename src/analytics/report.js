const money = (value) => Number(Number(value || 0).toFixed(2));

export function buildSalesReport(orders = []) {
  const result = {
    orders: orders.length,
    delivered: 0,
    cancelled: 0,
    captured: 0,
    grossRevenue: 0,
    refunds: 0,
    netRevenue: 0,
    discounts: 0,
    taxes: 0,
    tips: 0,
    deliveryFees: 0,
    averageTicket: 0,
    onTimeDelivered: 0,
    lateDelivered: 0,
    byDay: {},
    byChannel: {},
    byFulfillment: {},
  };
  for (const order of orders) {
    if (order.status === "DELIVERED") result.delivered += 1;
    if (order.status === "CANCELLED") result.cancelled += 1;
    const captured = ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(order.payment?.status);
    if (!captured) continue;
    result.captured += 1;
    const amount = Number(order.payment.amount || 0);
    const refunded = (order.payment.refunds || []).filter((refund) => refund.status === "SUCCEEDED").reduce((sum, refund) => sum + Number(refund.amount), 0);
    const net = amount - refunded;
    result.grossRevenue += amount;
    result.refunds += refunded;
    result.netRevenue += net;
    result.discounts += Number(order.discountTotal || 0);
    result.taxes += Number(order.taxTotal || 0);
    result.tips += Number(order.tipTotal ?? order.tipAmount ?? 0);
    result.deliveryFees += Number(order.deliveryFee || 0);
    const day = new Date(order.createdAt).toISOString().slice(0, 10);
    result.byDay[day] = (result.byDay[day] || 0) + net;
    result.byChannel[order.channel] = (result.byChannel[order.channel] || 0) + net;
    result.byFulfillment[order.fulfillmentMode] = (result.byFulfillment[order.fulfillmentMode] || 0) + net;
    if (order.status === "DELIVERED" && order.promisedAt) {
      const deliveredEvent = (order.events || []).findLast?.((event) => event.toStatus === "DELIVERED" || event.type === "DELIVERY_COMPLETED");
      if (deliveredEvent && new Date(deliveredEvent.createdAt) <= new Date(order.promisedAt)) result.onTimeDelivered += 1;
      else if (deliveredEvent) result.lateDelivered += 1;
    }
  }
  for (const key of ["grossRevenue", "refunds", "netRevenue", "discounts", "taxes", "tips", "deliveryFees"]) result[key] = money(result[key]);
  for (const group of [result.byDay, result.byChannel, result.byFulfillment]) for (const key of Object.keys(group)) group[key] = money(group[key]);
  result.averageTicket = result.captured ? money(result.netRevenue / result.captured) : 0;
  return result;
}

export function reconcileCash({ cashPayments = 0, cashRefunds = 0, ledgerSales = 0, ledgerRefunds = 0 } = {}) {
  const expected = money(Number(cashPayments) - Number(cashRefunds));
  const ledger = money(Number(ledgerSales) - Number(ledgerRefunds));
  return { expected, ledger, difference: money(ledger - expected), reconciled: money(ledger - expected) === 0 };
}
