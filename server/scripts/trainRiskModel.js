require("dotenv").config();
const fs = require("fs");
const path = require("path");
const XLSX = require("xlsx");
const { ensureTrainingReady, writeModel, sigmoid } = require("../lib/riskModel");

const RAW_FILE = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.resolve(__dirname, "..", "data", "raw", "default_of_credit_card_clients.xls");

const FEATURES = [
  "LIMIT_BAL","PAY_0","PAY_2","PAY_3","PAY_4","PAY_5","PAY_6",
  "BILL_AMT1","BILL_AMT2","BILL_AMT3","BILL_AMT4","BILL_AMT5","BILL_AMT6",
  "PAY_AMT1","PAY_AMT2","PAY_AMT3","PAY_AMT4","PAY_AMT5","PAY_AMT6"
];
const TARGET = "default payment next month";

function stableRows(workbook) {
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: null, raw: true });
  if (!rows.length) throw new Error("The dataset sheet is empty");
  const normalized = new Map(rows.map((row) => [String(row["ID"] ?? row["Id"] ?? ""), row]));
  return { rows, normalizedIds: normalized.size };
}

function stratifiedSplit(rows, seed = 2026) {
  let value = seed >>> 0;
  const random = () => { value = (value * 1664525 + 1013904223) >>> 0; return value / 4294967296; };
  const buckets = new Map();
  for (const row of rows) {
    const y = Number(row[TARGET]);
    if (!buckets.has(y)) buckets.set(y, []);
    buckets.get(y).push(row);
  }
  const train = [], validation = [], test = [];
  for (const bucket of buckets.values()) {
    for (let i = bucket.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [bucket[i], bucket[j]] = [bucket[j], bucket[i]];
    }
    const nTest = Math.floor(bucket.length * 0.15);
    const nValidation = Math.floor(bucket.length * 0.15);
    test.push(...bucket.slice(0, nTest));
    validation.push(...bucket.slice(nTest, nTest + nValidation));
    train.push(...bucket.slice(nTest + nValidation));
  }
  return { train, validation, test, random };
}

function quantile(sorted, q) { if (!sorted.length) return 0; const pos = (sorted.length - 1) * q; const base = Math.floor(pos); const rest = pos - base; return sorted[base + 1] !== undefined ? sorted[base] + rest * (sorted[base + 1] - sorted[base]) : sorted[base]; }

function preprocess(train) {
  const stats = {}; const preprocessing = {}; const outliers = {};
  for (const name of FEATURES) {
    const values = train.map((row) => Number(row[name])).filter(Number.isFinite);
    const sorted = [...values].sort((a, b) => a - b);
    const mean = values.reduce((sum, value) => sum + value, 0) / Math.max(1, values.length);
    const variance = values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / Math.max(1, values.length);
    const std = Math.sqrt(variance) || 1;
    const p01 = quantile(sorted, 0.01); const p99 = quantile(sorted, 0.99);
    let clipped = 0;
    preprocessing[name] = { mean, std, p01, p99 };
    stats[name] = { mean, std, min: sorted[0], max: sorted[sorted.length - 1], p01, p99 };
    for (const row of train) { const value = Number(row[name]); if (value < p01 || value > p99) clipped += 1; }
    outliers[name] = { clippedTrainValues: clipped, method: "1st/99th percentile clipping for training and inference" };
  }
  return { preprocessing, stats, outliers };
}

function matrixRow(row, preprocessing) {
  return FEATURES.map((name) => {
    const raw = Number(row[name]);
    const p = preprocessing[name];
    const clipped = Math.max(p.p01, Math.min(p.p99, raw));
    return (clipped - p.mean) / p.std;
  });
}

function train(rows, preprocessing) {
  const coefficients = new Array(FEATURES.length).fill(0);
  let intercept = 0;
  for (let epoch = 0; epoch < 250; epoch += 1) {
    let interceptGradient = 0;
    const coefficientGradients = new Array(FEATURES.length).fill(0);
    for (let i = 0; i < rows.length; i += 1) {
      const x = matrixRow(rows[i], preprocessing);
      const y = Number(rows[i][TARGET]);
      const probability = sigmoid(intercept + x.reduce((sum, value, index) => sum + coefficients[index] * value, 0));
      const error = probability - y;
      interceptGradient += error;
      for (let j = 0; j < coefficients.length; j += 1) coefficientGradients[j] += error * x[j];
    }
    const learningRate = 0.5;
    intercept -= learningRate * interceptGradient / rows.length;
    for (let j = 0; j < coefficients.length; j += 1) {
      const gradient = coefficientGradients[j] / rows.length + 0.0005 * coefficients[j];
      coefficients[j] -= learningRate * gradient;
    }
  }
  return { coefficients, intercept };
}

function confusion(predictions, threshold) {
  let tp = 0, tn = 0, fp = 0, fn = 0;
  for (const result of predictions) { const predicted = result.probability >= threshold ? 1 : 0; if (predicted === 1 && result.target === 1) tp += 1; else if (predicted === 0 && result.target === 0) tn += 1; else if (predicted === 1 && result.target === 0) fp += 1; else fn += 1; }
  const precision = tp / Math.max(1, tp + fp); const recall = tp / Math.max(1, tp + fn); const accuracy = (tp + tn) / Math.max(1, tp + tn + fp + fn); const f1 = precision + recall ? 2 * precision * recall / (precision + recall) : 0;
  return { tp, tn, fp, fn, precision, recall, f1, accuracy };
}

