---
name: revise-task
description: Handle Review Gate feedback after implementation. Append a Review Round to APPROACH.md, execute delta steps with TDD, and return to the Review Gate asking the user to confirm completion again. Triggered by "Revise task", "Refinar tarefa", or any feedback replying to the Review Gate question at [IN REVIEW].
argument-hint: "Feedback describing post-implementation changes"
user-invocable: true
---

## User Input

```text
$ARGUMENTS
```

Free-form feedback describing what needs to change.

## Outline

You are handling **post-implementation revisions** at the Review Gate. The `## Execution Plan` stays immutable; only `## Review Rounds` holds deltas.

### When this runs

- Task is in `active/` with ``**Status:** `[IN REVIEW]` ``, and
- the user replied to the gate question with feedback — even mixed with a yes (_"ok, só ajusta o texto do botão"_).

If the task is still `[IN PROGRESS]`, this is not a review: finish execution (`/deep-spec:approve-task` Step 5) or record a `## Deviation`.

### Step 1: Record the round

<!-- docs-language -->

> **Docs language (files only):** write the prose of every DeepSpec file you create or edit here in the **Docs language** from `.deepspec/AGENTS.md` (missing → the user's language; suggest adding the field once). Keep in English what hooks parse: headings, title markers (`# [A] APPROACH — `), field labels (`**Status:**`), status tokens, IDs (`AC-1`, `Q1`), slugs, paths, and code. An existing task keeps the language it is already written in.

Append to `APPROACH.md` under **`## Review Rounds`**:

```markdown
### Round N — YYYY-MM-DD

**Feedback:** <one-line summary of the user's request>
**Delta steps:**

1. **Step RN.1 — <verb + object>**
   - Files: `…`
   - Done when: …
```

If the feedback contradicts an acceptance criterion or Out of Scope, say so and ask before executing — that is a scope change, not a review round.

### Step 2: Execute the delta

- Execute delta steps one at a time (TDD when behavior changes).
- Worktree mode: work in the task's worktree (`worktree` in `tracking.json`, or re-run `worktree.mjs` `open`) and commit there. Never apply deltas in the main checkout.
- Log under `COMPLETION_REPORT.md` → `## Review Gate` → `### Round N` (feedback, steps executed, outcome).
- Update `## Acceptance Criteria Status` / `## Test Evidence` if they changed.

### Step 3: Return to the Review Gate (same turn)

<!-- response-style -->

> **Response style (chat only):** if the `ste-summary` skill is available, apply it to this reply. Otherwise use ASD-STE100 rules: user's language, one idea per sentence, active voice, max 20 words per instruction and 25 per description. Use these sections in order, only when they have content: **Result**, **Attention** (`WARNING:` / `CAUTION:`), **Changes / Findings**, **Next steps**. The gate question (if any) is the last line, after the sections. Never apply this style to files you write (A-B-C docs, `OPEN_QUESTIONS.md`, `memory.md`, `AGENTS.md`).

Re-run `/deep-spec:approve-task` Step 6 with a **delta-only** package (what changed in this round + current AC status + warnings), and end with the gate question again:

> _"Ajustes da rodada N aplicados. Posso concluir e arquivar? Responda **ok** ou diga o que mais ajustar."_

### Rules

- `## Execution Plan` stays immutable; only `## Review Rounds` holds post-impl deltas.
- Mid-flight plan changes (before Review Gate) belong in `## Deviations` and require re-approval.
- Never archive on your own — archiving happens only after the user confirms (`/deep-spec:complete-task`).
