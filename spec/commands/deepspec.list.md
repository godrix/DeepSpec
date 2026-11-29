---
description: List DeepSpec tasks by pipeline stage (drafts, active, review, archive) with COMPLETION_REPORT status and open questions. Refreshes the generated INDEX.md; changes nothing else.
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
node ./.deepspec/hooks/index.mjs
```

Then read `.deepspec/INDEX.md`. It groups tasks into **In review**, **Active**, **Drafts**, and **Archive**, with status, open-question count, date, and one-line summary.

For a quick stage-filtered view without the summaries:

```bash
node ./.deepspec/hooks/list.mjs '{"stage":"<optional-stage>"}'
```

### Step 2: Report

Present the tasks grouped by stage (apply the User Input filter). Highlight what needs the user:

- **In review** → waiting for their OK to archive
- **Open Q > 0** → waiting for their answers (`/deepspec.answer-questions`)

If no tasks exist, say so and suggest `/deepspec.create-task`.

Do not edit task artifacts — `INDEX.md` is generated and is the only file this command writes.
