// Decides whether a subscription is covered on a given date, based on the
// payment order and paid invoices stored for it. Adapted from the Cortevia
// coverage rule with fictional data.
export async function paidCoverage(db, subscription, date, {
  requireInvoice = false,
  environment = null,
} = {}) {
  const eligibleStatuses = ['active', 'past_due', 'canceled'];
  if (!subscription || !eligibleStatuses.includes(subscription.status)
      || !subscription.paid_through || subscription.paid_through < date) {
    return false;
  }

  // DEF-01: a subscription can have one order per environment. Prefer the
  // order from the requested environment instead of reading any single row.
  const order = db.prepare(`
    SELECT id, environment FROM payment_orders
    WHERE subscription_id = ? AND shop_id = ?
    ORDER BY CASE WHEN environment = ? THEN 0 ELSE 1 END
    LIMIT 1
  `).get(subscription.id, subscription.shop_id, environment);
  if (!order) {
    return environment !== 'production' && !requireInvoice && subscription.status !== 'canceled';
  }
  if (environment && order.environment !== environment) {
    return false;
  }

  const invoice = db.prepare(`
    SELECT 1 FROM payment_invoices
    WHERE order_id = ? AND state = 'paid' AND period_start <= ? AND period_end >= ?
    LIMIT 1
  `).get(order.id, date, date);
  return Boolean(invoice);
}
