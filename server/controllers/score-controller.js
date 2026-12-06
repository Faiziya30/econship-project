// controllers/score-controller.js
const { previewCheckout } = require("../services/orderService");

exports.realtimeScore = async (req, res) => {
  try {
    const preview = await previewCheckout({ user: req.user, body: req.body });
    return res.json(preview);
  } catch (err) {
    const logger = require('../middleware/logger');
    logger.error({ err }, 'realtimeScore error');
    res.status(err.status || 500).json({ message: err.status ? err.message : "realtime scoring failed" });
  }
};
