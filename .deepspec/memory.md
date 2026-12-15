# DeepSpec Memory

> Archived outcomes and reusable lessons. Never store full task content here — only index entries and concise notes.
> Agents do **not** load this file: they query it with `.deepspec/hooks/recall.mjs` (by paths and keywords) and treat results as hints to verify.
> For the live catalog of every task (drafts, active, in review, archive) see `INDEX.md`.

## Archived Tasks

<!--
  Written by the memory hook (.deepspec/hooks/memory.mjs) — one line per completed or discarded task.
  Re-running for the same slug updates its line, never duplicates it.

  Completed:
  [YYYY-MM-DD] [slug]: one-line outcome summary. Ref: specs/archive/[slug] · Paths: src/a.ts, src/b

  Discarded:
  [YYYY-MM-DD] [slug]: [discarded] reason or summary. Ref: specs/archive/[slug] · Paths: …
-->

[2026-12-14] [ste-chat-responses]: DeepSpec chat replies follow ASD-STE100 (Result/Attention/Changes/Next steps, gate question last) via `ste-summary` or an inline fallback in all 12 commands; artifacts unchanged. Ref: specs/archive/ste-chat-responses · Paths: deep-spec/SKILL.md, spec/commands, test/integration/spec/response-style.test.ts, plugin
[2026-12-14] [on-demand-memory]: memory.md is no longer loaded by commands; agents query it with the recall hook by paths and keywords, and outcome lines carry a Paths suffix. Ref: specs/archive/on-demand-memory · Paths: src/core/memory-view.ts, src/core/memory-write.ts, src/core/memory-recall.ts, src/hooks/memory, src/hooks/recall, src/core/task-index.ts, deep-spec/SKILL.md, spec/commands, spec/templates/memory.template.md
[2026-12-14] [standalone-distributions]: deep-spec/ is a generated, self-contained skill (commands, templates, scripts); CLI, plugin and skill each work alone. Ref: specs/archive/standalone-distributions · Paths: src/distribution, src/plugin, src/skill, src/cli/run-hook.ts, src/core/assets.ts, spec, deep-spec, scripts/build.sh, test/integration/skill, test/integration/distribution, test/e2e/skill, .github/workflows/ci_test.yml, README.md
[2026-12-14] [worktree-parallel-tasks]: Optional worktree mode: worktree.mjs hook opens a git worktree per approved task (or adopts the current one) and joins it at complete via --no-ff merge or PR; hooks run from a linked worktree use the main checkout .deepspec/. Ref: specs/archive/worktree-parallel-tasks · Paths: src/core/worktree.ts, src/hooks/worktree, src/core/tracking.ts, src/core/task-index.ts, src/hooks/list, src/hooks/validate, spec/commands, spec/SKILL.md, website/docs/workflow.md
[2026-12-15] [memory-changelog-release]: npm run release builds the next deep-spec/CHANGELOG.md section and version from unreleased memory.md outcome lines, then commits and tags; .githooks/pre-push blocks pushes to main while tasks are unreleased. Ref: specs/archive/memory-changelog-release · Paths: src/release, scripts/release.ts, .githooks/pre-push, package.json, test/integration/release, AGENTS.md, .deepspec/AGENTS.md
[2026-12-14] [docs-language]: DeepSpec files use a per-project Docs language from .deepspec/AGENTS.md (prose translated, headings, labels, status tokens, IDs, slugs and paths stay English); init sets it, map-codebase keeps it, 8 doc-writing commands carry an inline docs-language rule with a marker test. Ref: specs/archive/docs-language · Paths: spec/templates/AGENTS.template.md, spec/SKILL.md, spec/commands, test/integration/spec/docs-language.test.ts, .deepspec/AGENTS.md
[2026-12-14] [plugin-readme-disclosure]: Generated plugin README discloses everything the plugin runs (local node scripts writing only .deepspec/, read-only SessionStart digest, opt-in git worktree commands, opt-in git push and gh pr create) and states no network access or telemetry, ready for the Anthropic directory scan. Ref: specs/archive/plugin-readme-disclosure · Paths: src/plugin/plugin-build.ts, test/integration/plugin/plugin.test.ts, plugin/README.md
[2026-12-14] [directory-minor-warnings]: Generated argument-hint frontmatter is always double-quoted YAML and the plugin SessionStart hook runs in exec form (command node + args); the directory credential flag traced to the worktree join pr git push and gh pr create path. Ref: specs/archive/directory-minor-warnings · Paths: src/transform/command-template.ts, src/plugin/plugin-build.ts, test/integration/spec/frontmatter.test.ts, test/integration/plugin/plugin.test.ts

## Lessons

<!--
  Reusable gotchas and patterns promoted from COMPLETION_REPORT → Lessons Learned.
  Written by the memory hook, one line each, prefixed with the source slug (at most 3 per task,
  verified, not derivable from the code). Remove a stale one with the hook's `forget`:
  - [slug] lesson
-->

- [ste-chat-responses] Commands must be self-contained: per-agent renders do not load SKILL.md, so cross-cutting rules need a short inline copy plus a marker test.
- [on-demand-memory] track replaces a task paths with the payload, so archiving with paths [] erases them: read tracking.json before the archive track call
- [on-demand-memory] Once .deepspec/ is committed, every generated file inside it must also be excluded from Prettier, or the lint fails
- [standalone-distributions] Templates in spec/templates are copied verbatim into every format, so they must not name a format-specific path such as ./.deepspec/hooks/ or /deepspec.x; the skill AC-2 test catches it
- [standalone-distributions] A script entry check that compares import.meta.url with argv[1] fails under symlinked paths (macOS /var, skills linked into ~/.claude/skills); compare real paths
- [worktree-parallel-tasks] Hooks resolve the workspace from cwd: in a linked worktree with its own committed .deepspec/ copy they use that stale copy unless the main checkout enables worktree mode
- [worktree-parallel-tasks] At complete, join the branch (worktree.mjs close) before editing task docs so a merge failure leaves the task untouched at [IN REVIEW]
- [memory-changelog-release] A pre-push hook cannot add commits to the push that triggered it (refs are fixed before it runs), so a release gate can only block and ask for a second push
- [memory-changelog-release] Poku describe/it with async callbacks inside try/finally must be awaited, or the finally cleanup deletes the temp repo while assertions still run
- [directory-minor-warnings] Generators add frontmatter fields such as argument-hint, so tests must parse the generated plugin/ and deep-spec/ files, not only the spec/ sources
