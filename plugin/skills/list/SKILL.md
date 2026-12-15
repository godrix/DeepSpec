---
name: list
description: List DeepSpec tasks by pipeline stage (drafts, active, review, archive) with COMPLETION_REPORT status and open questions. Refreshes the generated INDEX.md; changes nothing else.
argument-hint: "Optional stage filter: drafts, active, or archive"
user-invocable: true
---

## User Input

```text
$ARGUMENTS
```

Optional: stage filter (`drafts`, `active`, or `archive`). Empty lists all stages.

## Outline

List tasks currently in the DeepSpec pipeline.

### Step 1: Refresh and read the index

From project root:

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/index.mjs
```

Then read `.deepspec/INDEX.md`. It groups tasks into **In review**, **Active**, **Drafts**, and **Archive**, with status, open-question count, date, and one-line summary. In worktree mode, active tasks show their branch as `⎇ <branch>` before the summary.

For a quick stage-filtered view without the summaries:

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/list.mjs '{"stage":"<optional-stage>"}'
```

### Step 2: Report

<!-- response-style -->

> **Response style (chat only):** if the `ste-summary` skill is available, apply it to this reply. Otherwise use ASD-STE100 rules: user's language, one idea per sentence, active voice, max 20 words per instruction and 25 per description. Use these sections in order, only when they have content: **Result**, **Attention** (`WARNING:` / `CAUTION:`), **Changes / Findings**, **Next steps**. The gate question (if any) is the last line, after the sections. Never apply this style to files you write (A-B-C docs, `OPEN_QUESTIONS.md`, `memory.md`, `AGENTS.md`).

Present the tasks grouped by stage (apply the User Input filter). Highlight what needs the user:

- **In review** → waiting for their OK to archive
- **Open Q > 0** → waiting for their answers (`/deep-spec:answer-questions`)

If no tasks exist, say so and suggest `/deep-spec:create-task`.

Do not edit task artifacts — `INDEX.md` is generated and is the only file this command writes.
