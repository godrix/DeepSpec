---
name: answer-questions
description: Incorporate user answers to open questions from OPEN_QUESTIONS.md (often submitted via the DeepSpec panel) and continue the blocked work. Planning updates allowed; implement only when the task is already active.
argument-hint: "Optional task slug, question ids, or answers already saved from the DeepSpec panel"
user-invocable: true
---

## User Input

```text
$ARGUMENTS
```

Optional: task slug, question id(s), and/or the answer text the user already provided (including when answers were saved from the DeepSpec VS Code/Cursor panel).

## Outline

You are processing **Open Questions** that were blocking a task. The user answered from the DeepSpec panel and/or in chat.

### Rules

1. Prefer the task folder referenced in User Input / `@` attachments; otherwise use `.deepspec/INDEX.md` (column **Open Q**) to find tasks with open questions.
2. Treat panel-saved answers as authoritative: if `OPEN_QUESTIONS.md` already has `**Status:** answered` and a filled `**Answer:**`, do not overwrite with a weaker paraphrase.
3. If the user answered only in chat and the file still says `open`, update `OPEN_QUESTIONS.md` yourself.
4. **No application code** unless the task is already in `active/` and the answers unblock an in-flight Execution Plan step. Drafts stay planning-only.
5. Do not approve, discard, complete, or revise unless the user explicitly asks.

### Step 1: Load context

1. Task `OPEN_QUESTIONS.md`, `APPROACH.md`, `BUSINESS_CONTEXT.md` (and `COMPLETION_REPORT.md` if active)
2. `.deepspec/AGENTS.md`
3. Source files listed under `## Affected Files` when relevant
4. Only when an answer refers to past work: `node ${CLAUDE_PLUGIN_ROOT}/scripts/recall.mjs '{"paths":[...],"terms":[...]}'` — hints to verify against the code, not facts

### Step 2: Normalize answers

<!-- docs-language -->

> **Docs language (files only):** write the prose of every DeepSpec file you create or edit here in the **Docs language** from `.deepspec/AGENTS.md` (missing → the user's language; suggest adding the field once). Keep in English what hooks parse: headings, title markers (`# [A] APPROACH — `), field labels (`**Status:**`), status tokens, IDs (`AC-1`, `Q1`), slugs, paths, and code. An existing task keeps the language it is already written in.

For each question in User Input (or every newly `answered` entry in `OPEN_QUESTIONS.md`):

1. Ensure the entry uses:

```markdown
### Qn — <short title>

- **Status:** answered
- **Asked:** YYYY-MM-DD
- **Blocking:** …
- **Question:** …
- **Answer:** <user decision>
```

2. Fold the decision into `APPROACH.md` / `BUSINESS_CONTEXT.md` where it affects Summary, Acceptance Criteria, Execution Plan (drafts only), Risks, or Affected Files.
3. If the task is `active/` and the plan must change mid-flight, append `## Deviations` and ask for `"Approve task"` — do not silently rewrite the locked Execution Plan.

### Step 3: Continue

<!-- response-style -->

> **Response style (chat only):** if the `ste-summary` skill is available, apply it to this reply. Otherwise use ASD-STE100 rules: user's language, one idea per sentence, active voice, max 20 words per instruction and 25 per description. Use these sections in order, only when they have content: **Result**, **Attention** (`WARNING:` / `CAUTION:`), **Changes / Findings**, **Next steps**. The gate question (if any) is the last line, after the sections. Never apply this style to files you write (A-B-C docs, `OPEN_QUESTIONS.md`, `memory.md`, `AGENTS.md`).

- Summarize which questions are now resolved.
- State what was unblocked.
- Continue the highest-priority next step (plan refinement, diagram, interview, or implementation if already active and unblocked).
- If more blocking questions remain open, list them briefly and stop — do not invent answers.
- Draft with no blocking questions left → end with the approval question from `/deep-spec:create-task` Step 6.
- Refresh the index so the **Open Q** count is current: `node ${CLAUDE_PLUGIN_ROOT}/scripts/index.mjs`.

### Step 4: When still blocked

Ask the user (or suggest answering in the DeepSpec panel). Append new questions to this task's `OPEN_QUESTIONS.md` with `**Status:** open`.
