const FREE_SHIPPING_THRESHOLD = 5000;
const STANDARD_SHIPPING_FEE = 99;
const INCLUDED_GST_RATE = 18;

function cents(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100);
}

function checkoutPricing(items, discount = 0, options = {}) {
  const grouped = new Map();
  for (const item of items) {
    const key = String(item.merchantId);
    grouped.set(key, (grouped.get(key) || 0) + cents(item.price * item.qty));
  }
  const subtotalCents = [...grouped.values()].reduce((sum, value) => sum + value, 0);
  const discountCents = Math.min(subtotalCents, Math.max(0, cents(discount)));
  const merchants = [...grouped].map(([merchantId, value], index, all) => {
    const allocatedDiscount = index === all.length - 1
      ? discountCents - all.slice(0, index).reduce((sum, [id]) => sum + (grouped.get(id) === 0 ? 0 : Math.floor(discountCents * grouped.get(id) / subtotalCents)), 0)
      : subtotalCents > 0 ? Math.floor(discountCents * value / subtotalCents) : 0;
    const discountedSubtotal = Math.max(0, value - allocatedDiscount);
    const shippingCents = options.applyFees === true && value < cents(FREE_SHIPPING_THRESHOLD)
      ? cents(STANDARD_SHIPPING_FEE)
      : 0;
    const taxCents = options.applyFees === true
      ? Math.round(discountedSubtotal * INCLUDED_GST_RATE / (100 + INCLUDED_GST_RATE))
      : 0;
    return {
      merchantId,
      subtotal: value / 100,
      discount: allocatedDiscount / 100,
      shipping: shippingCents / 100,
      tax: taxCents / 100,
      total: (discountedSubtotal + shippingCents) / 100,
    };
  });

  return {
    subtotal: subtotalCents / 100,
    discount: discountCents / 100,
    shipping: merchants.reduce((sum, entry) => sum + entry.shipping, 0),
    tax: merchants.reduce((sum, entry) => sum + entry.tax, 0),
    total: merchants.reduce((sum, entry) => sum + entry.total, 0),
    merchants,
  };
}

module.exports = { checkoutPricing, FREE_SHIPPING_THRESHOLD, STANDARD_SHIPPING_FEE, INCLUDED_GST_RATE };