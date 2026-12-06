function isSuccessfullyPaid(order) {
  if (!order) return false;
  return order.paymentStatus === "paid" ||
    order.status === "paid" ||
    order.status === "installment_completed" ||
    order.status === "pay_later_completed";
}

module.exports = { isSuccessfullyPaid };