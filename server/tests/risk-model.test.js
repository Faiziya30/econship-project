const { expect } = require("chai");
const fs = require("fs");
const path = require("path");
const { isSuccessfullyPaid } = require("../lib/paymentLifecycle");
const { ensureTrainingReady, readModel, predict } = require("../lib/riskModel");

describe("payment lifecycle and UCI risk model", function () {
  it("counts placed orders with paid paymentStatus as successful payment", function () {
    expect(isSuccessfullyPaid({ status: "placed", paymentStatus: "paid" })).to.equal(true);
    expect(isSuccessfullyPaid({ status: "payment_pending", paymentStatus: "requires_payment" })).to.equal(false);
  });

  it("returns a useful missing-dataset error", function () {
    expect(() => ensureTrainingReady(path.join(__dirname, "missing.xls"))).to.throw(/Dataset not found|Official UCI dataset not found/);
  });

  it("loads the trained model and predicts from all 19 valid features", function () {
    const model = readModel();
    const values = Object.fromEntries(model.featureSchema.map((name, index) => [name, index === 0 ? 300000 : 0]));
    const result = predict(model, values);
    expect(result.probability).to.be.within(0, 1);
    expect(["low", "medium", "high"]).to.include(result.riskCategory);
    expect(result.contributions).to.have.length.at.most(5);
  });

  it("rejects malformed or missing prediction features", function () {
    const model = readModel();
    expect(() => predict(model, {})).to.throw(/Missing or invalid value/);
  });
});
