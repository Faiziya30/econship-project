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
  catch (error) { throw new Error("Risk model file is malformed"); }
  if (!model.featureSchema?.length || !Array.isArray(model.coefficients) || model.coefficients.length !== model.featureSchema.length) {
    throw new Error("Risk model file is invalid");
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
    const raw = Number(values[name]);
    if (!Number.isFinite(raw)) throw new Error(`Missing or invalid value for ${name}`);
    const mean = Number(model.preprocessing[name].mean);
    const std = Number(model.preprocessing[name].std || 1);
    const scaled = (raw - mean) / std;
    const contribution = Number(model.coefficients[i]) * scaled;
    logit += contribution;
    contributions.push({ feature: name, rawValue: raw, coefficient: Number(model.coefficients[i]), contribution });
  }
  const probability = sigmoid(logit);
  const threshold = Number(model.threshold || 0.5);
  const riskCategory = probability >= threshold + 0.15 ? "high" : probability >= threshold ? "medium" : "low";
  contributions.sort((a, b) => Math.abs(b.contribution) - Math.abs(a.contribution));
  return { probability, riskCategory, threshold, modelVersion: model.modelVersion, trainingTimestamp: model.trainingTimestamp, contributions: contributions.slice(0, 5) };
}

module.exports = { MODEL_FILE, ensureTrainingReady, readModel, writeModel, predict, sigmoid };
