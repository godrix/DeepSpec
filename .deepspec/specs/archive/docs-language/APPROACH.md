# [A] APPROACH — Docs language setting

> **The Blueprint.** Technical solution design and step-by-step execution plan.
> Once this task enters `active/`, `## Execution Plan` is **immutable**; post-impl changes use `## Review Rounds` at the Review Gate.

## Summary

Add a per-project **Docs language** field to `.deepspec/AGENTS.md`, and make every command that writes DeepSpec files use it for their prose. The structural tokens that hooks parse stay in English.

Today no rule exists: the agent picks a language, and one repo already mixes English and Portuguese tasks. This makes docs hard to read for the team and breaks keyword `recall` across languages. `init` / `map-codebase` fill the field (default: the user's language). Each doc-writing command carries a compact inline rule marked `<!-- docs-language -->`, because per-agent renders do not load `SKILL.md`. A marker test keeps the rule in place.

## Affected Files

| File                                                                                                                                          | Change     | Rationale                                                                                          |
| --------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | -------------------------------------------------------------------------------------------------- |
| `spec/templates/AGENTS.template.md`                                                                                                           | modify     | new `## DeepSpec` section with `- **Docs language:** [DOCS_LANGUAGE]`                              |
| `spec/SKILL.md`                                                                                                                               | modify     | "Docs Language" section: where the setting lives, what is translated, what stays English, fallback |
| `spec/commands/deepspec.{create-task,approve-task,revise-task,complete-task,discard-task,answer-questions,interview,diagram-architecture}.md` | modify     | inline `<!-- docs-language -->` rule in the step that writes files                                 |
| `spec/commands/deepspec.{init,map-codebase}.md`                                                                                               | modify     | fill / preserve the Docs language field                                                            |
| `spec/commands/deepspec.create-task.md`                                                                                                       | modify     | recall `terms` in the Docs language                                                                |
| `test/integration/spec/docs-language.test.ts`                                                                                                 | create     | marker test (AC-1, AC-2, AC-3)                                                                     |
| `.deepspec/AGENTS.md`                                                                                                                         | modify     | set this repo's Docs language to `en` (Q1)                                                         |
| `deep-spec/CHANGELOG.md`, `website/docs/workflow.md`                                                                                          | modify     | document the setting                                                                               |
| `deep-spec/**`, `plugin/**`, `.deepspec/templates/**`                                                                                         | regenerate | `npm run build`                                                                                    |

## Dependencies & Constraints

- Related tasks (from `INDEX.md`): `ste-chat-responses` (the same inline marker pattern for chat style; its rule says chat uses the user's language, and this task does not change that). `on-demand-memory` (recall matches keywords as text, so one language per project helps).
- Lessons recalled and verified:
  - Commands must be self-contained, with an inline rule and a marker test. Verified: `test/integration/spec/response-style.test.ts` and the `<!-- response-style -->` blocks.
  - Templates must not name format-specific paths. The new AGENTS.template field has no paths.
- **What stays English** (hooks and the index parse them): template headings (`## Execution Plan`, `## Summary`, `## Acceptance Criteria Status`, …), title markers (`# [A] APPROACH — `), field labels (`**Status:**`, `**Started:**`, `**Blocking:**`, …), status tokens (`[IN REVIEW]`), IDs (`AC-1`, `Q1`, `Step 1`), slugs, paths, code, and the `memory.md` line structure (`Ref:`, `Paths:`).
- **What is translated**: everything else the agent writes in those files: titles after the marker, summaries, AC text, steps, decisions, lessons, and the memory outcome text.
- Existing tasks keep their language. When editing an existing task, use the language it is already written in.
- API/contract changes: none in hooks. Markdown only, plus one template field.
- Migration: projects without the field fall back to the user's language. Commands suggest adding the field once.

## Execution Plan (atomic steps)

1. **Step 1 — Marker test first**
   - Files: `test/integration/spec/docs-language.test.ts`
   - Tests added: AC-1, AC-2, AC-3
   - Done when: the test lists every command as either _writes files_ (needs the marker in the named step) or _chat only_ (`list`, `repair`, no marker), and it fails on the current tree.

2. **Step 2 — Setting in the template and the orchestrator**
   - Files: `spec/templates/AGENTS.template.md`, `spec/SKILL.md`
   - Done when: the template has the field, and SKILL.md has the "Docs Language" section with the translate / keep-English lists and the fallback.

3. **Step 3 — Inline rule in the doc-writing commands**
   - Files: the 8 commands in Affected Files
   - Done when: each one has a `<!-- docs-language -->` block in its file-writing step. The block says: read **Docs language** from `.deepspec/AGENTS.md`; if it is missing, use the user's language; keep the structural tokens in English; keep an existing task's language. `create-task` also says to pass recall `terms` in the Docs language.

4. **Step 4 — init and map-codebase fill the field**
   - Files: `spec/commands/deepspec.init.md`, `spec/commands/deepspec.map-codebase.md`
   - Done when: `init` sets the field to the user's language and shows it in the review summary, so the user can change it. `map-codebase` keeps an existing value and adds the field when it is missing.

5. **Step 5 — Dogfood setting, docs, build, validation**
   - Files: `.deepspec/AGENTS.md` (Docs language: `en`, Q1), `deep-spec/CHANGELOG.md`, `website/docs/workflow.md`, regenerated outputs
   - Run `npm run build`, `npm run typecheck`, `npm run lint`, `npm test`.

## Risks & Mitigations

| Risk                                                                  | Likelihood | Mitigation                                                                                                                  |
| --------------------------------------------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------- |
| The agent translates a heading or label, and a hook stops parsing it  | med        | Explicit keep-English list in every inline block; `validate` already fails on missing title markers and `## Execution Plan` |
| Mixed languages stay in old tasks                                     | low        | Out of scope: existing tasks keep their language by rule; no migration                                                      |
| The inline block adds length to every command                         | low        | Keep it to 2–3 lines; the full rule lives once in SKILL.md                                                                  |
| Recall misses lessons written before the setting, in another language | med        | Documented; the agent can pass terms in both languages                                                                      |

## Out of Scope

- Translating existing tasks or `memory.md` entries.
- Chat language (already: the user's language, from `ste-chat-responses`).
- Localizing the templates themselves (headings stay English by design).
- A hook that detects the language of a file.

## Deviations

> Mid-flight plan changes discovered during execution (before Review Gate).
> Append-only; requires re-approval via `"Approve task"`.

<!-- Add entries here only when execution discovers the plan must change. -->

## Review Rounds

> Post-implementation adjustments requested at the Review Gate.
> The Execution Plan above remains the approved contract; only delta steps belong here.

<!-- Populated after first user feedback during [IN REVIEW]. Remove this comment when used. -->
