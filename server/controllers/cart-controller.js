const mongoose = require("mongoose");
const Cart = require("../models/Cart");
const Merchant = require("../models/Merchant");
const Product = require("../models/Product");

function badRequest(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

async function normalizedItems(inputItems, existingItems = [], merge = false) {
  const quantities = new Map();
  if (merge) {
    for (const item of existingItems) quantities.set(String(item.productId), Number(item.qty));
  }
  for (const item of inputItems) {
    if (!mongoose.isValidObjectId(item.productId) || !Number.isInteger(item.qty) || item.qty < 1 || item.qty > 99) {
      throw badRequest("Cart items require valid product IDs and quantities");
    }
    const id = String(item.productId);
    quantities.set(id, merge ? (quantities.get(id) || 0) + item.qty : item.qty);
  }
  for (const [id, qty] of quantities) {
    if (qty > 99) throw badRequest("A product quantity cannot exceed 99");
    quantities.set(id, qty);
  }
  const approvedMerchantIds = await Merchant.find({ status: "approved" }).distinct("_id");
  const products = await Product.find({
    _id: { $in: [...quantities.keys()] },
    status: "active",
    merchantId: { $in: approvedMerchantIds },
  }).select("_id stock").lean();
  const stockById = new Map(products.map((product) => [String(product._id), product.stock]));
  for (const [id, qty] of quantities) {
    const stock = stockById.get(id);
    if (stock === undefined) throw badRequest("A cart product is no longer available", 409);
    if (qty > stock) throw badRequest("A cart quantity exceeds available stock", 409);
  }
  return [...quantities].map(([productId, qty]) => ({ productId, qty }));
}

async function responseCart(customerId) {
  const cart = await Cart.findOne({ customerId }).lean();
  if (!cart) return [];
  const products = await Product.find({ _id: { $in: cart.items.map((item) => item.productId) } })
    .populate({ path: "merchantId", select: "storeName slug city logoUrl" })
    .lean();
  const productById = new Map(products.map((product) => [String(product._id), product]));
  return cart.items.flatMap((item) => {
    const product = productById.get(String(item.productId));
    if (!product) return [];
    return [{
      productId: String(product._id),
      qty: item.qty,
      product: {
        _id: product._id,
        slug: product.slug,
        title: product.title,
        description: product.description,
        category: product.category,
        brand: product.brand,
        images: product.images,
        price: product.price,
        mrp: product.mrp,
        stock: product.stock,
        rating: product.rating,
        reviewCount: product.reviewCount,
        merchantId: product.merchantId,
      },
    }];
  });
}

exports.getMine = async (req, res) => {
  return res.json({ success: true, items: await responseCart(req.user.customerId) });
};

exports.replaceMine = async (req, res) => {
  const items = await normalizedItems(req.body.items);
  await Cart.findOneAndUpdate(
    { customerId: req.user.customerId },
    { $set: { items } },
    { upsert: true, new: true, runValidators: true }
  );
  return res.json({ success: true, items: await responseCart(req.user.customerId) });
};

exports.mergeMine = async (req, res) => {
  const cart = await Cart.findOne({ customerId: req.user.customerId });
  const items = await normalizedItems(req.body.items, cart?.items || [], true);
  await Cart.findOneAndUpdate(
    { customerId: req.user.customerId },
    { $set: { items } },
    { upsert: true, new: true, runValidators: true }
  );
  return res.json({ success: true, items: await responseCart(req.user.customerId) });
};