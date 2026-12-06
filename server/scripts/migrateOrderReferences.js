require("dotenv").config();
const mongoose = require("mongoose");
const connectToDB = require("../db");
const Order = require("../models/Order");
const Merchant = require("../models/Merchant");
const Product = require("../models/Product");

async function migrateOrderReferences() {
  const defaultMerchant = await Merchant.findOne({ isDefaultStore: true }).select("_id").lean();
  const orders = await Order.collection.find({}).toArray();
  const prepared = [];
  const unresolved = [];

  for (const order of orders) {
    const rawMerchantId = String(order.merchantId || "");
    const merchantId = mongoose.isValidObjectId(rawMerchantId)
      ? new mongoose.Types.ObjectId(rawMerchantId)
      : rawMerchantId === "demo-store" && defaultMerchant
        ? defaultMerchant._id
        : null;
    if (!merchantId || !(await Merchant.exists({ _id: merchantId }))) {
      unresolved.push(`${order._id}: merchant ${rawMerchantId || "<missing>"}`);
      continue;
    }

    const items = [];
    for (const item of order.items || []) {
      const rawProductId = String(item.productId || "");
      let product = mongoose.isValidObjectId(rawProductId)
        ? await Product.findOne({ _id: rawProductId, merchantId }).select("_id").lean()
        : null;
      if (!product && rawProductId) {
        product = await Product.findOne({
          merchantId,
          sku: rawProductId.toUpperCase(),
        }).select("_id").lean();
      }
      if (!product) {
        unresolved.push(`${order._id}: product ${rawProductId || "<missing>"}`);
        continue;
      }
      items.push({ ...item, productId: product._id });
    }
    if (items.length === (order.items || []).length) prepared.push({ order, merchantId, items });
  }

  if (unresolved.length) {
    throw new Error(`No changes written; unresolved order references:\n${unresolved.join("\n")}`);
  }

  if (prepared.length) {
    await Order.collection.bulkWrite(prepared.map(({ order, merchantId, items }) => ({
      updateOne: {
        filter: { _id: order._id },
        update: { $set: { merchantId, items } },
      },
    })));
  }
  return { migrated: prepared.length };
}

async function main() {
  await connectToDB();
  const result = await migrateOrderReferences();
  console.log(`Migrated ${result.migrated} orders to ObjectId references.`);
}

if (require.main === module) {
  main()
    .catch((error) => {
      console.error(error.message);
      process.exitCode = 1;
    })
    .finally(async () => {
      await mongoose.disconnect();
    });
}

module.exports = { migrateOrderReferences };