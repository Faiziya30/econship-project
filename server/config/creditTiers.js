const CREDIT_TIERS = Object.freeze([
  { minScore: 80, limit: 100000 },
  { minScore: 70, limit: 50000 },
  { minScore: 60, limit: 25000 },
  { minScore: 50, limit: 10000 },
  { minScore: 40, limit: 5000 },
  { minScore: 0, limit: 0 },
]);

function creditLimitForScore(score) {
  const normalizedScore = Math.max(0, Math.min(100, Number(score) || 0));
  return CREDIT_TIERS.find((tier) => normalizedScore >= tier.minScore)?.limit ?? 0;
}

module.exports = { CREDIT_TIERS, creditLimitForScore };