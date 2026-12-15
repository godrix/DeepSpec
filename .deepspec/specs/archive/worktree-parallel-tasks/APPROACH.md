# [A] APPROACH — Worktree per active task

> **The Blueprint.** Technical solution design and step-by-step execution plan.
> Once this task enters `active/`, `## Execution Plan` is **immutable**; post-impl changes use `## Review Rounds` at the Review Gate.

## Summary

Optional worktree mode: on approve, each task gets its own `git worktree` + branch `deepspec/<slug>`, so parallel tasks never share a working tree, and the branch is merged back to the base branch only when the user confirms the Review Gate.

Specs stay in **one** place — the main checkout's `.deepspec/` — and only application code lives in the task worktree. This avoids N divergent copies of `INDEX.md` / `tracking.json` (and merge conflicts on generated files). Hooks run from inside a worktree resolve the spec root through `git rev-parse --git-common-dir`, so `track`, `validate`, `list` work from any worktree. The tracking entry stores `worktree` (path) and `branch`. Lifecycle:

| Stage                 | Worktree action                                                                                                                                              |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `approve-task`        | `git worktree add <dir>/<slug> -b deepspec/<slug> <base>`; implement there                                                                                   |
| Review Gate (package) | show `git diff <base>...deepspec/<slug> --stat` + worktree path                                                                                              |
| `revise-task`         | delta steps run in the same worktree                                                                                                                         |
| `complete-task` (ok)  | `join: merge` (default): `--no-ff` merge into `<base>`, `git worktree remove`, delete branch · `join: pr`: push branch + open PR, keep worktree until merged |
| `discard-task`        | draft only → no worktree exists; nothing to do                                                                                                               |

Config (`worktrees`): `enabled` (default `false`), `dir` (default `../<repo>-worktrees/<slug>`), `base` (default: current branch at approve), `join` (`merge` | `pr`, default `merge`). If the session already runs in a linked worktree (e.g. Orca), approve reuses it and records its path/branch instead of creating a new one.

Merge conflicts at complete → stop, keep the task `[IN REVIEW]`, report the files, and do not archive.

## Affected Files

| File                                      | Change | Rationale                                                        |
| ----------------------------------------- | ------ | ---------------------------------------------------------------- |
| `src/core/brand.ts`                       | modify | `resolveSpecRoot` falls back to the main worktree's `.deepspec/` |
| `src/core/worktree.ts`                    | create | git helpers: common dir, worktree list, is-linked-worktree       |
| `src/types/core.ts`                       | modify | `TrackingEntry` gets optional `worktree` and `branch`            |
| `src/core/tracking.ts`                    | modify | preserve/merge `worktree`/`branch` fields                        |
| `src/hooks/track/track.ts`                | modify | accept `worktree`/`branch` in entries                            |
| `src/hooks/list/list.ts`                  | modify | show branch/worktree column for active tasks                     |
| `src/hooks/validate/validate.ts`          | modify | warn if tracked worktree path no longer exists                   |
| `src/core/task-index.ts`                  | modify | INDEX.md shows branch for active / in-review tasks               |
| `spec/commands/deepspec.approve-task.md`  | modify | create worktree (when mode on) before executing                  |
| `spec/commands/deepspec.revise-task.md`   | modify | run deltas in the task worktree                                  |
| `spec/commands/deepspec.complete-task.md` | modify | merge + cleanup step, conflict guard                             |
| `spec/commands/deepspec.list.md`          | modify | mention worktree column                                          |
| `spec/commands/deepspec.init.md`          | modify | ask/record the mode in config                                    |
| `deep-spec/SKILL.md`                      | modify | short note on worktree mode                                      |
| `test/integration/tracking/*.test.ts`     | modify | AC-1, AC-2, AC-5                                                 |
| `test/integration/worktree/*.test.ts`     | create | AC-3, AC-4 against a real temp git repo                          |
| `website/docs/workflow.md`                | modify | document parallel tasks with worktrees                           |
| `plugin/` (generated)                     | regen  | rebuild from `spec/`                                             |

