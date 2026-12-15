---
name: discard-task
description: Discard a draft task without implementation. Moves the task from drafts/ to archive/, indexes memory.md as [discarded], and sets COMPLETION_REPORT status to [DISCARDED].
argument-hint: "Optional discard reason"
user-invocable: true
---

## User Input

```text
$ARGUMENTS
```

Optional: discard reason in the same message.

## Outline

You are abandoning a **draft** without implementation.

### Step 1: Locate the draft

- Use the draft in context. If ambiguous, read `.deepspec/INDEX.md` → Drafts and ask once.
- If the task is in `active/`, **refuse** — code may already exist. Offer instead: finish and complete it, or record a Deviation that shrinks scope.
- If the user did not give a reason, ask for one in a few words only when it is not obvious from context — the reason is what future agents read in `memory.md`.

### Step 2: Move to archive

- Move `.deepspec/specs/drafts/[slug]/` → `.deepspec/specs/archive/[slug]/` (never through `active/`).

### Step 3: Update COMPLETION_REPORT

<!-- docs-language -->

> **Docs language (files only):** write the prose of every DeepSpec file you create or edit here in the **Docs language** from `.deepspec/AGENTS.md` (missing → the user's language; suggest adding the field once). Keep in English what hooks parse: headings, title markers (`# [A] APPROACH — `), field labels (`**Status:**`), status tokens, IDs (`AC-1`, `Q1`), slugs, paths, and code. An existing task keeps the language it is already written in.

- Set `Status: [DISCARDED]`
- Record discard date
- Add **Discard reason** if the user provided one

### Step 4: Index memory.md

Let the hook write the line before Step 5 (it reconciles — the same slug is never duplicated — and scopes the entry with the task's tracked paths):

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/memory.mjs '{"slug":"<slug>","outcome":"<reason or one-line summary>","discarded":true}'
```

### Step 5: Update tracking (also refreshes INDEX.md)

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/track.mjs '{"entries":[{"name":"<slug>","stage":"archive","paths":[]}]}'
```

### Step 6: Announce

<!-- response-style -->

> **Response style (chat only):** if the `ste-summary` skill is available, apply it to this reply. Otherwise use ASD-STE100 rules: user's language, one idea per sentence, active voice, max 20 words per instruction and 25 per description. Use these sections in order, only when they have content: **Result**, **Attention** (`WARNING:` / `CAUTION:`), **Changes / Findings**, **Next steps**. The gate question (if any) is the last line, after the sections. Never apply this style to files you write (A-B-C docs, `OPEN_QUESTIONS.md`, `memory.md`, `AGENTS.md`).

_"Draft discarded and archived. No implementation was started."_

**Do not** write application code or mark acceptance criteria as done.
