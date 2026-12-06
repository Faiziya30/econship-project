const Customer = require("../models/Customer");
const Merchant = require("../models/Merchant");
const Order = require("../models/Order");
const User = require("../models/User");
const { DEFAULT_MERCHANT_ID } = require("../config/constants");
const { emailPattern } = require("../lib/identity");
const { uniqueStoreSlug } = require("../lib/storeSlug");

async function migrateAccountLinks() {
  const users = await User.find({ role: { $in: ["customer", "merchant"] } });
  const counts = { customersLinked: 0, merchantsLinked: 0, defaultStoreAssigned: 0 };

  for (const user of users) {
    if (user.role === "customer") {
      const customer = await Customer.findOne({ email: emailPattern(user.email) });
      if (!customer) continue;
      if (customer.userId && String(customer.userId) !== String(user._id)) {
        throw new Error(`Customer ${customer._id} is already linked to a different user`);
      }
      if (!customer.userId) {
        customer.userId = user._id;
        await customer.save();
        counts.customersLinked += 1;
      }
      continue;
    }

    let merchant = await Merchant.findOne({
      $or: [{ userId: user._id }, { email: emailPattern(user.email) }],
    });
    if (!merchant) {
      const isDefaultStore = !(await Merchant.exists({ isDefaultStore: true }));
      const storeName = user.name || user.email;
      merchant = new Merchant({
        _id: user._id,
        userId: user._id,
        name: storeName,
        email: user.email,
        isDefaultStore,
        storeName,
        slug: await uniqueStoreSlug(storeName),
      });
      await merchant.save();
      counts.merchantsLinked += 1;
      if (isDefaultStore) {
        await Order.updateMany(
          { merchantId: DEFAULT_MERCHANT_ID },
          { $set: { merchantId: String(merchant._id) } }
        );
        counts.defaultStoreAssigned += 1;
      }
    } else if (merchant.userId && String(merchant.userId) !== String(user._id)) {
      throw new Error(`Merchant ${merchant._id} is already linked to a different user`);
    } else {
      let changed = false;
      if (!merchant.userId) {
        merchant.userId = user._id;
        changed = true;
      }
      if (!merchant.storeName) {
        merchant.storeName = merchant.name || user.email;
        changed = true;
      }
      if (!merchant.slug) {
        merchant.slug = await uniqueStoreSlug(merchant.storeName, merchant._id);
        changed = true;
      }
      if (!merchant.isDefaultStore && !(await Merchant.exists({ isDefaultStore: true }))) {
        merchant.isDefaultStore = true;
        await Order.updateMany(
          { merchantId: DEFAULT_MERCHANT_ID },
          { $set: { merchantId: String(merchant._id) } }
        );
        counts.defaultStoreAssigned += 1;
        changed = true;
      }
      if (changed) await merchant.save();
    }
  }

  return counts;
}

module.exports = { migrateAccountLinks };
