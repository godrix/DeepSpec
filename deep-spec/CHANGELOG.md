# Changelog

All notable changes to the **deep-spec** skill are documented in this file.
The active version lives in the `SKILL.md` frontmatter (`version` field).

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
This project follows [Semantic Versioning](https://semver.org/): **major** = breaking workflow/commands; **minor** = compatible features; **patch** = docs/clarifications only.

## [Unreleased]

## [5.3.2] — 2026-12-15

### Tasks

- **directory-minor-warnings** — Generated argument-hint frontmatter is always double-quoted YAML and the plugin SessionStart hook runs in exec form (command node + args); the directory credential flag traced to the worktree join pr git push and gh pr create path.

## [5.3.1] — 2026-12-15

### Tasks

- **plugin-readme-disclosure** — Generated plugin README discloses everything the plugin runs (local node scripts writing only .deepspec/, read-only SessionStart digest, opt-in git worktree commands, opt-in git push and gh pr create) and states no network access or telemetry, ready for the Anthropic directory scan.

## [5.3.0] — 2026-12-15

### Added

- **Claude Code plugin** in `plugin/`, generated from `spec/` by `npm run build`, plus a marketplace at `.claude-plugin/marketplace.json`. Install with `/plugin marketplace add godrix/DeepSpec` and `/plugin install deep-spec@deepspec`. Skills are namespaced (`/deep-spec:create-task`, …).
- The plugin bundles hooks and templates and calls them through `${CLAUDE_PLUGIN_ROOT}`. Projects keep only `.deepspec/` data, created by the new `scaffold.mjs`.
- A **SessionStart hook** injects a pipeline digest: tasks in review, active, drafts, and open questions.
- CI fails when the committed `plugin/` is out of date with its sources.
- **`memory.mjs` hook:** writes the outcome line and lessons to `memory.md` in the exact format `INDEX.md` parses. Re-running for the same slug replaces its line and lessons. `complete-task` and `discard-task` use it instead of hand-editing.
- **On-demand memory:** agents no longer load `memory.md`. The new `recall.mjs` hook returns the top matches by paths and keywords, as hints to verify against the code (the code wins; ask when unsure). Outcome lines gain an optional `· Paths:` suffix (filled from `tracking.json`), `memory.mjs` accepts `paths` and `forget`, and `complete-task` promotes at most 3 verified lessons. Old `memory.md` files keep working.
- **`validate` warning:** an archived task with no outcome line in `memory.md`. `complete-task` now runs `validate` with `[DONE]` after archiving.
- **Docs language:** a per-project `**Docs language:**` field in `.deepspec/AGENTS.md` (`## DeepSpec`). Every command that writes DeepSpec files uses it for prose, while headings, labels, status tokens, IDs, slugs, and paths stay English so hooks keep parsing them. `init` sets it to the user's language; `map-codebase` keeps it; without it, agents use the user's language. Existing tasks keep their language.
- **Chat response style (STE):** every DeepSpec reply in the chat (approval question, review package, archive notice, list, reports) follows ASD-STE100 rules — sections _Result / Attention / Changes / Next steps_, gate question as the last line. Uses the `ste-summary` skill when installed, else an embedded fallback. A-B-C docs, `memory.md` and `AGENTS.md` keep their templates. See `## Response Style (chat)` in `SKILL.md`.
- **Standalone skill:** `deep-spec/` is now generated from `spec/` and self-contained — `SKILL.md`, every command in `commands/`, all templates, and the scripts (`scaffold` plus every hook) in `scripts/`. Copy the folder into any agent's skills directory; no CLI or plugin needed.

### Changed

- CLI, plugin and skill are independent: none tells the user to install another format. The orchestrator source moved to `spec/SKILL.md`.
- `scaffold.mjs` is shared by the plugin and the skill, and records `"agent": "skill"` or `"claude-plugin"` in `manifest.json`.
- The `ARCHITECTURE.md` template names the `diagram-architecture` command without a format-specific prefix.

### Fixed

- Hook scripts did nothing when run through a symlinked path (for example a skill folder linked into `~/.claude/skills`, or macOS `/var` → `/private/var`). `runHook` now compares real paths.

### Tasks

- **ste-chat-responses** — DeepSpec chat replies follow ASD-STE100 (Result/Attention/Changes/Next steps, gate question last) via `ste-summary` or an inline fallback in all 12 commands; artifacts unchanged.
- **on-demand-memory** — memory.md is no longer loaded by commands; agents query it with the recall hook by paths and keywords, and outcome lines carry a Paths suffix.
- **standalone-distributions** — deep-spec/ is a generated, self-contained skill (commands, templates, scripts); CLI, plugin and skill each work alone.
- **worktree-parallel-tasks** — Optional worktree mode: worktree.mjs hook opens a git worktree per approved task (or adopts the current one) and joins it at complete via --no-ff merge or PR; hooks run from a linked worktree use the main checkout .deepspec/.
- **memory-changelog-release** — npm run release builds the next deep-spec/CHANGELOG.md section and version from unreleased memory.md outcome lines, then commits and tags; .githooks/pre-push blocks pushes to main while tasks are unreleased.
- **docs-language** — DeepSpec files use a per-project Docs language from .deepspec/AGENTS.md (prose translated, headings, labels, status tokens, IDs, slugs and paths stay English); init sets it, map-codebase keeps it, 8 doc-writing commands carry an inline docs-language rule with a marker test.

## [5.2.0] — 2026-11-29

### Added

- **`INDEX.md`:** generated catalog of every task (In review / Active / Drafts / Archive) with status, open-question count, date, and one-line summary. Created at init and regenerated by `track` and `repair`, so it never drifts. New hook `index.mjs` for manual refresh.
- **Gate Protocol:** the agent ends planning and the Review Gate with **one yes/no question**; a plain `ok` / `sim` / `lgtm` triggers approve or complete. Feedback in the reply (even `"ok, mas…"`) opens a revision instead.
- **`validate` warnings:** reports open questions and unchecked acceptance criteria so they are shown before the user confirms completion.

### Changed

- `complete-task` no longer requires the literal phrase `Complete task`; it runs on the user's confirmation and, when called on a finished `[IN PROGRESS]` task, enters the Review Gate instead of refusing.
- Review Gate entry moved from `revise-task` into `approve-task` Step 6; `revise-task` now covers rounds only and always re-asks the gate question.
- Context Loading reads `INDEX.md` before `AGENTS.md`; Context Isolation uses the index to decide which archived task to open.
- `create-task` checks INDEX.md for duplicates/related tasks and always registers the draft in tracking.
- Completion promotes lessons as `- [slug] lesson` and offers drafts for follow-ups.
- `BUSINESS_CONTEXT` template points to `OPEN_QUESTIONS.md` instead of keeping a second question list.

### Fixed

- CLI `approve` erased the task's tracked paths (sent `paths: []`); it now keeps the paths registered at draft time.
- `examples.md` memory lines now match the `[YYYY-MM-DD] [slug]:` format the memory parser expects.

## [3.0.0] — 2026-06-19

### Added

- **CLI:** `npx deep-spec init <agent>` scaffolds `.deepspec/` idempotently (templates, hooks, pipeline dirs, agent commands).
- **Command split:** 8 operational prompts in `spec/commands/deepspec.*.md` (init, create-task, approve-task, discard-task, complete-task, revise-task, list, repair).
- **Bootstrap templates:** `AGENTS.template.md`, `memory.template.md` plus existing A-B-C templates in `spec/templates/`.
- **Hooks:** deterministic `list`, `track`, `repair`, `validate` compiled to `.deepspec/hooks/*.mjs`.
- **Multi-agent providers:** registry + transform layer (skill, copilot-prompt, markdown, forge, gemini-toml, goose-yaml).
- **Tests:** Poku e2e init + integration (frontmatter, tracking).
- **CI:** GitHub Actions lint + test workflows.
- **Docs:** root `AGENTS.md`, `architecture` skill, Docusaurus site in `website/`.
- **Dogfooding:** `.deepspec/` in the DeepSpec repo with archived migration task.

### Changed

- `deep-spec/SKILL.md` is now a **thin orchestrator** (~80 lines) routing to `spec/commands/`; operational detail moved to commands.
- Recommended install path is CLI init; manual copy of `deep-spec/` remains supported for retrocompat.

### Preserved (unchanged semantics)

- A-B-C flow, 3-stage pipeline, Review Gate, approve=execute same turn, task sizing, immutability of Execution Plan.

## [2.0.1] — 2026-06-01

### Fixed

- `"Approve task"` now explicitly requires **same-turn** handoff to Active Execution (§4); agents must not stop at “active / ready for implementation”.

## [2.0.0] — 2026-05-31

### Added

- Mandatory **Review Gate** after execution (`[IN REVIEW]`); `Complete task` only after user approval.
- `## Review Rounds` section in `APPROACH.md` for post-implementation iteration.
- `## Review Gate` section in `COMPLETION_REPORT.md`; `[IN REVIEW]` status.
- Optional `Revise task` / `Refinar tarefa` commands as feedback aliases at the gate.
- Guards on `Complete task` (reject if `[IN PROGRESS]` or a review round is in progress).

### Changed

- Pipeline: `active/` → execute → Review Gate → `Complete task` → `archive/`.
- Immutability scoped to `## Execution Plan`; mid-flight pivots go in `## Deviations`.

## [1.0.0] — 2026-05-28

### Added

- `drafts` → `active` → `archive` pipeline with A-B-C flow.
- Commands: Initialize, Create task, Approve task, Discard task, Complete task.
- APPROACH, BUSINESS_CONTEXT, and COMPLETION_REPORT templates.
