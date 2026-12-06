const { expect } = require("chai");
const path = require("path");
const { isSuccessfullyPaid } = require("../lib/paymentLifecycle");
const { ensureTrainingReady, validateModel, predict } = require("../lib/riskModel");

function validModel() {
  const featureSchema = [
    "LIMIT_BAL", "PAY_0", "PAY_2", "PAY_3", "PAY_4", "PAY_5", "PAY_6",
    "BILL_AMT1", "BILL_AMT2", "BILL_AMT3", "BILL_AMT4", "BILL_AMT5", "BILL_AMT6",
    "PAY_AMT1", "PAY_AMT2", "PAY_AMT3", "PAY_AMT4", "PAY_AMT5", "PAY_AMT6",
  ];
  return validateModel({
    featureSchema,
    coefficients: featureSchema.map(() => 0.1),
    intercept: -0.5,
    threshold: 0.25,
    preprocessing: Object.fromEntries(featureSchema.map((name) => [name, { mean: 0, std: 1, p01: -10, p99: 10 }])),
  });
}

describe("payment lifecycle and UCI risk model", function () {
  it("counts placed orders with paid paymentStatus as successful payment", function () {
    expect(isSuccessfullyPaid({ status: "placed", paymentStatus: "paid" })).to.equal(true);
    expect(isSuccessfullyPaid({ status: "payment_pending", paymentStatus: "requires_payment" })).to.equal(false);
  });

  it("returns a useful missing-dataset error", function () {
    expect(() => ensureTrainingReady(path.join(__dirname, "missing.xls"))).to.throw(/Dataset not found|Official UCI dataset not found/);
  });

  it("loads the trained model and predicts from all 19 valid features", function () {
    const model = validModel();
    const values = Object.fromEntries(model.featureSchema.map((name) => [name, 0]));
    const result = predict(model, values);
    expect(result.probability).to.be.within(0, 1);
    expect(["low", "medium", "high"]).to.include(result.riskCategory);
    expect(result.contributions).to.have.length.at.most(5);
  });

  it("rejects malformed or missing prediction features", function () {
    const model = validModel();
    expect(() => predict(model, {})).to.throw(/Missing or invalid value/);
  });

  it("uses the training-time percentile clipping for inference", function () {
    const model = validateModel({
      featureSchema: ["LIMIT_BAL"],
      coefficients: [1],
      intercept: 0,
      threshold: 0.5,
      preprocessing: { LIMIT_BAL: { mean: 5, std: 2, p01: 0, p99: 10 } },
    });
    const result = predict(model, { LIMIT_BAL: 100 });
    expect(result.contributions[0].rawValue).to.equal(100);
    expect(result.contributions[0].clippedValue).to.equal(10);
    expect(result.probability).to.equal(1 / (1 + Math.exp(-2.5)));
  });

  it("rejects string-valued features and malformed preprocessing metadata", function () {
    const model = validModel();
    expect(() => predict(model, { ...Object.fromEntries(model.featureSchema.map((name) => [name, 0])), [model.featureSchema[0]]: "300000" })).to.throw(/Missing or invalid value/);
    expect(() => validateModel({ featureSchema: ["LIMIT_BAL"], coefficients: [1], intercept: 0, threshold: 0.5, preprocessing: { LIMIT_BAL: { mean: 0, std: 0, p01: 0, p99: 1 } } })).to.throw(/preprocessing is invalid/);
  });
});
