# [C] COMPLETION REPORT — Memory-driven changelog and release before push

> **The Evidence.** Updated continuously during Active execution.

**Status:** `[DONE]`
**Started:** 2026-12-14
**Completed:** 2026-12-14

## Execution Log

### Step 1 — Changelog core

- **Files touched:** `src/release/changelog.ts`, `test/integration/release/changelog.test.ts`
- **Tests added:** `AC-1`, `AC-2`, `AC-3`, semver part of `AC-4`
- **Decisions:** a slug counts as released when the changelog contains `**slug**`. `parseMemory` drops the period before `Ref:`, so the renderer puts it back. Without `[Unreleased]`, the sections go before the first `## [` heading.
- **Outcome:** ✅ done

### Step 2 — Version bump across sources

- **Files touched:** `src/release/version.ts`, `test/integration/release/version.test.ts`
- **Tests added:** `AC-4`
- **Decisions:** JSON is rewritten with 2-space indent + newline (npm format). The lockfile changes only at `version` and `packages[""]`. `spec/SKILL.md` changes only in the frontmatter.
- **Outcome:** ✅ done

### Step 3 — Release CLI

- **Files touched:** `src/release/release.ts`, `scripts/release.ts`, `package.json` (`release`, `release:check`), `test/integration/release/release.test.ts`
- **Tests added:** `AC-5`, end-to-end `AC-4` (temp git repo, build injected)
- **Decisions:** `runRelease` takes `build` as a parameter (CLI: `npm run build`), so tests skip the real build. The CLI refuses outside `main`, on a dirty tree, and with nothing to release. Annotated tag `vX.Y.Z` → push with `git push --follow-tags`.
- **Outcome:** ✅ done

### Step 4 — pre-push hook

- **Files touched:** `.githooks/pre-push`, `package.json` (`prepare`), `test/integration/release/pre-push.test.ts`
- **Tests added:** `AC-6` (temp repo + bare remote: feature push passes, `main` blocked, `main` passes after release)
- **Decisions:** only `refs/heads/main` is gated, and branch deletions are skipped. Without `node_modules/.bin/tsx` the hook warns and lets the push through (fail-open). `prepare` was run here, so `core.hooksPath=.githooks` is active in this checkout.
- **Outcome:** ✅ done

### Step 5 — Docs

- **Files touched:** `AGENTS.md` (§5 Releases), `.deepspec/AGENTS.md` (Notes for tasks)
- **Outcome:** ✅ done

### Step 6 — Final validation

- typecheck ✅, `npm test` 20 files pass, Prettier clean on all touched files.
- `npm run release -- --dry-run` on the real repo: `5.2.0 → 5.3.0` with the 4 archived tasks; hand-written `[Unreleased]` notes kept; output is Prettier-identical.
- `npm run release:check` exits 1 today (4 unreleased tasks). The real release was **not** run.
- **Outcome:** ✅ done

## Review Gate

### Review submission — 2026-12-14

- **Submitted by:** agent (auto on checklist complete)
- **AC summary:** AC-1 ✅, AC-2 ✅, AC-3 ✅, AC-4 ✅, AC-5 ✅, AC-6 ✅
- **User decision:** approved (2026-12-14, "ok")

## Test Evidence

- Integration: `test/integration/release/` — 4 files (changelog, version, release, pre-push), all passing; stable over 3 repeated runs.
- Full suite: `npm test` → PASS 20, FAIL 0.
- Manual verification: dry-run and `--check` on this repo (see Step 6).

## Deviations from APPROACH

- None to the plan. Extra file `src/release/release.ts` holds the release orchestration (plan, check, run) so the CLI stays thin and testable.

## Acceptance Criteria Status

- [x] AC-1 — verified by `test/integration/release/changelog.test.ts`
- [x] AC-2 — verified by `test/integration/release/changelog.test.ts`
- [x] AC-3 — verified by `test/integration/release/changelog.test.ts`
- [x] AC-4 — verified by `test/integration/release/version.test.ts`, `release.test.ts`
- [x] AC-5 — verified by `test/integration/release/release.test.ts`
- [x] AC-6 — verified by `test/integration/release/pre-push.test.ts`

## Performance / Non-Functional Checks

- Lint: ✅ on touched files. `npm run lint` still warns on `.deepspec/specs/archive/worktree-parallel-tasks/{APPROACH,OPEN_QUESTIONS}.md` (they were already like that, and this task did not touch them).
- Typecheck: ✅
- `--check` runtime: ~0.5 s (tsx start-up), no build.

## Lessons Learned

- Poku `it`/`describe` with async callbacks inside a `try/finally` must be awaited, or the `finally` cleanup removes the temp repo while assertions still run.
- `parseMemory` strips the trailing period of outcome summaries; any renderer that shows them as sentences must restore it.
- A pre-push hook cannot add commits to the push that triggered it (refs are fixed before it runs), so a release gate can only block and ask for a second push.

## Follow-ups

- [ ] Run the first real release (`npm run release`) → 5.3.0 before the next push to `main`.
- [ ] Optional: let `complete-task` suggest `npm run release` after archiving in this repo.
