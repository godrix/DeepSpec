---
name: init
description: Bootstrap DeepSpec in the current project. Creates `.deepspec/` scaffolding, copies templates and hooks, installs agent commands, and generates AGENTS.md from a context discovery scan of the repository.
argument-hint: "Leave empty to bootstrap DeepSpec in the current project"
user-invocable: true
---

## User Input

```text
$ARGUMENTS
```

This command is typically triggered by `"Initialize DeepSpec"` or when `.deepspec/` is missing.

## Outline

You are initializing **DeepSpec** (Spec-Driven Development) in the current project.

### Step 1: Check if already initialized

- If `.deepspec/manifest.json` exists, tell the user DeepSpec is already initialized. Suggest `/plugin marketplace update deepspec` only if they need the plugin's commands refreshed. Do **not** overwrite existing files.

### Step 2: Scaffold (Claude Code plugin)

Run the plugin scaffold — idempotent, never overwrites existing files:

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/scaffold.mjs
```

Do **not** install DeepSpec a second way here (CLI or a copied skill folder): the plugin already provides the commands, and a second install duplicates them. The layout below is for reference.

#### Reference layout

The scaffold creates:

```
.deepspec/
├── INDEX.md        # generated entry point: every task by stage (hooks/index.mjs)
├── AGENTS.md
├── memory.md
├── manifest.json
├── tracking.json
├── templates/
├── hooks/
└── specs/
    ├── drafts/
    ├── active/
    └── archive/
```

If `.deepspec/` is missing, create the structure above manually. Copy templates from `${CLAUDE_PLUGIN_ROOT}/templates/` (or `${CLAUDE_PLUGIN_ROOT}/templates/` if present):

- `${CLAUDE_PLUGIN_ROOT}/templates/AGENTS.template.md` → `.deepspec/AGENTS.md` (placeholder until Step 3)
- `${CLAUDE_PLUGIN_ROOT}/templates/memory.template.md` → `.deepspec/memory.md`

Ensure `specs/drafts/`, `specs/active/`, and `specs/archive/` directories exist, then generate the index:

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/index.mjs
```

### Step 3: Context Discovery → AGENTS.md

Run the same structured discovery as `/deep-spec:map-codebase` (read-only):

| Area              | What to extract                                         |
| ----------------- | ------------------------------------------------------- |
| Package manifests | Languages, frameworks, package manager                  |
| Source layout     | `src/`, `lib/`, `packages/` — purpose per top-level dir |
| Lint/format       | ESLint, Prettier, Ruff, etc.                            |
| Tests             | Runner, conventions, coverage                           |
| CI/CD             | `.github/workflows/` or equivalent                      |
| Root docs         | `README.md`, root `AGENTS.md` if present                |

**Rewrite** `.deepspec/AGENTS.md` with:

- **Tech Stack**, **Coding Standards**, **Testing Setup**, **Agent Personas**
- **Repository Map** (table: Path | Role for key modules)

Replace all `[PLACEHOLDER]` tokens. Use `TBD` only when discovery fails.

Set **Docs language** (section `## DeepSpec`) to the user's language — the language of their messages, as a tag such as `en` or `pt-BR`. Name it in the Step 4 summary so the user can change it before the first task.

### Step 4: Present for review

<!-- response-style -->

> **Response style (chat only):** if the `ste-summary` skill is available, apply it to this reply. Otherwise use ASD-STE100 rules: user's language, one idea per sentence, active voice, max 20 words per instruction and 25 per description. Use these sections in order, only when they have content: **Result**, **Attention** (`WARNING:` / `CAUTION:`), **Changes / Findings**, **Next steps**. The gate question (if any) is the last line, after the sections. Never apply this style to files you write (A-B-C docs, `OPEN_QUESTIONS.md`, `memory.md`, `AGENTS.md`).

Show the generated `AGENTS.md` summary to the user. Ask them to review before creating any task.

Mention **worktree mode** in one line: each approved task can run in its own `git worktree` and join the base branch at the Review Gate. It is off by default. Enable it only when the user says yes, by writing `.deepspec/config.json`:

```json
{
  "worktrees": {
    "enabled": true,
    "dir": "../{repo}-worktrees/{slug}",
    "join": "merge"
  }
}
```

`join` is `"merge"` (local `--no-ff` merge, default) or `"pr"` (push + pull request). `base` is optional (default: the branch checked out in the main checkout).

**Next step:** Run `/deep-spec:create-task` (or say `"Create task [name]"`) when ready to plan work.