function aucRanking(predictions) {
  const positives = predictions.filter((item) => item.target === 1).map((item) => item.probability);
  const negatives = predictions.filter((item) => item.target === 0).map((item) => item.probability);
  if (!positives.length || !negatives.length) return 0;
  let concordant = 0, ties = 0;
  for (const positive of positives) for (const negative of negatives) { if (positive > negative) concordant += 1; else if (positive === negative) ties += 1; }
  return (concordant + 0.5 * ties) / (positives.length * negatives.length);
}

function averagePrecision(predictions) {
  const sorted = [...predictions].sort((a, b) => b.probability - a.probability);
  let relevant = 0, totalRelevant = predictions.filter((item) => item.target === 1).length;
  if (!totalRelevant) return 0;
  let precisionSum = 0;
  for (let i = 0; i < sorted.length; i += 1) {
    if (sorted[i].target === 1) { relevant += 1; precisionSum += relevant / (i + 1); }
  }
  return precisionSum / totalRelevant;
}

function selectThreshold(predictions) {
  let best = { threshold: 0.5, f1: -1 };
  for (let i = 1; i <= 99; i += 1) { const threshold = i / 100; const metrics = confusion(predictions, threshold); if (metrics.f1 > best.f1) best = { threshold, f1: metrics.f1 }; }
  return best.threshold;
}

function main() {
  ensureTrainingReady(RAW_FILE);
  const workbook = XLSX.readFile(RAW_FILE);
  const sheetRows = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], { defval: null, raw: true, header: 1 });
  const headerRow = sheetRows.find((row) => row.includes("LIMIT_BAL") && row.includes("default payment next month"));
  if (!headerRow) throw new Error("Official dataset headers were not found");
  const headerIndex = sheetRows.indexOf(headerRow);
  const rows = sheetRows.slice(headerIndex + 1).map((values) => Object.fromEntries(headerRow.map((header, index) => [header, values[index]])));
  const missing = {}; const invalidTargets = [];
  for (const name of ["ID", ...FEATURES, TARGET]) missing[name] = rows.filter((row) => row[name] === null || row[name] === undefined || row[name] === "").length;
  const valid = rows.filter((row) => FEATURES.every((name) => Number.isFinite(Number(row[name]))) && [0, 1].includes(Number(row[TARGET])));
  invalidTargets.push(...rows.filter((row) => ![0, 1].includes(Number(row[TARGET]))).map((row) => row["ID"] ?? null));
  const unique = new Map(valid.map((row) => [String(row["ID"] ?? JSON.stringify(row)), row]));
  const deduplicated = [...unique.values()];
  if (deduplicated.length < 100) throw new Error(`Only ${deduplicated.length} valid records remain; expected at least 100`);

  const split = stratifiedSplit(deduplicated);
  const { preprocessing, stats, outliers } = preprocess(split.train);
  const trained = train(split.train, preprocessing);
  const validationPredictions = split.validation.map((row) => ({ target: Number(row[TARGET]), probability: sigmoid(trained.intercept + matrixRow(row, preprocessing).reduce((sum, value, index) => sum + trained.coefficients[index] * value, 0)) }));
  const threshold = selectThreshold(validationPredictions);
  const testPredictions = split.test.map((row) => ({ target: Number(row[TARGET]), probability: sigmoid(trained.intercept + matrixRow(row, preprocessing).reduce((sum, value, index) => sum + trained.coefficients[index] * value, 0)) }));
  const metrics = confusion(testPredictions, threshold);
  metrics.rocAuc = aucRanking(testPredictions);
  metrics.prAuc = averagePrecision(testPredictions);
  const majority = split.test.filter((row) => Number(row[TARGET]) === 0).length >= split.test.length / 2 ? 0 : 1;
  const majorityAccuracy = split.test.filter((row) => Number(row[TARGET]) === majority).length / split.test.length;

  const counts = deduplicated.reduce((acc, row) => { acc[Number(row[TARGET])] = (acc[Number(row[TARGET])] || 0) + 1; return acc; }, { 0: 0, 1: 0 });
  const model = {
    modelVersion: `uci-logit-v1-${new Date().toISOString().slice(0, 10)}`,
    trainingTimestamp: new Date().toISOString(),
    seed: 2026,
    featureSchema: FEATURES,
    preprocessing,
    coefficients: trained.coefficients,
    intercept: trained.intercept,
    threshold,
    metrics: { ...metrics, majorityClassBaseline: { majority, accuracy: majorityAccuracy } },
    calibration: { method: "raw-logistic-score", note: "Estimated probabilities are logistic model scores, not calibrated real-world default rates", bins: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1].map((start, index, edges) => { const end = edges[index + 1]; if (end === undefined) return null; const items = testPredictions.filter((item) => item.probability >= start && item.probability < end); return items.length ? { from: start, to: end, count: items.length, observedDefaultRate: items.filter((item) => item.target === 1).length / items.length } : null; }).filter(Boolean) },
    dataset: { source: "UCI Default of Credit Card Clients", doi: "10.24432/C55S3H", recordCount: deduplicated.length, featureCount: FEATURES.length, missingValueCounts: missing, duplicateRecordCount: rows.length - deduplicated.length, invalidTargetCount: invalidTargets.length, classDistribution: counts, featureStatistics: stats, outliers },
    excludedFeatures: ["ID", "SEX", "AGE", "EDUCATION", "MARRIAGE"],
  };
  const modelFile = writeModel(model);
  console.log(JSON.stringify({ success: true, modelFile, recordCount: deduplicated.length, metrics: model.metrics, threshold }, null, 2));
}

try { main(); } catch (error) { console.error(JSON.stringify({ success: false, code: error.code || "TRAINING_FAILED", message: error.message }, null, 2)); process.exit(1); }
