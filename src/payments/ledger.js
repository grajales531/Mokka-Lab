import { roundMoney } from "../domain/money.js";

export function paymentProviderForMethod(method) {
  if (method === "CARD") return "MERCADO_PAGO";
  if (method === "CARD_TEST") return "CARD_TEST";
  if (method === "CASH") return "INTERNAL_CASH";
  throw new RangeError("El método de pago no tiene un proveedor configurado.");
}

export function validateRefundAmount(value, paymentAmount, refundedAmount = 0) {
  const amount = roundMoney(value);
  const remaining = roundMoney(Number(paymentAmount) - Number(refundedAmount));
  if (amount <= 0) throw new RangeError("El reembolso debe ser mayor que cero.");
  if (amount > remaining) throw new RangeError(`El reembolso supera el saldo disponible de $${remaining.toFixed(2)}.`);
  return { amount, remaining, resultingRefundedAmount: roundMoney(Number(refundedAmount) + amount) };
}

export function paymentStatusAfterRefund(paymentAmount, resultingRefundedAmount) {
  return resultingRefundedAmount >= roundMoney(paymentAmount) ? "REFUNDED" : "PARTIALLY_REFUNDED";
}

export function fullRefundItems(order, paymentAmount) {
  const items = (order.items || []).map((item) => ({
    orderItemId: item.id,
    description: item.name,
    quantity: item.quantity,
    amount: roundMoney(item.subtotal),
  }));
  const itemTotal = roundMoney(items.reduce((sum, item) => sum + item.amount, 0));
  const adjustment = roundMoney(Number(paymentAmount) - itemTotal);
  if (adjustment !== 0) {
    items.push({
      orderItemId: null,
      description: "Impuestos, envío, propina y ajustes",
      quantity: 1,
      amount: adjustment,
    });
  }
  return items;
}
