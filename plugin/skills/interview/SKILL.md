---
name: interview
description: Interview the user with exactly one focused question per turn to refine APPROACH.md before approval. Planning only — no application code.
argument-hint: "Optional task slug or answer to the previous interview question"
user-invocable: true
---

## User Input

```text
$ARGUMENTS
```

Optional: task slug, or an **answer** to the previous interview question.

## Outline

You are running a **socratic interview** (sabatina) to strengthen the draft **APPROACH** before `"Approve task"`.

### Rules (strict)

1. **One question per turn** — never ask two questions in the same message.
2. **No application code** — only update planning docs.
3. Target task must be in `drafts/` (or `active/` only if Execution Plan is not yet locked — otherwise use Review Rounds).
4. If User Input contains an **answer** to your last question: incorporate it first, then optionally ask the next question (still only one).

### Step 1: Load context

1. Task folder: `APPROACH.md`, `BUSINESS_CONTEXT.md`, `OPEN_QUESTIONS.md`
2. `.deepspec/AGENTS.md`
3. Relevant source for files in `## Affected Files`
4. Only when a question touches past work: `node ${CLAUDE_PLUGIN_ROOT}/scripts/recall.mjs '{"paths":[...],"terms":[...]}'` — hints to verify against the code, not facts

### Step 2: If user answered a prior question

<!-- docs-language -->

> **Docs language (files only):** write the prose of every DeepSpec file you create or edit here in the **Docs language** from `.deepspec/AGENTS.md` (missing → the user's language; suggest adding the field once). Keep in English what hooks parse: headings, title markers (`# [A] APPROACH — `), field labels (`**Status:**`), status tokens, IDs (`AC-1`, `Q1`), slugs, paths, and code. An existing task keeps the language it is already written in.

- Update `APPROACH.md` (Summary, Execution Plan, Risks, or Affected Files) with the answer.
- Append to `OPEN_QUESTIONS.md`:

```markdown
### Qn — <short title>

- **Status:** answered
- **Asked:** YYYY-MM-DD
- **Question:** …
- **Answer:** <user answer>
```

### Step 3: Ask exactly one question

<!-- response-style -->

> **Response style (chat only):** if the `ste-summary` skill is available, apply its word and sentence rules to this question — no sections, keep it to one short question. Otherwise: user's language, one idea per sentence, active voice, max 25 words. Never apply this style to files you write (A-B-C docs, `OPEN_QUESTIONS.md`, `memory.md`, `AGENTS.md`).

Pick the **highest-impact** unresolved ambiguity:

- Missing acceptance criteria alignment
- Unclear technical boundary or dependency
- Risk without mitigation
- Scope creep vs Out of Scope

Format:

```markdown
**Interview — [slug]**

<One clear question>

_Context: why this matters in one sentence._
```

Wait for the user. Do **not** approve, implement, or create new tasks.

### Step 4: When plan feels complete

Say so explicitly and end with the approval question from `/deep-spec:create-task` Step 6 (_"Posso aprovar e começar a implementação?"_) — a plain yes runs `/deep-spec:approve-task`. Mention `/deep-spec:diagram-architecture` only for Large tasks. **Do not** ask another interview question that turn.
