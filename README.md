# Cortevia E2E tests with Playwright

[![Playwright Tests](https://github.com/thomasaugfreitas/cortevia-e2e-playwright/actions/workflows/playwright.yml/badge.svg)](https://github.com/thomasaugfreitas/cortevia-e2e-playwright/actions/workflows/playwright.yml)

**Latest test report:** https://thomasaugfreitas.github.io/cortevia-e2e-playwright/

End-to-end regression suite for **Cortevia**, a B2B SaaS that lets barbershops sell monthly plans and take bookings. Barbershops are Cortevia's customers; their clients subscribe to a plan and book appointments.

This repository contains the demo front end (a fictional tenant, *Barbearia Modelo*) and the Playwright suite I use to protect its booking and billing rules. Payments are simulated and no real data is used.

## What is under test

| Area | Business rule | Why it matters |
|---|---|---|
| Plan coverage | Basic plans cover Monday to Wednesday; other days are charged as walk-in. Premium plans cover every opening day with no monthly cap. | A wrong rule either gives away service or overcharges the client. |
| Payment state | A subscription only unlocks benefits after the payment is approved. Pending and declined payments keep it locked. | Benefits released without payment are direct revenue loss. |
| Two billing flows | The client's subscription (client to barbershop) and the barbershop's fee (barbershop to Cortevia) are independent. | Mixing them charges the wrong party. |
| Scheduling | 30-minute slots, service duration respected near closing time, a booked slot disappears for that barber only, "no preference" picks a free barber. | Double booking is the most visible failure for the barbershop. |
| Lifecycle | Book, reload (persistence), reschedule, cancel, cancel renewal; legacy subscriptions are archived without losing bookings. | Data loss after a catalogue change breaks trust. |
| Mobile | Main flows run with touch on 360 to 430 px widths with no horizontal scroll. | Most clients book from their phone. |

## Test design

Cases were derived from the business rules above using CTFL techniques:

- **Equivalence partitioning** on weekdays per plan (covered vs. walk-in days), parametrized for each plan in `catalog.spec.ts`.
- **Boundary value analysis** on the last bookable slot: the last start time is 30 minutes before closing for a 30-minute service and 1 hour before closing for a 1-hour service, including the shorter Saturday schedule.
- **State transition** for payment: pending, declined, approved, checking that benefits are locked or unlocked at each state.
- **Use-case / end-to-end scenarios** for the full client journey and the barber view of the same booking.

Date-dependent rules run against a fixed clock (`page.clock.install`) and the `America/Sao_Paulo` timezone, so results do not depend on the day the pipeline runs.

## Suite

| Spec | Tests | Focus |
|---|---|---|
| `tests/app.spec.ts` | 4 | Slots and durations, mobile touch journey, full lifecycle with persistence, slot blocking per barber and responsive layout |
| `tests/billing.spec.ts` | 3 | Payment state transitions, platform fee vs. client subscription, launch-readiness page on mobile |
| `tests/catalog.spec.ts` | 6 | Plan coverage by weekday (4 parametrized cases), catalogue presentation, legacy subscription migration |
| `tests/api.spec.ts` | 11 | Demo booking API: status codes, response contract, create-then-fetch chaining, weekday partitions and time boundaries, negative cases (400, 404) |

24 tests, about 20 s locally with parallel workers.

## Framework structure

```
pages/            Page Objects: locators and user actions, no assertions
  plans-page.ts     plans catalogue and subscription flow
  booking-page.ts   booking form (day, time, barber, service)
fixtures/test.ts  extends Playwright's test with plansPage and bookingPage fixtures
tests/            specs: assertions stay in the test, not in the Page Object
server.cjs        static server for the demo plus an in-memory demo API (/api/*)
```

Specs import `test` and `expect` from `fixtures/test.ts`, so each test receives ready Page Objects instead of building them. Mobile and billing flows keep explicit `tap()` calls on purpose: they check touch interaction, not only layout.

## Data checks

`data-checks/` holds database-level tests for the rule that decides whether a subscription is covered on a given date, using `node:test` and an in-memory SQLite database (no extra dependencies).

| Technique | Applied to |
|---|---|
| Equivalence partitioning | Invoice state (paid, pending, refunded, failed) and subscription status (eligible vs. not eligible) |
| Boundary value analysis | First and last day of the invoice period, day after `paid_through`, day before the period starts |
| Decision table | Subscriptions without a payment order: environment x invoice requirement x status |
| Isolation checks | Orders from another barbershop and Sandbox payments must never grant production coverage |

The suite was checked with mutation testing: removing the invoice period filter or the barbershop filter from the query makes at least one test fail.

`DEF-01` was found by these checks: when a subscription had both a Sandbox and a production order, the query read a single row without filtering by environment, so a paid production invoice could be ignored. The test first failed in CI and blocked the merge, then passed after the fix. See the [defect report](docs/defects/DEF-01.md) and [PR #2](https://github.com/thomasaugfreitas/cortevia-e2e-playwright/pull/2).

```sh
npm run test:data
```

## Running locally

Requires Node.js 24.

```sh
npm ci
npx playwright install chromium   # on Windows the config uses the installed Chrome instead
npm test
npx playwright show-report
```

`npm test` starts the static server (`server.cjs`) automatically through Playwright's `webServer` option. To browse the demo manually, run `npm start` and open http://127.0.0.1:3000.

## CI

`.github/workflows/playwright.yml` runs on every pull request and push to `main`, on a nightly schedule (Monday to Friday, 06:00 BRT) and on demand (`workflow_dispatch`).

- Clean install with `npm ci`, the data checks, then the Playwright suite on Chromium.
- The `test` job is a required check on `main` (branch ruleset), so a red suite blocks the merge.
- Two retries on CI, but `failOnFlakyTests` fails the run if a test only passes on retry, so flaky tests are visible instead of hidden.
- Traces are kept for every failed test (`retain-on-failure`) and the HTML report is uploaded as an artifact for 14 days.
- On `main` and nightly runs, the `publish-report` job deploys the HTML report to [GitHub Pages](https://thomasaugfreitas.github.io/cortevia-e2e-playwright/), also when tests fail. Pull requests only run tests.
- The runner image is pinned (`ubuntu-24.04`) so browser dependencies install the same way on every run.

## Scope and limitations

- Front-end demo with state in `localStorage` and an in-memory demo API; the production backend, identity and payment provider are out of scope for this repository.
- Payment outcomes are simulated in the UI. Provider integration is tested separately in the product codebase.
- Chromium only. Cross-browser runs are a candidate next step.

## License

[MIT](LICENSE)
