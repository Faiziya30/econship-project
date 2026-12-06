const { expect } = require("chai");
const { checkoutPricing } = require("../lib/checkoutPricing");

describe("checkout pricing", () => {
  it("calculates GST-inclusive totals and free shipping above the threshold", () => {
    const pricing = checkoutPricing([
      { merchantId: "store-a", price: 6000, qty: 1 },
      { merchantId: "store-b", price: 100, qty: 1 },
    ], 0, { applyFees: true });
    expect(pricing.subtotal).to.equal(6100);
    expect(pricing.shipping).to.equal(99);
    expect(pricing.tax).to.equal(930.5);
    expect(pricing.total).to.equal(6199);
  });

  it("allocates coupon discounts across merchant orders without losing cents", () => {
    const pricing = checkoutPricing([
      { merchantId: "store-a", price: 100, qty: 1 },
      { merchantId: "store-b", price: 200, qty: 1 },
    ], 10.01);
    expect(pricing.discount).to.equal(10.01);
    expect(pricing.merchants.reduce((sum, entry) => sum + entry.discount, 0)).to.equal(10.01);
  });
});