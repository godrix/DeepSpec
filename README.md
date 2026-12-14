![DeepSpec Logo](.github/assets/DeepSpec.png)

# DeepSpec

**SDD Framework: The Spec is the Solution.**

DeepSpec is a zero-ceremony, AI-native Spec-Driven Development (SDD) framework. It guides AI agents from intention to implementation using a strict 3-stage pipeline and the A-B-C documentation flow.

## Quick start

Pick **one** way to install. Each one works on its own — none needs another.

**Claude Code plugin:**

```text
/plugin marketplace add godrix/DeepSpec
/plugin install deep-spec@deepspec
```

Then `/deep-spec:init` in your project. Commands are namespaced (`/deep-spec:create-task`, …).

**CLI** — installs native commands for your agent:

```bash
npx deep-spec init cursor-agent
```

**Standalone skill** — copy one folder, no npm install (needs Node.js ≥ 20 to run its scripts):

```bash
git clone --depth 1 https://github.com/godrix/DeepSpec /tmp/deepspec
mkdir -p .claude/skills && cp -R /tmp/deepspec/deep-spec .claude/skills/
```

Use your agent's skills folder (`.claude/skills/`, `.cursor/skills/`, `.agents/skills/`, …). The skill brings its commands, templates and scripts.

Then in your agent:

1. `"Initialize DeepSpec"` — generate `AGENTS.md` from your repo
2. `"Create task [name]"` — draft A-B-C specs (no app code)
3. Reply **ok** to the approval question (or `"Approve task"`) — implement with TDD in the same turn
4. Review at **Review Gate**, then reply **ok** to _"Posso arquivar?"_ (or `"Complete task"`) to archive

## Pipeline

```
drafts/ → (Approve) → active/ → Review Gate → (Complete) → archive/
```

## A-B-C flow

| Doc                    | Role                                |
| ---------------------- | ----------------------------------- |
| `APPROACH.md`          | How — immutable execution plan      |
| `BUSINESS_CONTEXT.md`  | Why — acceptance criteria for TDD   |
| `COMPLETION_REPORT.md` | Evidence — status and execution log |

## Installation options

| Format           | Install                                           | Commands                           | Hooks & templates live in               |
| ---------------- | ------------------------------------------------- | ---------------------------------- | --------------------------------------- |
| Claude plugin    | `/plugin install deep-spec@deepspec`              | `/deep-spec:create-task`, …        | the plugin (`${CLAUDE_PLUGIN_ROOT}`)    |
| CLI              | `npx deep-spec init <agent>`                      | `/deepspec.create-task`, …         | `.deepspec/hooks/` in your repo         |
| Standalone skill | copy `deep-spec/` into your agent's skills folder | natural language (`"Create task"`) | the skill folder (`deep-spec/scripts/`) |

All three create the same `.deepspec/` data, so you can switch later. Do not install two at once in one project: the commands would be duplicated.

CLI agents: `cursor-agent`, `claude`, `copilot`, `opencode`, `cline`, and more — run `npx deep-spec --help`.

## Commands

| Command                          | Trigger                            |
| -------------------------------- | ---------------------------------- |
| `/deepspec.init`                 | Initialize DeepSpec                |
| `/deepspec.create-task`          | Create draft task                  |
| `/deepspec.approve-task`         | Approve + execute                  |
| `/deepspec.discard-task`         | Discard draft                      |
| `/deepspec.complete-task`        | Archive after Review Gate          |
| `/deepspec.revise-task`          | Review Rounds                      |
| `/deepspec.list`                 | List tasks by stage                |
| `/deepspec.repair`               | Repair tracking map                |
| `/deepspec.map-codebase`         | Refresh `AGENTS.md` from repo scan |
| `/deepspec.diagram-architecture` | Mermaid `ARCHITECTURE.md` per task |
| `/deepspec.interview`            | One-question approach refinement   |
| `/deepspec.answer-questions`     | Incorporate open-question answers  |

Optional per-task artifact: `ARCHITECTURE.md` (diagrams on demand). The VS Code extension shows **Execution Plan** progress from `APPROACH.md` reconciled with `COMPLETION_REPORT.md`.

## Repository layout (this repo)

```text
spec/commands/     # operational prompts
spec/templates/    # A-B-C templates
spec/SKILL.md      # orchestrator skill source
src/               # CLI + hooks (TypeScript)
plugin/            # generated Claude Code plugin
deep-spec/         # generated standalone skill
.deepspec/         # dogfooded instance
```

## License

MIT — see [LICENSE](https://github.com/godrix/DeepSpec/blob/main/LICENSE).

Docs: [godrix.github.io/DeepSpec](https://godrix.github.io/DeepSpec/)
