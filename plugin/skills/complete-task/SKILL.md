---
name: complete-task
description: Close the Review Gate and archive a task. Runs when the user confirms the agent's Review Gate question ("ok", "sim", "pode arquivar", "lgtm") or says "Complete task". Moves active/ to archive/, sets [DONE], records lessons in memory.md, and refreshes INDEX.md — all in the same turn.
argument-hint: "Complete after Review Gate approval"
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

### Step 1b: Join the work (worktree mode)

Join the task's branch **before** archiving. It is a no-op for tasks without a worktree:

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/worktree.mjs '{"action":"close","slug":"<slug>"}'
```

- `"skipped": true` → no worktree; go on.
- `"join": "merge"`, `"merged": true` → the branch is merged into `base` (`--no-ff`). The hook removed the worktree and the branch unless DeepSpec adopted them (`reused`).
- `"join": "pr"` → run the commands in `next` (push + `gh pr create`). Report the PR URL. The worktree stays until the PR merges.
- `"ok": false` → **stop**. Do not archive. The task stays `[IN REVIEW]`. Show `error`, plus `conflicts` or `files` when present. Offer to fix it (commit the worktree, rebase the branch on `base`, or switch the main checkout to `base`) and then ask the gate question again.

### Step 2: Finalize COMPLETION_REPORT

<!-- docs-language -->

> **Docs language (files only):** write the prose of every DeepSpec file you create or edit here in the **Docs language** from `.deepspec/AGENTS.md` (missing → the user's language; suggest adding the field once). Keep in English what hooks parse: headings, title markers (`# [A] APPROACH — `), field labels (`**Status:**`), status tokens, IDs (`AC-1`, `Q1`), slugs, paths, and code. An existing task keeps the language it is already written in.

- ``**Status:** `[DONE]` ``
- `**Completed:** YYYY-MM-DD`
- Review Gate → `User decision: approved (YYYY-MM-DD)` quoting the user's reply in a few words
- Fill `## Lessons Learned` and `## Follow-ups` (write `None.` when empty — do not leave template placeholders)

### Step 3: Move to archive

Move `active/[slug]/` → `archive/[slug]/` (`git mv` when the repo uses git).

### Step 4: Record outcome and lessons in memory.md

Bad memory is worse than no memory, so promote lessons sparingly. A lesson goes in only when **all** hold:

1. It was **verified** in this task (a test, a reproduction, a doc you read), not guessed.
2. It **cannot be learned** by reading the code or `AGENTS.md`.
3. It would **change a future decision** in this area.

At most **3** per task. When in doubt, promote nothing — `None` is a good answer. Then let the hook write `memory.md` (never edit it by hand; `INDEX.md` and `recall` parse it):

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/memory.mjs '{"slug":"<slug>","outcome":"<one-line outcome>","paths":["<files or folders changed>"],"lessons":["<lesson>"]}'
```

- `outcome` = what now exists, not the intent. One line, no `Ref:` (the hook adds it).
- `paths` = the files/folders the task changed. They scope the entry so `recall` finds it later. When omitted, the hook uses the task's paths in `tracking.json` — so run it **before** Step 5.
- `lessons` = plain sentences without the `- [slug]` prefix. Omit the field when there are none.
- Re-running is safe: the slug's line and lessons are replaced, never duplicated.
- The payload is single-quoted for the shell: avoid `'` in the text (or write it as `'\''`).

### Step 5: Update tracking (also refreshes INDEX.md)

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/track.mjs '{"entries":[{"name":"<slug>","stage":"archive","paths":[]}]}'
```

### Step 6: Verify

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/validate.mjs '{"slug":"<slug>","expectStatus":"[DONE]"}'
```

Fix any `errors` or memory warning before announcing.

### Step 7: Announce and hand off

<!-- response-style -->

> **Response style (chat only):** if the `ste-summary` skill is available, apply it to this reply. Otherwise use ASD-STE100 rules: user's language, one idea per sentence, active voice, max 20 words per instruction and 25 per description. Use these sections in order, only when they have content: **Result**, **Attention** (`WARNING:` / `CAUTION:`), **Changes / Findings**, **Next steps**. The gate question (if any) is the last line, after the sections. Never apply this style to files you write (A-B-C docs, `OPEN_QUESTIONS.md`, `memory.md`, `AGENTS.md`).

In the user's language, in at most four lines:

- Task archived + memory entry line
- Lessons promoted (count) — or none
- Follow-ups: list them and offer _"Quer que eu crie um draft para algum?"_ — do **not** create drafts without a yes
- Do not commit unless the user asks; you may suggest a message: `feat(<slug>): <summary>`
