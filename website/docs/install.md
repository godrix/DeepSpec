# Install

## Claude Code plugin

```text
/plugin marketplace add godrix/DeepSpec
/plugin install deep-spec@deepspec
```

Then run `/deep-spec:init` (or say "Initialize DeepSpec") in your project. Commands are namespaced — `/deep-spec:create-task`, `/deep-spec:approve-task`, … — and natural-language triggers work as usual.

The plugin ships the hooks and templates itself, so your repo only keeps the `.deepspec/` data. A SessionStart hook tells Claude which tasks are in review, active, or waiting on your answers. Updates arrive with `/plugin marketplace update deepspec`.

## CLI (all other agents)

```bash
npx deep-spec init cursor-agent
```

Replace `cursor-agent` with your agent key. Run `npx deep-spec --help` for the full list.

## What init creates

```
.deepspec/
├── INDEX.md
├── AGENTS.md
├── memory.md
├── templates/
├── hooks/
└── specs/
    ├── drafts/
    ├── active/
    └── archive/
```

Agent commands are installed in the native directory (e.g. `.cursor/skills/deepspec.create-task/SKILL.md`).

## Manual install

Copy `deep-spec/` to `.cursor/skills/deep-spec/` for the orchestrator skill only. For full command support, use the CLI.

## Re-init

`npx deep-spec init` is idempotent — existing files are never overwritten.
