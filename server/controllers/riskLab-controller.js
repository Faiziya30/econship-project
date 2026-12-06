const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const XLSX = require("xlsx");
const { readModel, predict, ensureTrainingReady } = require("../lib/riskModel");

const RAW_FILE = path.resolve(__dirname, "..", "data", "raw", "default_of_credit_card_clients.xls");
const FEATURE_SCHEMA = [
  "LIMIT_BAL", "PAY_0", "PAY_2", "PAY_3", "PAY_4", "PAY_5", "PAY_6",
  "BILL_AMT1", "BILL_AMT2", "BILL_AMT3", "BILL_AMT4", "BILL_AMT5", "BILL_AMT6",
  "PAY_AMT1", "PAY_AMT2", "PAY_AMT3", "PAY_AMT4", "PAY_AMT5", "PAY_AMT6",
];
let training = null;

function readDatasetRows() {
  const workbook = XLSX.readFile(RAW_FILE);
  const sheetRows = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], {
    defval: null,
    raw: true,
    header: 1,
  });
  const headerRow = sheetRows.find((row) =>
    row.includes("LIMIT_BAL") && row.includes("default payment next month")
  );
  if (!headerRow) {
    const error = new Error("Official dataset headers were not found");
    error.code = "DATASET_SCHEMA_INVALID";
    throw error;
  }
  const headerIndex = sheetRows.indexOf(headerRow);
  return sheetRows.slice(headerIndex + 1)
    .map((values) => Object.fromEntries(headerRow.map((header, index) => [header, values[index]])))
    .filter((row) => row.ID !== null && row.ID !== undefined && row.ID !== "");
}

function validDatasetRows(rows) {
  const valid = rows.filter((row) => FEATURE_SCHEMA.every((feature) => Number.isFinite(Number(row[feature]))) &&
    [0, 1].includes(Number(row["default payment next month"])));
  if (!valid.length) {
    const error = new Error("The UCI workbook contains no valid model records");
    error.code = "DATASET_NO_VALID_RECORDS";
    throw error;
  }
  return valid;
}

exports.dataset = async (req, res) => {
  try { ensureTrainingReady(RAW_FILE); } catch (error) { return res.status(404).json({ success: false, code: error.code, message: error.message }); }
  const sourceRows = readDatasetRows();
  const rows = validDatasetRows(sourceRows);
  const target = "default payment next month";
  const counts = rows.reduce((acc, row) => { const value = Number(row[target]); acc[value] = (acc[value] || 0) + 1; return acc; }, { 0: 0, 1: 0 });
  const missing = {};
  for (const key of Object.keys(sourceRows[0] || {})) missing[key] = sourceRows.filter((row) => row[key] === null || row[key] === undefined || row[key] === "").length;
  const unique = new Set(rows.map((row) => JSON.stringify(row)));
  const featureStatistics = Object.fromEntries(FEATURE_SCHEMA.map((feature) => {
    const values = rows.map((row) => Number(row[feature])).sort((a, b) => a - b);
    return [feature, { min: values[0], max: values[values.length - 1], mean: values.reduce((sum, value) => sum + value, 0) / values.length }];
  }));
  return res.json({ success: true, dataset: { name: "Default of Credit Card Clients", sourceUrl: "https://archive.ics.uci.edu/dataset/350/default%2Bof%2Bcredit%2Bcard%2Bclients", doi: "10.24432/C55S3H", licence: "CC BY 4.0", recordCount: rows.length, excludedRecordCount: sourceRows.length - rows.length, featureCount: FEATURE_SCHEMA.length, missing, duplicateRecordCount: rows.length - unique.size, classDistribution: counts, featureStatistics, excludedFeatures: ["ID", "SEX", "AGE", "EDUCATION", "MARRIAGE"] } });
};

