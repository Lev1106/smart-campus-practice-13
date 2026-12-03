# Test Report — Regression for 121-minute request

- **Project:** Smart Campus Room Availability Checker
- **Repository / branch:** Lev1106/smart-campus-practice-13 @ `fix/duration-feedback` (test baseline `0c87085`; regression contribution `ffc3270`)
- **Role:** developer and tester — Malik Aslan
- **Date:** 2026-12-03
- **Environment:** Node + Vitest 1.6.1 (jsdom), fictional sample data, demo "now" = 10:15 AM (615 min)

## 1. Existing coverage check

| Scenario | Already covered by | Action |
|---|---|---|
| 121 min, no conflicts (r1 960–1081) → TOO_LONG + exact message | `time.test.ts` (×2), `availability.test.ts`, `contract.test.ts` T5 | Not duplicated |
| 120 min, no conflicts (960–1080) → available | `time.test.ts`, `availability.test.ts` | Not duplicated |
| 0 min (660–660) on open room → ZERO_OR_REVERSED | `time.test.ts`, `availability.test.ts`, `contract.test.ts` T4 | Not duplicated |
| Plain overlap / blocked / touching endpoints | AC3/AC4 blocks, T2, T3, T7 | Retested only at the 120/121 boundary |
| ROOM_BLOCKED vs OVERLAP precedence | `availability.test.ts` | Not duplicated |
| **121 min that also overlaps / hits a blocked room** | — none — | **Added (D3–D5)** |
| **0 min on a blocked room; 120 min adjacent on both sides; 120 min with overlap / blocked** | — none — | **Added (D1, D2, D6, D7)** |

## 2. Change

This section describes the tester’s contribution only (`ffc3270`), not the full PR. The earlier message update and changes to existing tests are in commit `4e505d6`.

- **Added:** `project/src/services/durationRegression.test.ts` (8 tests: D1–D8).
- **Not changed:** booking logic (`availability.ts`, `time.ts`), sample data (`sampleData.ts`), UI, existing tests.

## 3. Expected vs observed

| ID | Room | Interval (min) | Duration | Expected | Observed | Result |
|---|---|---|---|---|---|---|
| D1 | r4 (blocked) | 660–660 | 0 | unavailable, ZERO_OR_REVERSED, "Start time must be earlier than end time." | same | PASS |
| D2 | r1 | 780–900 (touches Physics Lab end and Office Hours start) | 120 | available | available | PASS |
| D3 | r1 | 780–901 (1 min into Office Hours) | 121 | unavailable, TOO_LONG (not OVERLAP), 121-min message | same | PASS |
| D4 | r1 | 779–900 (1 min inside Physics Lab) | 121 | unavailable, TOO_LONG (not OVERLAP), 121-min message | same | PASS |
| D5 | r4 (blocked) | 660–781 | 121 | unavailable, TOO_LONG (not ROOM_BLOCKED), 121-min message | same | PASS |
| D6 | r1 | 720–840 (covers Physics Lab) | 120 | unavailable, OVERLAP, 'Overlaps with "Physics Lab" (12:00 PM – 1:00 PM).' | same | PASS |
| D7 | r4 (blocked) | 660–780 | 120 | unavailable, ROOM_BLOCKED, "This room is currently blocked and unavailable for booking." | same | PASS |
| D8 | — | after D1–D7 | — | `sampleBookings` unchanged: 9 items, same values, order and object references | unchanged | PASS |

121-min message checked verbatim: *"This room can only be booked for up to 2 hours at a time. Your requested duration is 2 hr 1 min (121 min), which is 1 min over the limit. Please shorten your booking to 120 minutes or less."*

## 4. Commands and output

```
$ npx vitest run src/services/durationRegression.test.ts --reporter=verbose
 Test Files  1 passed (1)
      Tests  8 passed (8)

$ npm test                      # full suite
 Test Files  9 passed (9)
      Tests  127 passed (127)  # baseline before change: 119 passed

$ npm run typecheck
 exit=0
```

Full raw output: `duration-121-regression.log`.

## 5. Failures

None on the branch: 127/127 passed, typecheck clean.

## 6. Test strength check (mutation, in a throwaway copy)

In a temporary copy of the project (not the repo), the `TOO_LONG` check in `availability.ts` was moved after the blocked/overlap checks:

- Existing suites (incl. contract T5): **still pass** — they cannot detect this regression.
- New suite: **D3, D4, D5 fail** (expected TOO_LONG, received OVERLAP / ROOM_BLOCKED).

Conclusion: the new test covers a regression the existing tests miss. The temporary mutation was not committed to the repository.
