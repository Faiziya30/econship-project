const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const XLSX = require("xlsx");
const { readModel, predict, ensureTrainingReady } = require("../lib/riskModel");

const RAW_FILE = path.resolve(__dirname, "..", "data", "raw", "default_of_credit_card_clients.xls");
let training = null;

exports.dataset = async (req, res) => {
  try { ensureTrainingReady(RAW_FILE); } catch (error) { return res.status(404).json({ success: false, code: error.code, message: error.message }); }
  const workbook = XLSX.readFile(RAW_FILE);
  const rows = XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], { defval: null, raw: true });
  const target = "default payment next month";
  const counts = rows.reduce((acc, row) => { const value = Number(row[target]); acc[value] = (acc[value] || 0) + 1; return acc; }, { 0: 0, 1: 0 });
  const missing = {};
  for (const key of Object.keys(rows[0] || {})) missing[key] = rows.filter((row) => row[key] === null || row[key] === undefined || row[key] === "").length;
  const unique = new Set(rows.map((row) => JSON.stringify(row)));
  return res.json({ success: true, dataset: { name: "Default of Credit Card Clients", sourceUrl: "https://archive.ics.uci.edu/dataset/350/default%2Bof%2Bcredit%2Bcard%2Bclients", doi: "10.24432/C55S3H", licence: "CC BY 4.0", recordCount: rows.length, featureCount: Math.max(0, Object.keys(rows[0] || {}).length - 2), missing, duplicateRecordCount: rows.length - unique.size, classDistribution: counts, excludedFeatures: ["ID", "SEX", "AGE", "EDUCATION", "MARRIAGE"] } });
};

exports.metrics = async (req, res) => {
  try { const model = readModel(); return res.json({ success: true, metrics: model.metrics, threshold: model.threshold, modelVersion: model.modelVersion, trainingTimestamp: model.trainingTimestamp, dataset: model.dataset }); }
  catch (error) { return res.status(error.code === "MODEL_NOT_TRAINED" ? 404 : 500).json({ success: false, code: error.code || "MODEL_ERROR", message: error.message }); }
};

exports.modelInfo = async (req, res) => {
  try { const model = readModel(); return res.json({ success: true, modelInfo: { modelVersion: model.modelVersion, trainingTimestamp: model.trainingTimestamp, featureSchema: model.featureSchema, threshold: model.threshold, trainingStatus: training ? training.status : "idle" } }); }
  catch (error) { return res.json({ success: true, modelInfo: { modelVersion: null, trainingTimestamp: null, featureSchema: [], threshold: null, trainingStatus: training ? training.status : "idle" }, message: error.message }); }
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
  child.on("exit", (code) => {
    if (code === 0) training = { status: "completed", startedAt: training.startedAt, completedAt: new Date().toISOString(), error: null };
    else training = { status: "failed", startedAt: training.startedAt, completedAt: new Date().toISOString(), error: stderr.slice(-2000) || stdout.slice(-2000) };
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