exports.samples = async (req, res) => {
  try { ensureTrainingReady(RAW_FILE); } catch (error) { return res.status(404).json({ success: false, code: error.code, message: error.message }); }
  const rows = validDatasetRows(readDatasetRows());
  const sampleIndexes = [0, Math.floor(rows.length / 2), rows.length - 1];
  const samples = sampleIndexes.map((rowIndex, sampleIndex) => {
    const row = rows[rowIndex];
    return {
      id: `uci-record-${String(rowIndex + 1).padStart(5, "0")}`,
      label: `UCI anonymized record ${sampleIndex + 1}`,
      values: Object.fromEntries(FEATURE_SCHEMA.map((feature) => [feature, Number(row[feature])])),
    };
  });
  return res.json({ success: true, samples, featureSchema: FEATURE_SCHEMA });
};

exports.metrics = async (req, res) => {
  try { const model = readModel(); return res.json({ success: true, metrics: model.metrics, threshold: model.threshold, modelVersion: model.modelVersion, trainingTimestamp: model.trainingTimestamp, dataset: model.dataset }); }
  catch (error) { return res.status(error.code === "MODEL_NOT_TRAINED" ? 404 : 500).json({ success: false, code: error.code || "MODEL_ERROR", message: error.message }); }
};

exports.modelInfo = async (req, res) => {
  try { const model = readModel(); return res.json({ success: true, modelInfo: { modelVersion: model.modelVersion, trainingTimestamp: model.trainingTimestamp, featureSchema: model.featureSchema, threshold: model.threshold, trainingStatus: training ? training.status : "idle" } }); }
  catch (error) {
    if (error.code !== "MODEL_NOT_TRAINED") return res.status(500).json({ success: false, code: error.code || "MODEL_ERROR", message: error.message });
    return res.json({ success: true, modelInfo: { modelVersion: null, trainingTimestamp: null, featureSchema: [], threshold: null, trainingStatus: training ? training.status : "idle" }, message: error.message });
  }
};

exports.train = async (req, res) => {
  if (training && training.status === "running") return res.status(409).json({ success: false, code: "TRAINING_IN_PROGRESS", message: "Model training is already running" });
  try { ensureTrainingReady(RAW_FILE); } catch (error) { return res.status(404).json({ success: false, code: error.code, message: error.message }); }
  training = { status: "running", startedAt: new Date().toISOString(), error: null };
  const script = path.resolve(__dirname, "..", "scripts", "trainRiskModel.js");
  const child = spawn(process.execPath, [script, RAW_FILE], { cwd: path.resolve(__dirname, "..") });
  let stdout = "", stderr = "";
  child.stdout.on("data", (chunk) => { stdout += chunk.toString(); });
  child.stderr.on("data", (chunk) => { stderr += chunk.toString(); });
  const startedAt = training.startedAt;
  child.on("error", (error) => {
    training = { status: "failed", startedAt, completedAt: new Date().toISOString(), error: error.message };
  });
  child.on("exit", (code, signal) => {
    if (training.status !== "running") return;
    if (code === 0) training = { status: "completed", startedAt, completedAt: new Date().toISOString(), error: null };
    else training = { status: "failed", startedAt, completedAt: new Date().toISOString(), error: stderr.slice(-2000) || stdout.slice(-2000) || `Training process exited with ${signal || code}` };
  });
  return res.status(202).json({ success: true, trainingStatus: training });
};

exports.predict = async (req, res) => {
  try {
    const model = readModel();
    const values = req.body && typeof req.body === "object" ? req.body : {};
    for (const name of model.featureSchema) if (!Object.prototype.hasOwnProperty.call(values, name)) return res.status(400).json({ success: false, code: "VALIDATION_ERROR", message: `Missing feature: ${name}` });
    const prediction = predict(model, values);
    return res.json({ success: true, prediction: { ...prediction, disclaimer: "Academic demonstration only. This UCI Taiwan model is not an actual Indian lending or TradeTrust eligibility authority." } });
  } catch (error) { return res.status(error.code === "MODEL_NOT_TRAINED" ? 404 : 400).json({ success: false, code: error.code || "PREDICTION_ERROR", message: error.message }); }
};

exports.trainingStatus = async (req, res) => res.json({ success: true, trainingStatus: training || { status: "idle" } });
