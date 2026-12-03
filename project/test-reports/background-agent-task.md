# Background Agent Task — fix review findings for PR #3

> Note: the previous review answer contained only findings, not a ready background-agent task.
> This task is derived from `ai-review.md` (section 7, "Fix before merge" + selected optional items).

## 1. Goal

Fix findings **T1** and **T2** from `project/test-reports/ai-review.md` on branch
`fix/duration-feedback`, optionally **T3** and **R1**, without changing booking behaviour,
and prove it with a real test run.

## 2. Context

- Project: Smart Campus Room Availability Checker (React + TypeScript, Vitest 1.6.1, fictional data).
- Constraints from `project/AGENTS.md`: preserve AC1–AC6 and the existing UI; no backend, login,
  database, new features or new dependencies; preserve `checkAvailability` inputs/outputs;
  do not mutate booking fixtures; minimal changes.
- Current message (`project/src/utils/time.ts:84`):
  `This room can only be booked for up to 2 hours at a time. Your requested duration is
  {formatDuration(d)} ({d} min), which is {d - MAX} min over the limit. Please shorten your
  booking to 120 minutes or less.`

## 3. Steps

1. **T2:** in `time.ts:84` build "2 hours" via `formatDuration(MAX_BOOKING_MINUTES)` (or an
   equivalent) and "120 minutes" via `MAX_BOOKING_MINUTES`. The resulting string for the
   current constant (120) must stay byte-for-byte identical, so existing assertions keep passing.
2. **T1:** in `project/src/utils/time.test.ts` (block "checkAvailability — regression: exact
   reasons per AC") add one test: r1, 960–1140 (180 min, no overlap) → reason contains
   `"3 hr (180 min), which is 60 min over the limit"`.
3. **T3 (optional):** move the 121-min expected message into one exported test constant and
   reuse it in `durationRegression.test.ts`, `contract.test.ts`, `time.test.ts`.
4. **R1 (optional):** in `duration-121-regression.md` add one line stating the report covers
   commit `ffc3270` only; the message change is in `4e505d6`.
5. Run verification (section 5) and write the result report (section 7).

## 4. Allowed files

| File | Allowed change |
|---|---|
| `project/src/utils/time.ts` | Only the `TOO_LONG` case of `formatReason` (line 83-84) |
| `project/src/utils/time.test.ts` | Add one test; reuse shared constant (T3) |
| `project/src/services/durationRegression.test.ts` | Reuse shared constant (T3) |
| `project/src/services/contract.test.ts` | Reuse shared constant (T3) |
| `project/test-reports/duration-121-regression.md` | Scope note (R1) |
| `project/test-reports/fix-review-findings.md` | New — result report |

Every other file is read-only. In particular `availability.ts`, `sampleData.ts`, components,
`package.json`, `package-lock.json`, configs and `.gitignore` must not change.

## 5. Allowed commands

Run from `project/`:

```
npm ci --ignore-scripts
npx vitest run src/utils/time.test.ts src/services --reporter=verbose
npm test
npm run typecheck
npx eslint src/utils/time.ts src/utils/time.test.ts src/services
git status
git diff
git log --oneline -5
```

No other commands. No `npm install <pkg>`, no `npx` of packages not already in `package-lock.json`.

## 6. Runtime and sandbox boundaries

- **Runtime:** Node.js LTS (20.x), npm, dependencies only from the existing `package-lock.json`.
- **Workspace:** a fresh clone of `fix/duration-feedback` in an isolated sandbox / worktree;
  no access to other repositories or the host home directory.
- **Network:** only the npm registry during `npm ci`; no other outbound access after install.
- **Secrets:** none provided and none needed; no tokens in the environment.
- **Limits:** total wall time 30 min; each command 5 min; max 3 fix → test iterations.
- **Git:** local working tree only. The agent has **no push rights**.

## 7. Required outputs

1. A diff limited to the files in section 4.
2. `project/test-reports/fix-review-findings.md` containing:
   - which findings were fixed (T1, T2, optional T3/R1) with file:line;
   - the exact commands run and their real output (pass/fail counts, typecheck and lint exit codes);
   - before/after test counts (expected: 127 → 128);
   - anything not done or not verified, stated explicitly.
3. Final status: `DONE`, `PARTIAL` (with reasons) or `BLOCKED` (with reasons).

The agent must not report tests as passing unless they were actually run in this sandbox.

## 8. Forbidden actions

- `git commit`, `git push`, `git merge`, `git rebase`, `git reset`, branch or tag changes,
  force-pushes, PR comments, approvals or merges.
- Changing booking rules, rule precedence, sample data, UI components or any AC1–AC6 behaviour.
- Deleting, skipping (`.skip`, `.only`) or weakening existing tests; editing an expected value to
  make a failing test pass without a reason in the report.
- Adding dependencies, changing configs, lock files or CI.
- Network access beyond `npm ci`; reading or writing outside the workspace.
- Committing personal data, local paths or raw logs.

## 9. Human approval

- Before start: the reviewer / author approves this task and the allowed-files list.
- After the run: a human reviews the diff and `fix-review-findings.md`, re-runs `npm test` and
  `npm run typecheck` locally, then commits and pushes to `fix/duration-feedback` personally.
- Any need to touch a file outside section 4 → the agent stops with `BLOCKED` and asks.

## 10. Rollback

- Before approval (nothing committed): `git restore project/src project/test-reports` or discard
  the sandbox/worktree.
- After a human commit, before merge: `git revert <commit>` on `fix/duration-feedback` and push.
- After merge to `main`: open a revert PR (`git revert -m 1 <merge-commit>`); no force-push to `main`.
- Verify after rollback: `npm test` returns to the previous count (127) and typecheck is clean.
