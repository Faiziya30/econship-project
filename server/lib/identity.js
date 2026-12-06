function emailPattern(email) {
  const escaped = String(email).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`^${escaped}$`, "i");
}

module.exports = { emailPattern };
