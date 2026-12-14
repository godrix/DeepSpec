# Complete task

Archive a task after Review Gate approval.

**Trigger:** replying **ok** / **sim** to the agent's Review Gate question (_"Posso concluir e arquivar?"_), `"Complete task"`, or `/deepspec.complete-task`

**Requires:** `COMPLETION_REPORT.md` status `[IN REVIEW]` and a review package you have seen. A reply with feedback opens a Review Round instead.

- Sets status to `[DONE]` and records your approval
- Moves `active/` → `archive/`
- Adds the outcome (scoped by the changed paths) to `memory.md` and promotes at most 3 verified lessons
- Refreshes `INDEX.md` and offers drafts for follow-ups
