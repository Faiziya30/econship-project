const Address = require("../models/Address");

exports.listMine = async (req, res) => {
  const addresses = await Address.find({ customerId: req.user.customerId }).sort({ isDefault: -1, createdAt: -1 }).lean();
  return res.json({ success: true, addresses });
};

exports.create = async (req, res) => {
  const customerId = req.user.customerId;
  const address = await Address.create({ ...req.body, customerId });
  if (address.isDefault) {
    await Address.updateMany({ customerId, _id: { $ne: address._id } }, { $set: { isDefault: false } });
  }
  return res.status(201).json({ success: true, address });
};

exports.update = async (req, res) => {
  const address = await Address.findOneAndUpdate(
    { _id: req.params.id, customerId: req.user.customerId },
    { $set: req.body },
    { new: true, runValidators: true }
  );
  if (!address) return res.status(404).json({ success: false, message: "Address not found" });
  if (address.isDefault) {
    await Address.updateMany(
      { customerId: req.user.customerId, _id: { $ne: address._id } },
      { $set: { isDefault: false } }
    );
  }
  return res.json({ success: true, address });
};

exports.remove = async (req, res) => {
  const address = await Address.findOneAndDelete({ _id: req.params.id, customerId: req.user.customerId });
  if (!address) return res.status(404).json({ success: false, message: "Address not found" });
  return res.json({ success: true });
};