# AI Review — PR #3 "Improve duration feedback and add regression tests"

- **Project:** Smart Campus Room Availability Checker
- **Repository / branch:** Lev1106/smart-campus-practice-13 @ `fix/duration-feedback` (HEAD `ffc3270`), base `main` (`af3e045`)
- **Role:** AI Reviewer (read-only review of the PR diff)
- **Date:** 2026-12-03
- **Scope:** security, performance, tests

## 1. How the review was done

- Read the full PR diff (`gh pr diff 3`) and the head versions of `project/src/utils/time.ts`,
  `project/src/services/availability.ts`, `project/src/data/sampleData.ts`,
  `project/src/services/explanationAdapter.ts`, `project/src/components/ResultBanner.tsx`,
  `project/.gitignore` and the per-commit file lists (`git show --stat`).
- Every finding below was re-checked against the code at `ffc3270`.
- **Tests were NOT run by the reviewer.** Installing dependencies and running `vitest` / `tsc`
  on the downloaded code was not performed. All pass counts (119/119 → 127/127, typecheck clean)
  come only from the author's report and log and are marked as unverified.
- The PR has no CI checks (`statusCheckRollup` is empty), so no independent test run exists.

### Classification

| Status | Meaning |
|---|---|
| **Confirmed** | Checked directly against the code / repository at `ffc3270` |
| **Unverified** | Plausible, but needs a test run or information the reviewer does not have |
| **Unsupported** | A claim that the code / repository contradicts |

### Severity

High — wrong behaviour or a security issue. Medium — gap that can let a regression through or a
misleading artifact. Low — hygiene / maintainability. Info — no action needed.

## 2. Security findings

| ID | Severity | Status | File:line | Finding |
|---|---|---|---|---|
| S1 | Low | Confirmed | `project/test-reports/duration-121-regression.log:3,26` | The committed log exposes a local environment path (`/home/claude/repo/project`). Information disclosure about the build environment; not needed in the repository. |
| S2 | Low | Confirmed | `project/test-reports/duration-121-regression.md:5` | The report contains the author's full name. Minor personal data in a repository artifact. |
| S3 | Info | Confirmed | `project/src/utils/time.ts:84`, `project/src/components/ResultBanner.tsx:53` | No XSS risk: the reason is rendered as JSX text (escaped by React), there is no `dangerouslySetInnerHTML` in `src`, and the message only interpolates numbers. |

## 3. Performance findings

| ID | Severity | Status | File:line | Finding |
|---|---|---|---|---|
| P1 | Info | Confirmed | `project/src/utils/time.ts:84` | The change only builds a string; no performance impact. The rule engine (`availability.ts:79-82`, O(n) over bookings) is not touched by the PR. |

## 4. Test findings

| ID | Severity | Status | File:line | Finding |
|---|---|---|---|---|
| T1 | Medium | Confirmed | `project/src/utils/time.ts:84` | The new "N min over the limit" arithmetic (`duration - MAX_BOOKING_MINUTES`) is asserted only at 121 min (`1 min over`). The 180-min test (`availability.test.ts:137`) checks only `reasonCode`, not the message. An off-by-one in the formula would not be caught by a 1-minute case alone. Add e.g. 180 min → `"60 min over the limit"`. |
| T2 | Medium | Confirmed | `project/src/utils/time.ts:84` | The limit is hard-coded as "2 hours" and "120 minutes" while the overage uses `MAX_BOOKING_MINUTES`. If the constant changes, the message contradicts itself and the exact-string tests (121 min only) will not notice. Derive both parts from the constant. |
| T3 | Low | Confirmed | `project/src/services/durationRegression.test.ts:23-24`, `project/src/services/contract.test.ts:83`, `project/src/utils/time.test.ts:306` | The same long message is copied into three test files; the next wording change must edit all three. A shared fixture constant would avoid this. |
| T4 | Low | Confirmed | `project/src/services/durationRegression.test.ts:110-115` | D8 relies on running after D1–D7 in the same file. Run alone (`-t "D8"`, `.only`) or with shuffle, it passes trivially. Vitest runs files sequentially by default and no shuffle is configured, so it works today; checking the snapshot inside each `it.each` case would be robust. |
| T5 | Low | Confirmed | `project/src/services/explanationAdapter.ts:48-49` | No test covers the new message inside the explanation text: it becomes "…is unavailable: This room can only be booked…" (capital "This" after a colon, very long sentence). No UI test (`ResultBanner`, `App`) asserts the new text either. |
| T6 | Info | Confirmed | `project/src/services/durationRegression.test.ts:38-86` | Positive: D3–D5 pin the rule precedence (TOO_LONG before OVERLAP / ROOM_BLOCKED, `availability.ts:71-85`), which no existing test combined. |
| T7 | Info | Unverified | `project/test-reports/duration-121-regression.md:61-69` | The mutation check (moving TOO_LONG after blocked/overlap makes D3–D5 fail while existing suites pass) is logically consistent with the code, but was not reproduced by the reviewer. |

## 5. Report and PR hygiene findings

| ID | Severity | Status | File:line | Finding |
|---|---|---|---|---|
| R1 | Low | Confirmed | `project/test-reports/duration-121-regression.md:4,24,69` | The report describes only commit `ffc3270` (HEAD stated as `0c87085`, its parent). "Not changed: booking logic (`time.ts`)… existing tests" is true for that commit, but the PR as a whole changes `time.ts:84`, `contract.test.ts:83` and `time.test.ts:306` (commit `4e505d6`). As a PR-level artifact it is misleading; state the scope explicitly. |
| R2 | Low | Confirmed | `project/test-reports/duration-121-regression.log`, `project/.gitignore:2` | `*.log` is ignored, so the log was force-added. A raw log is not needed in the repository; the `.md` report or a PR attachment is enough. |

## 6. Author claims checked

| Claim (PR description / report) | Status | Evidence |
|---|---|---|
| Booking logic (`availability.ts`) and sample data unchanged | Confirmed | `git diff --stat main...HEAD` — neither file is in the diff |
| Duration validation message improved | Confirmed | `project/src/utils/time.ts:84` |
| 2 existing test files updated, 8 regression tests added | Confirmed | `contract.test.ts:83`, `time.test.ts:306`, `durationRegression.test.ts` (D1–D8) |
| Before 119/119, after 127/127 passed; typecheck clean | Unverified | Only the author's log; no CI, not run by the reviewer |
| Mutation check: D3–D5 fail, existing suites pass | Unverified | See T7 |
| "Not changed: `time.ts`, existing tests" (report section 2) | Unsupported at PR level | True only for commit `ffc3270`; see R1 |
| "Closes #1, Closes #2" | Unverified | Issue contents were not reviewed |

## 7. Merge decision

**Fix before merge:**

- **T1** — add a test with overage > 1 min (e.g. 180 min → "60 min over the limit").
- **T2** — build "2 hours" / "120 minutes" from `MAX_BOOKING_MINUTES` so the message cannot drift.
- **Run the suite and typecheck** (`npm test`, `npm run typecheck`) independently or add CI, since
  the 127/127 result is currently unverified.

**Optional (can be a follow-up):**

- T3 — shared constant for the expected message.
- T4 — make D8 independent of test order.
- T5 — explanation/UI test for the new message; consider lowercase after the colon.
- R1 — state in the report that it covers commit `ffc3270` only, or update it for the whole PR.
- R2, S1, S2 — drop the raw log and personal data from committed artifacts.

**No action:** S3, P1, T6, T7.

## 8. Verdict

Approve after T1 and T2 are fixed and tests are confirmed green by an independent run.
No security or performance blockers found.
