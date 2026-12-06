const fs = require("fs");
const path = require("path");

const MODEL_DIR = path.resolve(__dirname, "..", "data", "models");
const MODEL_FILE = path.join(MODEL_DIR, "credit-risk-model.json");

function ensureTrainingReady(rawFile) {
  if (!rawFile || !fs.existsSync(rawFile)) {
    const error = new Error("Official UCI dataset not found. Download the XLS from https://archive.ics.uci.edu/dataset/350/default%2Bof%2Bcredit%2Bcard%2Bclients and place it at server/data/raw/default_of_credit_card_clients.xls");
    error.code = "DATASET_MISSING";
    throw error;
  }
}

function sigmoid(value) {
  if (value >= 0) {
    const z = Math.exp(-value);
    return 1 / (1 + z);
  }
  const z = Math.exp(value);
  return z / (1 + z);
}

function readModel() {
  if (!fs.existsSync(MODEL_FILE)) {
    const error = new Error("Risk model has not been trained");
    error.code = "MODEL_NOT_TRAINED";
    throw error;
  }
  let model;
  try { model = JSON.parse(fs.readFileSync(MODEL_FILE, "utf8")); }
  catch { throw new Error("Risk model file is malformed"); }
  return validateModel(model);
}

function validateModel(model) {
  if (!model || !Array.isArray(model.featureSchema) || !model.featureSchema.length ||
    new Set(model.featureSchema).size !== model.featureSchema.length ||
    !Array.isArray(model.coefficients) || model.coefficients.length !== model.featureSchema.length ||
    !model.preprocessing || !Number.isFinite(model.intercept) ||
    !Number.isFinite(model.threshold) || model.threshold < 0 || model.threshold > 1 ||
    !model.coefficients.every(Number.isFinite)) {
    throw new Error("Risk model file is invalid");
  }
  for (const name of model.featureSchema) {
    const prep = model.preprocessing[name];
    if (!prep || !Number.isFinite(prep.mean) || !Number.isFinite(prep.std) || prep.std <= 0 ||
      !Number.isFinite(prep.p01) || !Number.isFinite(prep.p99) || prep.p01 > prep.p99) {
      throw new Error(`Risk model preprocessing is invalid for ${name}`);
    }
  }
  return model;
}

function writeModel(model) {
  fs.mkdirSync(MODEL_DIR, { recursive: true });
  fs.writeFileSync(MODEL_FILE, JSON.stringify(model, null, 2));
  return MODEL_FILE;
}

function predict(model, values) {
  let logit = Number(model.intercept || 0);
  const featureNames = model.featureSchema;
  const contributions = [];
  for (let i = 0; i < featureNames.length; i += 1) {
    const name = featureNames[i];
    const raw = values[name];
    if (typeof raw !== "number" || !Number.isFinite(raw)) throw new Error(`Missing or invalid value for ${name}`);
    const prep = model.preprocessing[name];
    const clipped = Math.max(prep.p01, Math.min(prep.p99, raw));
    const scaled = (clipped - prep.mean) / prep.std;
    const contribution = Number(model.coefficients[i]) * scaled;
    logit += contribution;
    contributions.push({ feature: name, rawValue: raw, clippedValue: clipped, coefficient: Number(model.coefficients[i]), contribution });
  }
  const probability = sigmoid(logit);
  const threshold = model.threshold;
  const riskCategory = probability >= threshold + 0.15 ? "high" : probability >= threshold ? "medium" : "low";
  contributions.sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution));
  return { probability, riskCategory, threshold, modelVersion: model.modelVersion, trainingTimestamp: model.trainingTimestamp, contributions: contributions.slice(0, 5) };
}

module.exports = { MODEL_FILE, ensureTrainingReady, readModel, validateModel, writeModel, predict, sigmoid };
