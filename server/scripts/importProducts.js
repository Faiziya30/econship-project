require("dotenv").config({ path: require("path").resolve(__dirname, "../.env") });
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const XLSX = require("xlsx");
const mongoose = require("mongoose");
const connectToDB = require("../db");
const User = require("../models/User");
const Merchant = require("../models/Merchant");
const Product = require("../models/Product");

const sourceUrl = process.argv[2]
  ? path.resolve(process.argv[2])
  : path.resolve(__dirname, "../data/imports/amazon.csv");
const SOURCE_REPOSITORY = "https://github.com/thanhmaitran/amazon-product-intelligence";

function slugify(value) {
  return String(value || "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 140);
}

function parsePrice(value) {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const normalized = String(value).replace(/[^0-9.]/g, "");
  const number = Number(normalized.trim());
  return Number.isFinite(number) && number >= 0 ? number : null;
}

function parseRating(value) {
  const number = Number(String(value || "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(number) && number >= 0 && number <= 5 ? number : 0;
}

function parseCount(value) {
  const number = Number(String(value || "").replace(/[^0-9]/g, ""));
  return Number.isFinite(number) && number >= 0 ? number : 0;
}

function validImage(value) {
  const url = String(value || "").trim();
  if (!/^https?:\/\//i.test(url)) return null;
  try { const parsed = new URL(url); return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : null; }
  catch { return null; }
}

async function ensureSourceMerchant() {
  const email = "catalog-import@tradetrust.local";
  let user = await User.findOne({ email });
  if (!user) {
    user = new User({ name: "Imported Catalogue", email, role: "merchant", isActive: true });
    await user.setPassword(crypto.randomBytes(24).toString("hex"));
    await user.save();
  }
  let merchant = await Merchant.findOne({ email }) || await Merchant.findOne({ isDefaultStore: true });
  if (!merchant) {
    merchant = await Merchant.create({
      userId: user._id,
      name: "Imported Catalogue",
      email,
      storeName: "TradeTrust Catalogue",
      slug: "tradetrust-catalogue",
      description: "Imported catalogue supplied from the MIT-licensed Amazon Product Intelligence dataset.",
      status: "approved",
      isDefaultStore: true,
    });
  } else if (merchant.status !== "approved") {
    merchant.status = "approved";
    await merchant.save();
  }
  return merchant;
}

async function main() {
  if (!fs.existsSync(sourceUrl)) throw new Error(`Dataset file not found: ${sourceUrl}`);
  await connectToDB();
  const merchant = await ensureSourceMerchant();
  const workbook = XLSX.readFile(sourceUrl, { type: "file", cellDates: false });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: "", raw: false });

  const report = { startedAt: new Date().toISOString(), source: SOURCE_REPOSITORY, localFile: path.basename(sourceUrl), licence: "MIT", totalRows: rows.length, imported: 0, updatedMetadata: 0, skipped: 0, duplicatesRemoved: 0, invalidPrices: 0, invalidRatings: 0, invalidImagesRemoved: 0, categories: {} };
  const seen = new Set();
  const operations = [];

  for (const row of rows) {
    const sourceId = String(row.product_id || "").trim();
    const title = String(row.product_name || "").trim();
    if (!sourceId || !title) { report.skipped += 1; continue; }
    if (seen.has(sourceId)) { report.duplicatesRemoved += 1; continue; }
    seen.add(sourceId);

    const price = parsePrice(row.discounted_price);
    const mrp = parsePrice(row.actual_price);
    if (price === null || mrp === null || price > mrp * 10) { report.invalidPrices += 1; report.skipped += 1; continue; }
    const rating = parseRating(row.rating);
    if (!String(row.rating || "").trim()) report.invalidRatings += 1;

    const hierarchy = String(row.category || "Other").split(/[|>]/).map((item) => item.replace(/&/g, " & ").trim()).filter(Boolean);
    const category = hierarchy[0] || "Other";
    report.categories[category] = (report.categories[category] || 0) + 1;

    const images = [...new Set(String(row.img_link || "").split(/[|,]/).map(validImage).filter(Boolean))];
    report.invalidImagesRemoved += Math.max(0, 1 - images.length);
    const slugBase = `${slugify(title)}-${slugify(sourceId)}` || slugify(sourceId);
    const description = String(row.about_product || "").replace(/\r?\n/g, " ").trim().slice(0, 5000) || title;

    operations.push({
      updateOne: {
        filter: { "source.sourceId": sourceId },
        update: {
          $setOnInsert: {
            merchantId: merchant._id,
            title,
            slug: slugBase,
            description,
            category,
            brand: String(row.brand || "").trim().slice(0, 100),
            images,
            price,
            mrp,
            stock: 25,
            sku: sourceId,
            tags: hierarchy,
            specs: {},
            status: "active",
            rating,
            reviewCount: parseCount(row.rating_count),
          },
          $set: {
            "source.provider": "amazon-product-intelligence",
            "source.sourceId": sourceId,
            "source.sourceUrl": String(row.product_link || "").trim() || SOURCE_REPOSITORY,
            "source.licence": "MIT",
            "source.importedAt": new Date(),
          },
        },
        upsert: true,
      },
    });
  }

  if (operations.length) {
    const result = await Product.bulkWrite(operations, { ordered: false });
    report.imported = result.upsertedCount || 0;
    report.updatedMetadata = result.modifiedCount || 0;
  }
  report.finishedAt = new Date().toISOString();
  const reportPath = path.resolve(__dirname, "../data/imports/import-report.json");
  fs.mkdirSync(path.dirname(reportPath), { recursive: true });
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error(error);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
