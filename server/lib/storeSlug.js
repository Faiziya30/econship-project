const Merchant = require("../models/Merchant");

function slugBase(value) {
  return String(value || "store")
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "store";
}

async function uniqueStoreSlug(name, merchantId) {
  const base = slugBase(name);
  let slug = base;
  let suffix = 2;
  while (await Merchant.exists({ slug, ...(merchantId ? { _id: { $ne: merchantId } } : {}) })) {
    slug = `${base}-${suffix}`;
    suffix += 1;
  }
  return slug;
}

module.exports = { uniqueStoreSlug };