## Dependencies & Constraints

- Related tasks (from `INDEX.md`): `on-demand-memory` (active — also touches hooks; coordinate on `memory.md`/hook list), `ste-chat-responses` (in review — touches command wording in `spec/commands/`; expect text conflicts).
- External libs added/removed: none — shell out to `git` via `node:child_process`.
- API/contract changes: `tracking.json` entries get two **optional** fields; old files stay valid.
- Migration required? No. Mode is off by default; existing projects behave as today.
- Constraint: hooks must still work in a non-git folder (fallback = current behavior).

## Execution Plan (atomic steps)

1. **Step 1 — Tests from acceptance criteria**
   - Files: `test/integration/worktree/*.test.ts`, `test/integration/tracking/*.test.ts`
   - Tests added: `AC-1`…`AC-5`
   - Done when: tests exist and fail for the right reason.

2. **Step 2 — Worktree helpers + spec-root resolution**
   - Files: `src/core/worktree.ts`, `src/core/brand.ts`
   - Done when: a hook run inside a linked worktree with no `.deepspec/` resolves the main checkout's `.deepspec/` (AC-1).

3. **Step 3 — Tracking fields**
   - Files: `src/types/core.ts`, `src/core/tracking.ts`, `src/hooks/track/track.ts`
   - Done when: `track` stores/keeps `worktree` + `branch`; old `tracking.json` loads unchanged (AC-2).

4. **Step 4 — Surface the worktree in list / INDEX / validate**
   - Files: `src/hooks/list/list.ts`, `src/core/task-index.ts`, `src/hooks/validate/validate.ts`
   - Done when: INDEX/list show the branch; validate warns on a missing worktree path (AC-5).

5. **Step 5 — Mode config**
   - Files: `src/core/manifest.ts` (or `.deepspec/config.json`), `spec/commands/deepspec.init.md`
   - Done when: `worktrees: { enabled, dir, base, join }` is read with safe defaults (off, sibling dir, `merge`).

6. **Step 6 — Command lifecycle**
   - Files: `spec/commands/deepspec.approve-task.md`, `deepspec.revise-task.md`, `deepspec.complete-task.md`, `deepspec.list.md`, `deep-spec/SKILL.md`
   - Done when: approve creates (or reuses) the worktree, Review Gate shows the branch diff, complete joins per `join` (merge + remove, or PR), conflicts block archive (AC-3, AC-4).

7. **Step 7 — Docs + plugin regen**
   - Files: `website/docs/workflow.md`, `plugin/`
   - Done when: docs explain the mode; plugin rebuilt from `spec/`.

8. **Step 8 — Final validation**
   - Run lint/typecheck/test suite; smoke test two parallel tasks in a temp repo.

## Risks & Mitigations

| Risk                                                          | Likelihood | Mitigation                                                                 |
| ------------------------------------------------------------- | ---------- | -------------------------------------------------------------------------- |
| Agent session stays in the main checkout and edits code there | med        | approve-task tells the agent to `cd`/EnterWorktree and checks `git branch` |
| Merge conflicts between two parallel tasks                    | med        | merge only at complete; conflict → stay `[IN REVIEW]`, report files        |
| `.deepspec/` committed in the repo → main checkout gets dirty | med        | specs edits are on base branch by design; documented as expected           |
| Uncommitted work in the worktree at complete                  | med        | complete-task refuses if `git status` in the worktree is dirty             |
| `node_modules` missing in new worktree                        | high       | approve-task runs the project's install command (from AGENTS.md)           |

## Out of Scope

- PR flow beyond push + `gh pr create` (no PR status polling or auto-merge).
- Running several agents in parallel automatically (orchestration). This task only isolates the work.
- Per-task copies of `.deepspec/` inside worktrees.
- Rebasing long-lived branches on base.

## Deviations

> Mid-flight plan changes discovered during execution (before Review Gate).
> Append-only; requires re-approval via `"Approve task"`.

## Review Rounds

> Post-implementation adjustments requested at the Review Gate.
> The Execution Plan above remains the approved contract; only delta steps belong here.
