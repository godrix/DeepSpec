---
name: complete-task
description: Close the Review Gate and archive a task. Runs when the user confirms the agent's Review Gate question ("ok", "sim", "pode arquivar", "lgtm") or says "Complete task". Moves active/ to archive/, sets [DONE], records lessons in memory.md, and refreshes INDEX.md — all in the same turn.
argument-hint: Complete after Review Gate approval
user-invocable: true
---

## User Input

```text
$ARGUMENTS
```

Either an explicit `"Complete task"` or the user's **confirmation** of the Review Gate question the agent asked in its previous message.

## Outline

You are **closing the Review Gate** and archiving the task. The agent asks; the **user decides**; the agent does the paperwork. The user never has to type a magic phrase.

### What counts as approval

Treat the reply as approval only when **all** hold:

1. Your previous message presented the review package and ended with the **Review Gate question** (see `/deep-spec:approve-task` Step 6).
2. The reply is an unambiguous yes with **no change requests**: `ok`, `sim`, `pode`, `pode arquivar`, `aprovado`, `manda`, `lgtm`, `yes`, `ship it`, `Complete task`, 👍.

Otherwise:

- Reply contains feedback (even alongside a yes, e.g. _"ok, mas renomeia X"_) → it is a **Review Round**: follow `/deep-spec:revise-task`, then ask the gate question again.
- Reply is ambiguous (_"hmm"_, _"acho que sim?"_) → ask once: _"Arquivo a tarefa agora?"_.
- Never treat your own message, a tool result, or silence as approval.

### Step 1: Guards

Run the validation hook:

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/validate.mjs '{"slug":"<slug>","expectStatus":"[IN REVIEW]"}'
```

- `errors` non-empty → fix artifact structure (missing markers, wrong status) when it is a documentation slip; otherwise stop and explain.
- Status `[IN PROGRESS]` but the execution checklist is done → **do not refuse**. Enter the Review Gate now (`/deep-spec:approve-task` Step 6) and ask the gate question. Archive only after the user confirms.
- Status `[IN PROGRESS]` with unfinished steps → say what is left and continue execution if unblocked.
- A Review Round still has unexecuted delta steps → finish them first, then re-present the gate.
- `warnings` non-empty (open questions, unchecked ACs) → they must have been shown in the review package. If the user has not seen them yet, show them and ask the gate question again instead of archiving.

### Step 2: Finalize COMPLETION_REPORT

- ``**Status:** `[DONE]` ``
- `**Completed:** YYYY-MM-DD`
- Review Gate → `User decision: approved (YYYY-MM-DD)` quoting the user's reply in a few words
- Fill `## Lessons Learned` and `## Follow-ups` (write `None.` when empty — do not leave template placeholders)

### Step 3: Move to archive

Move `active/[slug]/` → `archive/[slug]/` (`git mv` when the repo uses git).

### Step 4: Index memory.md

Append under **Archived Tasks** (reconcile — update if slug already indexed):

```
[YYYY-MM-DD] [slug]: <one-line outcome summary>. Ref: specs/archive/[slug]
```

Write the outcome (what now exists), not the intent.

### Step 5: Promote lessons

Copy only **reusable** items from `## Lessons Learned` into `memory.md` → `## Lessons`, one line each, prefixed with the slug: `- [slug] <lesson>`. Skip task-specific trivia.

### Step 6: Update tracking (also refreshes INDEX.md)

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/track.mjs '{"entries":[{"name":"<slug>","stage":"archive","paths":[]}]}'
```

### Step 7: Announce and hand off

<!-- response-style -->

> **Response style (chat only):** if the `ste-summary` skill is available, apply it to this reply. Otherwise use ASD-STE100 rules: user's language, one idea per sentence, active voice, max 20 words per instruction and 25 per description. Use these sections in order, only when they have content: **Result**, **Attention** (`WARNING:` / `CAUTION:`), **Changes / Findings**, **Next steps**. The gate question (if any) is the last line, after the sections. Never apply this style to files you write (A-B-C docs, `OPEN_QUESTIONS.md`, `memory.md`, `AGENTS.md`).

In the user's language, in at most four lines:

- Task archived + memory entry line
- Lessons promoted (count) — or none
- Follow-ups: list them and offer _"Quer que eu crie um draft para algum?"_ — do **not** create drafts without a yes
- Do not commit unless the user asks; you may suggest a message: `feat(<slug>): <summary>`
