# DEF-01: Paid production subscription loses coverage when a sandbox order exists

| Field | Value |
|---|---|
| ID | DEF-01 |
| Component | Subscription coverage rule (`data-checks/src/paid-coverage.mjs`) |
| Severity | High: a paying customer can be refused a booking |
| Priority | High: affects any shop that tested checkout in sandbox before going live |
| Status | Fixed in [PR #2](https://github.com/thomasaugfreitas/cortevia-e2e-playwright/pull/2) |
| Found by | Review of the tenant and environment isolation checks (risk-based) |
| Environment | Node.js node:test, SQLite in memory, fictional tenant "Barbearia Modelo" |

## Summary
`paidCoverage` reads a single row from `payment_orders` by subscription and shop,
without considering the environment. When the same subscription has a sandbox
order and a production order, the query may return the sandbox one. The
environment check then rejects it and the function returns `false`, even though
a paid production invoice covers the date.

## Steps to reproduce
1. Create subscription `sub-001` for `shop-modelo`, status `active`, `paid_through` 2026-11-30.
2. Insert order `order-sandbox` (environment `sandbox`) for that subscription.
3. Insert order `order-prod` (environment `production`) with a `paid` invoice from 2026-11-01 to 2026-11-30.
4. Call `paidCoverage(db, subscription, '2026-11-10', { environment: 'production' })`.

## Expected result
`true`: the production invoice is paid and covers 2026-11-10.

## Actual result
`false`: the sandbox order is selected and discarded by the environment check.

## Evidence
- Automated test: `DEF-01: paid production order is ignored when a sandbox order for the same subscription exists`
  in `data-checks/test/paid-coverage.test.mjs`.
- Commit `23404f0` activates the test. The required `test` check fails on PR #2
  (data checks: 23 passed, 1 failed) and the "Protect main" ruleset blocks the merge.

## Root cause
The query has no environment criterion and no ordering, so the row returned
depends on insertion order.

## Fix
Prefer the order from the requested environment:

```sql
SELECT id, environment FROM payment_orders
WHERE subscription_id = ? AND shop_id = ?
ORDER BY CASE WHEN environment = ? THEN 0 ELSE 1 END
LIMIT 1
```

All existing isolation rules stay the same: a sandbox payment still cannot grant
production coverage, and an order from another shop is still ignored.

## Verification
- Commit `01a33e6` applies the fix. DEF-01 test passes (24 of 24).
- Regression: full data check suite and Playwright suite green on the PR.
- Merge allowed only after the required `test` check passed (ruleset "Protect main").
