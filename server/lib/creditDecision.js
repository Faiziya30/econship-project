const DEFAULT_HIGH_RETURN_RATE = 0.3;
const DEFAULT_DEPOSIT_PERCENT = 20;

function addReason(reasons, code, message, severity = "warning") {
  reasons.push({ code, message, severity });
}

function evaluate({ customer = {}, score, merchantPolicy = {}, cart, paymentOption, creditLimit = 0 }) {
  if (!cart || !Array.isArray(cart.items) || cart.items.length === 0) {
    throw new TypeError("A non-empty, server-priced cart is required");
  }
  if (!["pay_now", "pay_later", "installment"].includes(paymentOption)) {
    throw new TypeError("A supported payment option is required");
  }

  const amount = cart.items.reduce((total, item) => {
    const price = Number(item.price);
    const quantity = Number(item.qty);
    if (!Number.isFinite(price) || price < 0 || !Number.isInteger(quantity) || quantity < 1) {
      throw new TypeError("Cart items must have valid server-priced amounts and quantities");
    }
    return total + price * quantity;
  }, 0) + Math.max(0, Number(cart.shipping) || 0) - Math.max(0, Number(cart.discount) || 0);
  const customerScore = Number.isFinite(Number(score)) ? Number(score) : 50;
  const availableCredit = Math.max(0, Number(creditLimit) || 0);
  const reasons = [];
  const alternatives = paymentOption === "pay_now"
    ? []
    : [{ paymentOption: "pay_now", label: "Pay now" }];

  if (paymentOption === "pay_now") {
    return { decision: "auto_approve", reasons, requiredDeposit: 0, maxEligibleAmount: amount, alternatives };
  }

  if (customer.merchantBlocked === true) {
    addReason(reasons, "MERCHANT_BLOCKED_CUSTOMER", "This store has disabled credit payments for your account.", "critical");
    return { decision: "decline", reasons, requiredDeposit: 0, maxEligibleAmount: 0, alternatives };
  }

  const optionEnabled = paymentOption === "installment"
    ? merchantPolicy.installmentEnabled !== false
    : merchantPolicy.payLaterEnabled !== false;
  if (!optionEnabled) {
    addReason(reasons, "MERCHANT_DISABLED_OPTION", "This store does not offer the selected payment option.", "critical");
    return { decision: "decline", reasons, requiredDeposit: 0, maxEligibleAmount: 0, alternatives };
  }

  const minimumScore = paymentOption === "installment"
    ? Number(merchantPolicy.minScoreInstallment ?? 40)
    : Number(merchantPolicy.minScorePayLater ?? 70);
  const merchantLimit = Math.max(0, Number(merchantPolicy.maxOrderValueForBNPL ?? 100000));
  const maxEligibleAmount = Math.min(merchantLimit, availableCredit);

  if (amount > merchantLimit) {
    addReason(reasons, "ORDER_EXCEEDS_MERCHANT_LIMIT", "The order is above this store's limit for credit payments.", "critical");
  }

  let decision = "auto_approve";
  let requiredDeposit = 0;
  if (customerScore < minimumScore) {
    const depositThreshold = merchantPolicy.requireDepositBelowScore;
    if (depositThreshold != null && customerScore >= Number(depositThreshold)) {
      const depositPercent = Math.min(100, Math.max(0, Number(merchantPolicy.depositPercent ?? DEFAULT_DEPOSIT_PERCENT)));
      requiredDeposit = Math.round(amount * depositPercent) / 100;
      decision = "deposit_required";
      addReason(reasons, "DEPOSIT_REQUIRED", `A ${depositPercent}% deposit is required for this payment option.`);
      alternatives.unshift({ paymentOption: "deposit", label: `Pay ${depositPercent}% deposit` });
    } else {
      decision = "decline";
      addReason(reasons, "SCORE_BELOW_MIN", `A score of ${minimumScore} is required for this payment option.`, "critical");
    }
  }

  if (amount - requiredDeposit > availableCredit) {
    decision = "decline";
    addReason(reasons, "INSUFFICIENT_CREDIT_LIMIT", "The amount requested is above your available credit.", "critical");
  }

  if (amount > merchantLimit) decision = "decline";

  const highReturnRate = Number(merchantPolicy.highReturnRateThreshold ?? DEFAULT_HIGH_RETURN_RATE);
  const riskReasons = [];
  if (customer.recentLatePayment === true) {
    addReason(riskReasons, "RECENT_LATE_PAYMENT", "A recent late payment requires a closer review.");
  }
  if (Number(customer.returnRate) >= highReturnRate) {
    addReason(riskReasons, "HIGH_RETURN_RATE", "Your recent return rate requires a closer review.");
  }
  reasons.push(...riskReasons);

  if (decision === "auto_approve") {
    const autoAcceptAboveScore = merchantPolicy.autoAcceptAboveScore;
    if (autoAcceptAboveScore == null || customerScore < Number(autoAcceptAboveScore) || riskReasons.length > 0) {
      decision = "manual_review";
      addReason(reasons, "SCORE_IN_REVIEW_BAND", "This request needs a merchant review before it can be approved.");
    } else {
      addReason(reasons, "SCORE_ABOVE_AUTO", "Your score meets this store's automatic approval threshold.", "info");
    }
  }

  return { decision, reasons, requiredDeposit, maxEligibleAmount, alternatives };
}

module.exports = { evaluate };