# [C] COMPLETION REPORT — Worktree per active task

> **The Evidence.** Updated continuously during Active execution.

**Status:** `[DONE]`
**Started:** 2026-12-14
**Completed:** 2026-12-14

## Execution Log

### Setup — fast-forward branch to main

- **Decisions:** branch `godrix/feat-worktree-parallel-tasks` had no commits and main was 9 commits ahead (incl. versioned `.deepspec/`), so `git merge --ff-only main` before coding. This worktree (`anthias`) is the reused worktree (Q2).
- **Outcome:** ✅ done

### Step 1 — Tests from acceptance criteria

- **Files touched:** `test/integration/worktree/worktree.test.ts`
- **Tests added:** AC-1 (4), AC-2 (2), AC-3 (4), AC-4 (6), AC-5 (2) — run against real temp git repos.
- **Decisions:** tracking-field tests live in the worktree suite (they need the same repo fixture) instead of `tracking.test.ts`.
- **Outcome:** ✅ done (mutation check: forcing `resolveWorkspace` to always return main makes AC-1 fail)

### Step 2 — Worktree helpers + spec-root resolution

- **Files touched:** `src/core/worktree.ts` (new), all `src/hooks/*/index.ts`
- **Decisions:** `resolveWorkspace(dir)`: linked worktree + main checkout has `.deepspec/` → main when the worktree has no copy, or when main's config enables the mode. Mode off + local copy → local (today's behavior, no surprise for existing users). Every hook entry point goes through it.
- **Outcome:** ✅ done

### Step 3 — Tracking fields

- **Files touched:** `src/types/core.ts`, `src/core/tracking.ts`
- **Decisions:** optional `worktree`, `branch`, `base`, `reused`. Observed values win, otherwise kept; dropped on `archive`. Worktree change counts as `moved`.
- **Outcome:** ✅ done

### Step 4 — list / INDEX / validate

- **Files touched:** `src/hooks/list/list.ts`, `src/core/task-index.ts`, `src/hooks/validate/validate.ts`
- **Decisions:** no new INDEX column (keeps format stable); active rows prefix the summary with `` `⎇ branch` · ``. `list` appends `⎇ branch`. `validate` warns on a missing worktree path.
- **Outcome:** ✅ done

### Step 5 — Mode config

- **Files touched:** `src/core/worktree.ts` (`readWorktreeConfig`), `spec/commands/deepspec.init.md`
- **Decisions:** `.deepspec/config.json` → `worktrees: { enabled=false, dir="../{repo}-worktrees/{slug}", base?, join="merge"|"pr" }`; invalid JSON/values fall back to defaults. Init only mentions the mode and writes the file on a yes.
- **Outcome:** ✅ done

### Step 6 — Command lifecycle

- **Files touched:** `src/hooks/worktree/{index,worktree}.ts` (new hook), `spec/commands/deepspec.{approve-task,revise-task,complete-task,list}.md`, `spec/SKILL.md`
- **Decisions:** the git work is a deterministic `worktree.mjs` hook (`open` / `close`) so it is testable, not left to the agent. `open`: no-op when off; idempotent; adopts the current linked worktree (`reused`). `close`: refuses dirty worktree, refuses when main checkout is not on `base`, `merge --no-ff`, aborts on conflict and lists files, removes worktree + branch unless `reused`; `join: pr` returns push + `gh pr create` commands. Complete runs `close` as Step 1b, before any doc edit, so a failure leaves the task untouched at `[IN REVIEW]`.
- **Outcome:** ✅ done

### Step 7 — Docs + plugin regen

- **Files touched:** `website/docs/workflow.md`; regenerated `plugin/`, `deep-spec/`, `.deepspec/hooks/` via `npm run build`
- **Outcome:** ✅ done

### Step 8 — Final validation

- **Snippets / commands:** `npm test` (16 files pass), `npm run lint` (clean), `npm run typecheck` (clean); smoke test with built `lib/hooks/*.mjs`: two tasks opened in parallel, `list` run from inside a worktree, both closed → two `--no-ff` merges, worktrees removed.
- **Outcome:** ✅ done

## Review Gate

### Review submission — 2026-12-14

- **Submitted by:** agent (auto on checklist complete)
- **AC summary:** AC-1 ✅, AC-2 ✅, AC-3 ✅, AC-4 ✅, AC-5 ✅
- **User decision:** approved (2026-12-14, "ok")

## Test Evidence

- Integration: `test/integration/worktree/worktree.test.ts` — 18 tests passing (real git repos in tmp)
- Full suite: `npm test` → PASS 16 files, FAIL 0
- Manual verification: e2e smoke with compiled hooks (see Step 8)

## Deviations from APPROACH

Minor, no scope change:

- **New hook `worktree.mjs`** (`src/hooks/worktree/`) — not in Affected Files; Step 6 needed deterministic git operations to satisfy AC-3/AC-4 with tests.
- **Config in `.deepspec/config.json`** instead of `manifest.ts` (manifest is rewritten by init/sync; config is user-owned).
- **`spec/SKILL.md`** edited instead of `deep-spec/SKILL.md` (the latter is now generated from `spec/` on main).
- Tracking tests placed in `test/integration/worktree/` instead of `test/integration/tracking/`.

## Acceptance Criteria Status

- [x] AC-1 — Hooks find the spec root from a worktree — `worktree.test.ts` › AC-1
- [x] AC-2 — Tracking stores the worktree — `worktree.test.ts` › AC-2
- [x] AC-3 — Approve creates an isolated worktree — `worktree.test.ts` › AC-3
- [x] AC-4 — Complete merges and cleans up — `worktree.test.ts` › AC-4
- [x] AC-5 — Visible in INDEX / list; stale path warned — `worktree.test.ts` › AC-5

## Performance / Non-Functional Checks

- Lint: ✅
- Typecheck: ✅
- No new runtime dependencies (git CLI via `node:child_process`).
- Mode off by default; non-git folders unchanged (tested).

## Lessons Learned

- Hooks resolve the workspace from `cwd`; in a linked worktree that has its own committed `.deepspec/` copy, they silently use the stale copy unless the main checkout enables worktree mode.
- Join the branch (`worktree.mjs close`) before editing any task doc at complete, so a merge failure leaves the task untouched at `[IN REVIEW]`.

## Follow-ups

- [ ] Commit this task's code on `godrix/feat-worktree-parallel-tasks` and merge it into `main` (this task's worktree was not recorded in tracking, so complete did not merge it).
- [ ] Decide whether to enable worktree mode (`.deepspec/config.json`) in this repo's dogfooded instance.
- [ ] Release note / CHANGELOG entry for the `worktree` hook.
