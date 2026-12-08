import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { describe, test } from 'node:test';
import { paidCoverage } from '../src/paid-coverage.mjs';

const SHOP = 'shop-modelo';
const OTHER_SHOP = 'shop-other';
const visitDate = '2026-11-10';
const baseSubscription = {
  id: 'sub-001',
  shop_id: SHOP,
  status: 'active',
  paid_through: '2026-11-30',
};
const production = { environment: 'production' };

function createDb(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec(`
    CREATE TABLE payment_orders (id TEXT PRIMARY KEY, subscription_id TEXT, shop_id TEXT, environment TEXT);
    CREATE TABLE payment_invoices (order_id TEXT, state TEXT, period_start TEXT, period_end TEXT);
  `);
  return db;
}

function addOrder(db, { id = 'order-001', shop = SHOP, environment = 'production', subscriptionId = baseSubscription.id } = {}) {
  db.prepare('INSERT INTO payment_orders VALUES (?, ?, ?, ?)').run(id, subscriptionId, shop, environment);
  return id;
}

function addInvoice(db, orderId, { state = 'paid', start = '2026-11-01', end = '2026-11-30' } = {}) {
  db.prepare('INSERT INTO payment_invoices VALUES (?, ?, ?, ?)').run(orderId, state, start, end);
}

function paidProductionOrder(t) {
  const db = createDb(t);
  addInvoice(db, addOrder(db));
  return db;
}

describe('invoice state', () => {
  test('paid invoice in the period grants coverage', async t => {
    assert.equal(await paidCoverage(paidProductionOrder(t), baseSubscription, visitDate, production), true);
  });

  test('production order without invoice grants no coverage', async t => {
    const db = createDb(t);
    addOrder(db);
    assert.equal(await paidCoverage(db, baseSubscription, visitDate, production), false);
  });

  for (const state of ['pending', 'refunded', 'failed']) {
    test(`${state} invoice grants no coverage`, async t => {
      const db = createDb(t);
      addInvoice(db, addOrder(db), { state });
      assert.equal(await paidCoverage(db, baseSubscription, visitDate, production), false);
    });
  }
});

describe('period boundaries', () => {
  test('first and last day of the paid period are covered', async t => {
    const db = paidProductionOrder(t);
    assert.equal(await paidCoverage(db, baseSubscription, '2026-11-01', production), true);
    assert.equal(await paidCoverage(db, baseSubscription, '2026-11-30', production), true);
  });

  test('day after paid_through is not covered', async t => {
    assert.equal(await paidCoverage(paidProductionOrder(t), baseSubscription, '2026-12-01', production), false);
  });

  test('day before the invoice period is not covered even if paid_through is later', async t => {
    assert.equal(await paidCoverage(paidProductionOrder(t), baseSubscription, '2026-10-31', production), false);
  });

  test('a paid invoice from a previous period does not cover the current date', async t => {
    const db = createDb(t);
    addInvoice(db, addOrder(db), { start: '2026-10-01', end: '2026-10-31' });
    assert.equal(await paidCoverage(db, baseSubscription, visitDate, production), false);
  });
});

describe('subscription status', () => {
  for (const status of ['active', 'past_due', 'canceled']) {
    test(`${status} with a paid invoice keeps coverage until the period ends`, async t => {
      const subscription = { ...baseSubscription, status };
      assert.equal(await paidCoverage(paidProductionOrder(t), subscription, visitDate, production), true);
    });
  }

  for (const status of ['pending', 'expired', 'unknown']) {
    test(`${status} status grants no coverage`, async t => {
      const subscription = { ...baseSubscription, status };
      assert.equal(await paidCoverage(paidProductionOrder(t), subscription, visitDate, production), false);
    });
  }

  test('missing subscription or paid_through grants no coverage', async t => {
    const db = paidProductionOrder(t);
    assert.equal(await paidCoverage(db, null, visitDate, production), false);
    assert.equal(await paidCoverage(db, { ...baseSubscription, paid_through: null }, visitDate, production), false);
  });
});

describe('tenant and environment isolation', () => {
  test('paid order recorded under another barbershop does not grant coverage', async t => {
    const db = createDb(t);
    addInvoice(db, addOrder(db, { shop: OTHER_SHOP }));
    assert.equal(await paidCoverage(db, baseSubscription, visitDate, production), false);
  });

  test('sandbox payment cannot grant production coverage', async t => {
    const db = createDb(t);
    addInvoice(db, addOrder(db, { environment: 'sandbox' }));
    assert.equal(await paidCoverage(db, baseSubscription, visitDate, production), false);
  });

  test(
    'DEF-01: paid production order is ignored when a sandbox order for the same subscription exists',
    { todo: 'Known defect: the order query reads a single row and does not filter by environment' },
    async t => {
      const db = createDb(t);
      addOrder(db, { id: 'order-sandbox', environment: 'sandbox' });
      addInvoice(db, addOrder(db, { id: 'order-prod' }));
      assert.equal(await paidCoverage(db, baseSubscription, visitDate, production), true);
    },
  );
});

describe('subscription without payment order (decision table)', () => {
  const cases = [
    { environment: 'sandbox', requireInvoice: false, status: 'active', expected: true },
    { environment: null, requireInvoice: false, status: 'active', expected: true },
    { environment: 'production', requireInvoice: false, status: 'active', expected: false },
    { environment: 'sandbox', requireInvoice: true, status: 'active', expected: false },
    { environment: 'sandbox', requireInvoice: false, status: 'canceled', expected: false },
  ];
  for (const { environment, requireInvoice, status, expected } of cases) {
    test(`env=${environment} requireInvoice=${requireInvoice} status=${status} -> ${expected}`, async t => {
      const db = createDb(t);
      const subscription = { ...baseSubscription, status };
      assert.equal(await paidCoverage(db, subscription, visitDate, { environment, requireInvoice }), expected);
    });
  }
});
