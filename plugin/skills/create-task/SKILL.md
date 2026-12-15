---
name: create-task
description: Create a new DeepSpec task in drafts/ with the A-B-C documentation flow (APPROACH, BUSINESS_CONTEXT, COMPLETION_REPORT). Planning only — no application code. Optionally scope by task name, affected paths, or a free-form description. Ends by asking the user to approve the plan.
argument-hint: "Task name, affected paths, or a description of the work to plan"
user-invocable: true
---

## User Input

```text
$ARGUMENTS
```

The User Input decides scope:

- **Task name** (e.g. `auto-save-by-sound`): create draft for that feature.
- **Paths** (e.g. `src/api/upload.ts`): infer task scope from affected files.
- **Description** (e.g. `add retry logic to payment webhook`): plan from the described concern.
- **Empty:** ask the user what task to create before proceeding.

## Outline

You are creating a **draft task** under `.deepspec/specs/drafts/`. This phase is **planning only** — do **NOT** modify application code.

### Step 1: Resolve the task slug

- Normalize the task name to **kebab-case** (e.g. `Auto Save by Sound` → `auto-save-by-sound`).
- Check `.deepspec/INDEX.md` **and** the stage folders. If the slug exists in `drafts/`, `active/`, or `archive/`, **stop** and ask for a different name. Do **not** auto-append numbers.
- The slug is the task's identity across all stages.

### Step 2: Load context (strict order)

1. Open files & terminal output
2. `.deepspec/INDEX.md` — spot related or overlapping tasks
3. `.deepspec/AGENTS.md`
4. Related task folders **found via INDEX.md** (only those that matter)
5. Project source (especially paths named in input)
6. Ask the user as last resort

Do **not** read `memory.md` whole. Once you know which paths the task touches, and `INDEX.md` lists archived tasks, recall what is known about them:

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/recall.mjs '{"paths":["src/..."],"terms":["<keyword>"]}'
```

Pass `terms` in the project's Docs language (see `.deepspec/AGENTS.md`); add the English term too when older tasks may use it. Results are **hints, not facts**: check each one against the current code before it shapes the plan. If the code disagrees, the code wins — offer to forget the lesson (`memory.mjs` with `forget`). An empty result means memory knows nothing here: read the code or ask, never guess.

If an **active or draft** task already covers this work, say so and ask whether to extend it instead of creating a duplicate.

### Step 3: Create the task folder

<!-- docs-language -->

> **Docs language (files only):** write the prose of every DeepSpec file you create or edit here in the **Docs language** from `.deepspec/AGENTS.md` (missing → the user's language; suggest adding the field once). Keep in English what hooks parse: headings, title markers (`# [A] APPROACH — `), field labels (`**Status:**`), status tokens, IDs (`AC-1`, `Q1`), slugs, paths, and code. An existing task keeps the language it is already written in.

Create `.deepspec/specs/drafts/[slug]/` and generate four files from templates:

- `APPROACH.md` — from `${CLAUDE_PLUGIN_ROOT}/templates/APPROACH.template.md`
- `BUSINESS_CONTEXT.md` — from `${CLAUDE_PLUGIN_ROOT}/templates/BUSINESS_CONTEXT.template.md`
- `COMPLETION_REPORT.md` — from `${CLAUDE_PLUGIN_ROOT}/templates/COMPLETION_REPORT.template.md` with ``**Status:** `[PENDING]` `` and `**Started:**` set to today
- `OPEN_QUESTIONS.md` — from `${CLAUDE_PLUGIN_ROOT}/templates/OPEN_QUESTIONS.template.md` (empty queue; agent fills when blocked)

Optional later: `ARCHITECTURE.md` — generate with `/deep-spec:diagram-architecture` (not created at draft by default).

Fill templates according to **task sizing**:

| Size   | Scope                | Density                                 |
| ------ | -------------------- | --------------------------------------- |
| Small  | < 2h, 1–3 files      | Bullet steps; AC as bullets; drop empty |
| Medium | half-day, 3–10 files | Full A-B-C (default)                    |
| Large  | > 1 day, 10+ files   | Full A-B-C + diagram; consider split    |

- Replace `[name]` with the human-readable task title.
- `## Summary` in APPROACH.md is **one sentence first** — INDEX.md shows it, so make it scannable.
- List related tasks from INDEX.md under `## Dependencies & Constraints` → `Related tasks`.
- Small tasks: delete template sections that would stay empty instead of leaving placeholders.

### Step 4: Record blocking questions

Anything you could not decide goes to `OPEN_QUESTIONS.md` as `**Status:** open` with `**Blocking:**` naming the step it blocks. Do not bury questions in prose.

### Step 5: Register in tracking (also refreshes INDEX.md)

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/track.mjs '{"entries":[{"name":"<slug>","stage":"draft","paths":["src/..."]}]}'
```

Run it even when paths are unknown (`"paths":[]`) so the task appears in INDEX.md. Paths live in `tracking.json`, not duplicated in prose artifacts.

### Step 6: Present and ask for approval

<!-- response-style -->

> **Response style (chat only):** if the `ste-summary` skill is available, apply it to this reply. Otherwise use ASD-STE100 rules: user's language, one idea per sentence, active voice, max 20 words per instruction and 25 per description. Use these sections in order, only when they have content: **Result**, **Attention** (`WARNING:` / `CAUTION:`), **Changes / Findings**, **Next steps**. The gate question (if any) is the last line, after the sections. Never apply this style to files you write (A-B-C docs, `OPEN_QUESTIONS.md`, `memory.md`, `AGENTS.md`).

In the user's language, show: slug, one-line summary, AC list (titles only), Execution Plan step titles, and open questions (if any).

- **No blocking questions** → end with **one** approval question:

  > _"Plano pronto em `drafts/<slug>`. Posso aprovar e começar a implementação? Responda **ok** ou diga o que ajustar."_

  Example shape (pt):

  ```md
  ## Resultado

  Criei o rascunho `retry-webhook`. O webhook de pagamento tenta de novo 3 vezes.

  ## Atenção

  CUIDADO: O rascunho `payment-logs` altera o mesmo arquivo.

  ## Critérios de aceite

  - AC-1 — Tenta de novo depois de erro 5xx
  - AC-2 — Para depois de 3 tentativas

  Plano pronto em `drafts/retry-webhook`. Posso aprovar e começar a implementação? Responda **ok** ou diga o que ajustar.
  ```

  A plain yes runs `/deep-spec:approve-task` in the next turn. Feedback → update the draft and ask again.

- **Blocking questions** → ask the most important one (or point to `OPEN_QUESTIONS.md`) instead of the approval question.

**NO CODE RULE:** Do not create or modify files under `src/`, `app/`, `lib/`, or other application directories in this phase.
