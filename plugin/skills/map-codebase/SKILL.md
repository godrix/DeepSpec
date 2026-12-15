---
name: map-codebase
description: Deep-scan an existing repository and rewrite `.deepspec/AGENTS.md` with tech stack, standards, testing, personas, and a Repository Map. Planning only — no application code.
argument-hint: "Optional paths to prioritize in the repository map"
user-invocable: true
---

## User Input

```text
$ARGUMENTS
```

Optional: paths or areas to prioritize (e.g. `src/api`, `mobile`). Empty scans the whole workspace.

## Outline

You are **mapping a brownfield codebase** into `.deepspec/AGENTS.md` so future tasks load accurate context.

This is **planning / documentation only** — do **not** modify application source code.

### Step 1: Preconditions

- Require `.deepspec/manifest.json`. If missing, tell the user to run `/deep-spec:init` first.
- Read current `.deepspec/AGENTS.md` as baseline (preserve user edits where still accurate).

### Step 2: Structured discovery scan

Inspect (read-only):

| Area                           | What to extract                                                            |
| ------------------------------ | -------------------------------------------------------------------------- |
| Package manifests              | `package.json`, `pyproject.toml`, `go.mod`, `Cargo.toml`, etc.             |
| Source layout                  | Top-level dirs (`src/`, `lib/`, `app/`, `packages/`) — 1-line purpose each |
| Lint/format                    | ESLint, Prettier, Ruff, editorconfig                                       |
| Tests                          | Runner, config, test folder conventions                                    |
| CI/CD                          | `.github/workflows/`, GitLab CI, etc.                                      |
| Root `AGENTS.md` / `README.md` | Existing conventions                                                       |
| Recent commits                 | `git log -5 --oneline` for active areas                                    |

If User Input names paths, weight those in the Repository Map.

### Step 3: Rewrite `.deepspec/AGENTS.md`

Use `${CLAUDE_PLUGIN_ROOT}/templates/AGENTS.template.md` structure and fill:

- **Tech Stack**, **Coding Standards**, **Testing Setup**, **Agent Personas**
- **Repository Map** (new section after Tech Stack):

```markdown
## Repository Map

| Path        | Role                          |
| ----------- | ----------------------------- |
| `src/core/` | CLI scaffold, hooks, manifest |
| …           | …                             |
```

Replace `[PLACEHOLDER]` tokens. Use `TBD` only when discovery fails — list what you could not detect.

Keep the existing **Docs language** value (section `## DeepSpec`): it is a team decision, not something to discover. When the field is missing, add it with the user's language and mention it in the summary.

### Step 4: Summarize for the user

<!-- response-style -->

> **Response style (chat only):** if the `ste-summary` skill is available, apply it to this reply. Otherwise use ASD-STE100 rules: user's language, one idea per sentence, active voice, max 20 words per instruction and 25 per description. Use these sections in order, only when they have content: **Result**, **Attention** (`WARNING:` / `CAUTION:`), **Changes / Findings**, **Next steps**. The gate question (if any) is the last line, after the sections. Never apply this style to files you write (A-B-C docs, `OPEN_QUESTIONS.md`, `memory.md`, `AGENTS.md`).

Present a short diff-style summary (what changed vs previous AGENTS.md). Do **not** create a task.

**Next steps:** `/deep-spec:create-task` to plan work, or `/deep-spec:init` if agent commands need reinstall.
