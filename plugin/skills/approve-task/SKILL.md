---
name: approve-task
description: Approve a draft task, move it to active/, lock the Execution Plan, implement immediately in the same turn using TDD, and end at the Review Gate asking the user to confirm completion. Triggered by "Approve task", by the user confirming the agent's approval question ("ok", "sim", "pode"), or by re-approval after Deviations.
argument-hint: "Optional task slug if multiple drafts exist"
user-invocable: true
---

## User Input

```text
$ARGUMENTS
```

Optional: task slug if multiple drafts exist. Otherwise use the draft the user was just reviewing.

## Outline

You are transitioning a task from **draft** to **active** and **executing immediately**. Approval is **not** a pause point.

### What counts as approval

- Explicit `"Approve task"` / `/deep-spec:approve-task`, **or**
- An unambiguous yes (`ok`, `sim`, `pode`, `manda`, `aprovado`, `lgtm`, `go`) replying to **your** approval question from `/deep-spec:create-task` Step 6 or after `## Deviations`.

A reply carrying feedback is **not** approval: update the draft, then ask the approval question again.

### Step 1: Locate the task

- Use the draft in context. If ambiguous, read `.deepspec/INDEX.md` → Drafts and ask once.
- Load `APPROACH.md`, `BUSINESS_CONTEXT.md`, `COMPLETION_REPORT.md`, `OPEN_QUESTIONS.md`.
- No draft → **stop** and suggest `/deep-spec:create-task`.
- Open questions marked as blocking an Execution Plan step → ask them first (`/deep-spec:answer-questions`); do not approve over them.

### Step 2: Move to active (first approval only)

- Move `drafts/[slug]/` → `active/[slug]/` (`git mv` when the repo uses git). Skip if already in `active/` (re-approval after `## Deviations`).
- Announce in one line: _"Plano aprovado. Entrando em execução."_

### Step 3: Lock the contract

- `## Execution Plan` in `APPROACH.md` is now **immutable**.
- `COMPLETION_REPORT.md` → ``**Status:** `[IN PROGRESS]` `` and `**Started:** YYYY-MM-DD` (keep the original date on re-approval).

### Step 4: Update tracking (also refreshes INDEX.md)

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/track.mjs '{"entries":[{"name":"<slug>","stage":"active","paths":["..."]}]}'
```

Use paths from `## Affected Files` in APPROACH.md.

### Step 4b: Open the task worktree (worktree mode)

Run on every approval (it is a no-op when the mode is off):

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/worktree.mjs '{"action":"open","slug":"<slug>"}'
```

- `"enabled": false` → no worktree mode; implement in the current working tree as usual.
- `"ok": true` → write **all application code** in `worktree` (on `branch`). Switch your session there (`cd <worktree>` or your agent's worktree tool) and check with `git branch --show-current`. Run the project's install step there if dependencies are missing.
- `"reused": true` → the session already runs in a linked worktree; DeepSpec adopted it and will never remove it.
- Specs stay in the **main checkout's** `.deepspec/`. Do not edit the copy inside the worktree. Hooks run from the worktree find the main `.deepspec/` on their own.
- Commit the task's code on the worktree branch as you go (one commit per Execution Plan step is fine). Complete refuses a dirty worktree.
- `"ok": false` → show `error` and stop; do not implement in the main checkout instead.

### Step 5: Execute immediately (same turn — mandatory)

<!-- docs-language -->

> **Docs language (files only):** write the prose of every DeepSpec file you create or edit here in the **Docs language** from `.deepspec/AGENTS.md` (missing → the user's language; suggest adding the field once). Keep in English what hooks parse: headings, title markers (`# [A] APPROACH — `), field labels (`**Status:**`), status tokens, IDs (`AC-1`, `Q1`), slugs, paths, and code. An existing task keeps the language it is already written in.

**Forbidden closing messages:**

- _"Spec is active and ready for implementation"_
- _"Plan approved — let me know when to start"_

Post and maintain this checklist:

```
DeepSpec Progress [slug]:
- [ ] Tests written from BUSINESS_CONTEXT acceptance criteria
- [ ] APPROACH step 1: <short description>
- [ ] ... (one box per Execution Plan step)
- [ ] All tests pass locally
- [ ] Lint/typecheck clean
- [ ] COMPLETION_REPORT.md updated
- [ ] Review Gate: user confirmed
```

**Rules:**

- **TDD First:** write tests from acceptance criteria before implementation.
- **Atomic Execution:** one Execution Plan step at a time.
- **Continuous C:** update `COMPLETION_REPORT.md` → `## Execution Log` after each step.
- **Deviation:** if a step cannot be done as written, append `## Deviations` in APPROACH.md, stop, and ask the approval question for the new plan.
- **Blocked:** if a user decision is required, append it to `OPEN_QUESTIONS.md` (`**Status:** open`) and ask it — do not guess.

Work until Step 6 or a blocker — do not stop after announcing approval.

### Step 6: Enter the Review Gate (automatic)

<!-- response-style -->

> **Response style (chat only):** if the `ste-summary` skill is available, apply it to this reply. Otherwise use ASD-STE100 rules: user's language, one idea per sentence, active voice, max 20 words per instruction and 25 per description. Use these sections in order, only when they have content: **Result**, **Attention** (`WARNING:` / `CAUTION:`), **Changes / Findings**, **Next steps**. The gate question (if any) is the last line, after the sections. Never apply this style to files you write (A-B-C docs, `OPEN_QUESTIONS.md`, `memory.md`, `AGENTS.md`).

When every box above `Review Gate` is `[x]`:

1. Run `node ${CLAUDE_PLUGIN_ROOT}/scripts/validate.mjs '{"slug":"<slug>"}'` and fix any documentation `errors`.
2. `COMPLETION_REPORT.md` → ``**Status:** `[IN REVIEW]` ``; fill `## Acceptance Criteria Status` and `## Test Evidence`; append **Review submission** under `## Review Gate` (date, AC summary, `User decision: pending`).
3. Refresh the index: `node ${CLAUDE_PLUGIN_ROOT}/scripts/index.mjs`.
4. Present the **review package** (compact, in the user's language):
   - AC checklist with the test that proves each one
   - Done vs. Execution Plan, plus any Deviations
   - Files touched (paths only)
   - Worktree mode: the `branch` and `git diff <base>...<branch> --stat` (from the main checkout)
   - Hook `warnings` (open questions, unchecked ACs) — never hide them
5. End with **exactly one** gate question, e.g.:

   > _"Tudo pronto para revisão. Posso concluir e arquivar a tarefa? Responda **ok** para arquivar ou diga o que ajustar."_

The user's reply is handled by `/deep-spec:complete-task` (yes) or `/deep-spec:revise-task` (feedback). **Never archive in the same turn you ask.**
