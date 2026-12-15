---
name: repair
description: Repair DeepSpec tracking after file renames or moves. Realigns tracking.json with current task paths from APPROACH.md artifacts. Maintenance only — never edits A-B-C prose. Can migrate legacy `.spec.md/` to `.deepspec/` when requested.
argument-hint: "Optional task slug to repair tracking for"
user-invocable: true
---

## User Input

```text
$ARGUMENTS
```

Optional: task slug to repair. Empty repairs all tracked tasks.

## Outline

You are reconciling `.deepspec/tracking.json` so task slugs stay linked to current file paths after refactors.

This is **plumbing**, not a workflow phase. It does **not** edit A-B-C artifacts — only `tracking.json`.

### Step 0 (optional): Migrate legacy `.spec.md/`

If `.spec.md/` exists and `.deepspec/` does not:

1. `mv .spec.md .deepspec`
2. Update `manifest.json` and `tracking.json` so `"name": "deep-spec"`
3. Run `node ${CLAUDE_PLUGIN_ROOT}/scripts/scaffold.mjs` to add any missing files (idempotent)

### Step 1: Collect observed entries

For each task slug in scope (one slug from input, or all tasks in `drafts/`, `active/`, `archive/`):

1. Read `APPROACH.md` from the task folder
2. Extract paths from `## Affected Files` table
3. Determine stage from folder location (`drafts` | `active` | `archive`)
4. Build `{ name: slug, stage, paths: [...] }`

If tracking and artifacts disagree on stage, trust the filesystem folder.

### Step 2: Run repair hook

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/repair.mjs '{"entries":[{"name":"<slug>","stage":"active","paths":["src/..."]}]}'
```

Pass all observed entries in one payload. The hook also regenerates `.deepspec/INDEX.md` from the folders.

### Step 3: Resolve unresolved items

The hook returns `unresolved` entries:

- **`renamed-candidate`:** paths match a different slug — confirm with user before reassigning.
- **`orphan`:** slug in tracking but no task folder — ask user before removing.

### Step 4: Summarize

<!-- response-style -->

> **Response style (chat only):** if the `ste-summary` skill is available, apply it to this reply. Otherwise use ASD-STE100 rules: user's language, one idea per sentence, active voice, max 20 words per instruction and 25 per description. Use these sections in order, only when they have content: **Result**, **Attention** (`WARNING:` / `CAUTION:`), **Changes / Findings**, **Next steps**. The gate question (if any) is the last line, after the sections. Never apply this style to files you write (A-B-C docs, `OPEN_QUESTIONS.md`, `memory.md`, `AGENTS.md`).

Report what was reconciled, anything still unresolved, and suggest:

```
chore: repair DeepSpec tracking map
```

Other commands may invoke repair automatically when they detect path inconsistencies.
