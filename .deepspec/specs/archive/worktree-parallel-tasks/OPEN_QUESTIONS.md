# Open Questions — Worktree per active task

> **Agent-maintained.** Add questions here when blocked on a user decision.

**Format:** use `### Qn — short title` for each question.
Set `**Status:** answered` and fill `**Answer:**` when resolved.

---

### Q1 — How to "join" the work at complete

- **Status:** answered
- **Asked:** 2026-12-14
- **Blocking:** Execution Plan step 6
- **Question:** When the user OKs the Review Gate, should DeepSpec (a) merge the branch into base locally (`--no-ff`) and remove the worktree, (b) push the branch and open a PR, leaving the merge to the user, or (c) let the project choose in config (default = a)?
- **Answer:** (c) — configurable `worktrees.join: "merge" | "pr"`, default `merge` (local `--no-ff` merge + worktree removal). (2026-12-14)

### Q2 — Where worktrees live

- **Status:** answered
- **Asked:** 2026-12-14
- **Blocking:** Execution Plan step 5 (default only)
- **Question:** Default folder for worktrees: sibling `../<repo>-worktrees/<slug>` (suggested) or inside the repo `.deepspec/worktrees/<slug>` (needs gitignore)? Orca users already have their own worktree folder — should DeepSpec reuse the current worktree when the session already runs in one?
- **Answer:** Suggested default accepted: `../<repo>-worktrees/<slug>`; when the session already runs in a linked worktree (e.g. Orca), reuse it instead of creating a new one. (2026-12-14)
