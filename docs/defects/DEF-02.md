\# DEF-02: Booking fails silently when the browser cannot save data



| Field | Value |

|---|---|

| ID | DEF-02 |

| Component | Demo front end, booking confirmation (`public/app.js`, `save()` and the `booking-form` submit handler) |

| Severity | Medium: the client cannot book and gets no explanation |

| Priority | Medium: depends on the browser state (storage full, blocked or restricted) |

| Status | Fixed in \[PR #10](https://github.com/thomasaugfreitas/cortevia-e2e-playwright/pull/10) |

| Found by | Resilience testing (fault injection on browser storage) |

| Environment | Playwright 1.65, Chromium, demo tenant "Barbearia Modelo" |



\## Summary

The demo keeps its state in `localStorage`. When `localStorage.setItem` throws

(for example `QuotaExceededError`), the error is not handled. Clicking

"Confirmar agendamento" does nothing and shows no message. The booking stays in

memory, so a second click reports that the slot is no longer available: the

client is blocked by their own phantom booking.



\## Steps to reproduce

1\. Make `localStorage.setItem` throw `QuotaExceededError` (storage full).

2\. Open "Agendar horário", pick a day and the first time slot, fill the name.

3\. Click "Confirmar agendamento". Nothing happens.

4\. Click "Confirmar agendamento" again.



\## Expected result

A clear message saying the booking could not be saved, and the slot stays

available to try again.



\## Actual result

Step 3: no feedback, uncaught error in the console.

Step 4: toast "Este horário não está mais disponível. Escolha outro."



\## Evidence

\- Automated test: `armazenamento cheio: avisa o cliente em vez de falhar em silêncio`

&#x20; in `tests/resilience.spec.ts`.

\- Commit `ea66ed1` adds the tests only. The required `test` check fails

&#x20; and the "Protect main" ruleset blocks the merge.



\## Root cause

`save()` calls `localStorage.setItem` without error handling, and the submit

handler adds the booking to memory before saving, with no rollback.



\## Fix

\- `save()` catches the error, shows "Não foi possível salvar neste navegador..."

&#x20; and returns `false`.

\- The submit handler removes the new booking from memory when saving fails, and

&#x20; restores the original booking when it was a reschedule.



\## Verification

\- Commit `13dd159` applies the fix. The resilience test passes, full suite 27 of 27.

\- Known gap: other `save()` callers (cancel booking, cancel renewal, reset) do not

&#x20; roll back yet, and their success message can replace the error. Follow-up.

\- Scope: this demo only. The production app stores bookings on the server, not in `localStorage`.

