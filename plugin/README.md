# DeepSpec — Claude Code plugin

> **Generated** from `spec/` by `npm run build`. Do not edit files in this folder by hand.

Spec-Driven Development for Claude Code: drafts → active → Review Gate → archive, with A-B-C docs per task.

## Install

```text
/plugin marketplace add godrix/DeepSpec
/plugin install deep-spec@deepspec
```

Then, in your project: `/deep-spec:init` (or say "Initialize DeepSpec").

## What it adds

- Skills `/deep-spec:create-task`, `approve-task`, `complete-task`, `revise-task`, … (natural-language triggers work too)
- Hooks and templates bundled in the plugin — your repo only keeps `.deepspec/` data
- A SessionStart hook that tells Claude which tasks are in review, active, or waiting on your answers

## What it runs

Everything runs locally, inside your project. The scripts have no network access and send no telemetry.

- **SessionStart hook** (`scripts/session-start.mjs`): reads `.deepspec/` and prints a short pipeline digest (tasks in review, active, drafts, open questions) into the session context. Writes nothing.
- **Workflow scripts** (`scripts/*.mjs`, run with `node` by the skills): read and write only `.deepspec/` in your project — `INDEX.md`, `tracking.json`, `memory.md`, `manifest.json`, and task folders under `specs/`. `scaffold.mjs` creates that folder and never overwrites existing files.
- **Git (opt-in worktree mode only)**: when you enable `worktrees` in `.deepspec/config.json`, `worktree.mjs` runs local `git` commands — `rev-parse`, `status`, `branch`, `git worktree add`/`remove`, and `merge`. It is off by default.
- **Pull requests (opt-in)**: only with `"join": "pr"` in that config, the agent runs `git push` and `gh pr create` at the Review Gate, after you approve. Nothing is pushed otherwise.

## Data and privacy

DeepSpec reads no personal data and stores nothing outside your repository. Your specs, memory, and index stay in `.deepspec/`, under your control and your version control.
