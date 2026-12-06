const { expect } = require("chai");
const { evaluate } = require("../lib/creditDecision");
const { CREDIT_TIERS, creditLimitForScore } = require("../config/creditTiers");

const cart = { items: [{ productId: "product-1", price: 1000, qty: 1 }] };

function policy(overrides = {}) {
  return {
    payLaterEnabled: true,
    installmentEnabled: true,
    minScorePayLater: 60,
    minScoreInstallment: 40,
    autoAcceptAboveScore: 80,
    requireDepositBelowScore: 50,
    maxOrderValueForBNPL: 5000,
    ...overrides,
  };
}

function decide(overrides = {}) {
  return evaluate({
    customer: {},
    score: 85,
    merchantPolicy: policy(),
    cart,
    paymentOption: "pay_later",
    creditLimit: 5000,
    ...overrides,
  });
}

describe("credit decision engine", () => {
  it("auto-approves at the configured score threshold", () => {
    const result = decide({ score: 80 });
    expect(result.decision).to.equal("auto_approve");
    expect(result.reasons.map((reason) => reason.code)).to.include("SCORE_ABOVE_AUTO");
  });

  it("requires manual review at the minimum score when below auto approval", () => {
    const result = decide({ score: 60 });
    expect(result.decision).to.equal("manual_review");
    expect(result.reasons.map((reason) => reason.code)).to.include("SCORE_IN_REVIEW_BAND");
  });

  it("declines scores below the minimum when no deposit band applies", () => {
    const result = decide({ score: 49 });
    expect(result.decision).to.equal("decline");
    expect(result.reasons.map((reason) => reason.code)).to.include("SCORE_BELOW_MIN");
  });

  it("requires the configured deposit at the deposit threshold", () => {
    const result = decide({ score: 50 });
    expect(result.decision).to.equal("deposit_required");
    expect(result.requiredDeposit).to.equal(200);
    expect(result.reasons.map((reason) => reason.code)).to.include("DEPOSIT_REQUIRED");
  });

  it("declines orders above the merchant limit", () => {
    const result = decide({ cart: { items: [{ price: 6000, qty: 1 }] } });
    expect(result.decision).to.equal("decline");
    expect(result.reasons.map((reason) => reason.code)).to.include("ORDER_EXCEEDS_MERCHANT_LIMIT");
  });

  it("declines when available credit is insufficient, including a zero limit", () => {
    const result = decide({ creditLimit: 0 });
    expect(result.decision).to.equal("decline");
    expect(result.reasons.map((reason) => reason.code)).to.include("INSUFFICIENT_CREDIT_LIMIT");
    expect(result.maxEligibleAmount).to.equal(0);
  });

  it("declines options disabled by the merchant", () => {
    const result = decide({ merchantPolicy: policy({ payLaterEnabled: false }) });
    expect(result.decision).to.equal("decline");
    expect(result.reasons.map((reason) => reason.code)).to.include("MERCHANT_DISABLED_OPTION");
  });

  it("routes recent late payments and high return rates to review", () => {
    const latePayment = decide({ customer: { recentLatePayment: true } });
    const highReturns = decide({ customer: { returnRate: 0.3 } });
    expect(latePayment.decision).to.equal("manual_review");
    expect(latePayment.reasons.map((reason) => reason.code)).to.include("RECENT_LATE_PAYMENT");
    expect(highReturns.decision).to.equal("manual_review");
    expect(highReturns.reasons.map((reason) => reason.code)).to.include("HIGH_RETURN_RATE");
  });

  it("evaluates each merchant's cart independently in a split checkout", () => {
    const first = decide({ cart: { items: [{ price: 600, qty: 1 }] }, creditLimit: 1000 });
    const second = decide({ cart: { items: [{ price: 700, qty: 1 }] }, creditLimit: 1000 });
    expect(first.decision).to.equal("auto_approve");
    expect(second.decision).to.equal("auto_approve");
    expect(first.maxEligibleAmount).to.equal(1000);
    expect(second.maxEligibleAmount).to.equal(1000);
  });

  it("maps exact score tier thresholds to their configured limits", () => {
    for (const tier of CREDIT_TIERS) {
      expect(creditLimitForScore(tier.minScore)).to.equal(tier.limit);
    }
    expect(creditLimitForScore(0)).to.equal(0);
    expect(creditLimitForScore(100)).to.equal(CREDIT_TIERS[0].limit);
  });
});