# [B] BUSINESS CONTEXT — Worktree per active task

> **The Goal.** Why this task exists and how we'll know it's done.
> Acceptance Criteria here drive TDD in the Active stage.

## Problem Statement

Today all DeepSpec tasks run in one working tree. With two tasks active at once (e.g. `on-demand-memory` and `ste-chat-responses` in this repo), the code changes of both mix in the same branch. The Review Gate then shows a diff that is not one task's work, and you cannot approve one task and keep the other open. Users already work around this with manual worktrees, but then `.deepspec/` exists only in one checkout and the hooks fail in the others.

## User Story

> As a **developer running several DeepSpec tasks in parallel**, I want **each approved task to get its own worktree and branch** so that **the work stays isolated and is merged only when I confirm the Review Gate**.

## Business Value

- Impact: one clean diff per Review Gate; parallel tasks without branch mix-ups.
- Priority: medium
- Stakeholder(s): DeepSpec users with multi-agent / multi-task flows

## Acceptance Criteria (TDD targets)

- **AC-1 — Hooks find the spec root from a worktree**
  - **Given** a repo whose `.deepspec/` is only in the main checkout
  - **When** `track`/`validate`/`list` run with cwd = a linked worktree
  - **Then** they read and write the main checkout's `.deepspec/`

- **AC-2 — Tracking stores the worktree**
  - **Given** `track` receives `{"name":"x","stage":"active","worktree":"…","branch":"deepspec/x"}`
  - **When** it runs again without those fields
  - **Then** `worktree`/`branch` are kept until the task is archived; old `tracking.json` files still load

- **AC-3 — Approve creates an isolated worktree (mode on)**
  - **Given** worktree mode is enabled
  - **When** a draft is approved
  - **Then** a worktree on branch `deepspec/<slug>` exists under `../<repo>-worktrees/<slug>` from the base branch, and code changes happen only there
  - **And** if the session already runs in a linked worktree, that worktree is reused and recorded

- **AC-4 — Complete merges and cleans up**
  - **Given** a task at `[IN REVIEW]` with a clean worktree
  - **When** the user confirms the Review Gate
  - **Then** with `join: merge` (default) the branch merges into base (`--no-ff`), the worktree and branch are removed, and the task is archived
  - **And** with `join: pr` the branch is pushed and a PR is opened instead of merging
  - **And** on a merge conflict the task stays `[IN REVIEW]` and nothing is archived

- **AC-5 — Visible in INDEX / list; stale path warned**
  - **Given** an active task with a worktree
  - **Then** INDEX.md and `list` show its branch, and `validate` warns when the worktree path no longer exists

## Non-Functional Requirements

- Compatibility: mode off by default; non-git folders behave exactly as today.
- No new runtime dependencies (use `git` CLI).
- Works on macOS, Linux, Windows paths.

## Open Questions

Blocking decisions live in `OPEN_QUESTIONS.md` (same folder) — not here — so the index and panel can track them.

## Success Metric

Two tasks approved in parallel each reach the Review Gate with a diff that contains only their own files.
