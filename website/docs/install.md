# Install

Pick **one** way to install. Each one works on its own — none needs another, and all three create the same `.deepspec/` data.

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

## Standalone skill (any agent, no npm)

Copy the `deep-spec/` folder of this repository into your agent's skills folder:

```bash
git clone --depth 1 https://github.com/godrix/DeepSpec /tmp/deepspec
mkdir -p .claude/skills && cp -R /tmp/deepspec/deep-spec .claude/skills/
```

Use `.cursor/skills/`, `.agents/skills/`, `~/.claude/skills/`, or the folder your agent reads. Then say "Initialize DeepSpec".

The skill is self-contained: `SKILL.md`, the full command instructions in `commands/`, the templates, and the scripts (`scaffold`, `index`, `list`, `track`, `repair`, `validate`). The scripts need Node.js ≥ 20. They run from the skill folder, so the project keeps only `.deepspec/` data (no `.deepspec/hooks/`).

## Re-init

Every format is idempotent — `npx deep-spec init`, the plugin's `scaffold.mjs` and the skill's `scaffold.mjs` never overwrite existing files.
