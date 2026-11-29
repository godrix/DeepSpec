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
