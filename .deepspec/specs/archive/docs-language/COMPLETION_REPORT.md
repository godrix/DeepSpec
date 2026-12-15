# [C] COMPLETION REPORT — Docs language setting

> **The Evidence.** Updated continuously during Active execution.
> Initialize as `[PENDING]`. Set `[IN REVIEW]` when entering Review Gate. Set `[DONE]` when the user confirms the Review Gate question (or says `"Complete task"`). Set `[DISCARDED]` on `"Discard task"` (draft only).

**Status:** `[DONE]`
**Started:** 2026-12-14
**Completed:** 2026-12-14

## Execution Log

### Step 1 — Marker test first

- **Files touched:** `test/integration/spec/docs-language.test.ts` (new)
- **Tests added:** AC-1, AC-2, AC-3, AC-4
- **Decisions:** Every command is classified as one of three: file-writing (8, marker required in the named step), setting owner (`init`, `map-codebase`), or chat-only (`list`, `repair`). A new command fails the test until someone classifies it. AC-4 uses a pt-BR fixture task with English structure.
- **Outcome:** ✅ done. The test failed before the markdown changes ("answer-questions.md: marker missing in step").

### Step 2 — Setting in the template and the orchestrator

- **Files touched:** `spec/templates/AGENTS.template.md`, `spec/SKILL.md`
- **Decisions:** New `## DeepSpec` section in the AGENTS template (`- **Docs language:** [DOCS_LANGUAGE]`), and a "Docs Language" section in SKILL.md before Worktree Mode. Chat language stays separate: it is always the user's language, per Response Style.
- **Outcome:** ✅ done

### Step 3 — Inline rule in the doc-writing commands

- **Files touched:** `spec/commands/deepspec.{answer-questions,approve-task,complete-task,create-task,diagram-architecture,discard-task,interview,revise-task}.md`
- **Decisions:** One block (3 lines), right after the step heading that writes files. `create-task` also says to pass recall `terms` in the Docs language, plus the English term when older tasks may use it.
- **Outcome:** ✅ done

### Step 4 — init and map-codebase fill the field

- **Files touched:** `spec/commands/deepspec.init.md`, `spec/commands/deepspec.map-codebase.md`
- **Decisions:** `init` sets the user's language and names it in the review summary. `map-codebase` keeps an existing value (a team decision, not a discovery result) and adds the field only when it is missing.
- **Outcome:** ✅ done

### Step 5 — Dogfood setting, docs, build, validation

- **Files touched:** `.deepspec/AGENTS.md` (`Docs language: en`, Q1), `deep-spec/CHANGELOG.md`, `website/docs/workflow.md`, regenerated `deep-spec/`, `plugin/`, `.deepspec/templates/`
- **Snippets / commands:**
  ```
  npm test → PASS 21, FAIL 0
  npm run typecheck → ok
  ```
- **Outcome:** ✅ done

## Review Gate

### Review submission — 2026-12-14

- **Submitted by:** agent (auto on checklist complete)
- **AC summary:** AC-1 ✅, AC-2 ✅, AC-3 ✅, AC-4 ✅
- **User decision:** approved (2026-12-14, "depois pode arquivar, incrementar a versão, commitar e dar push pra main")

## Test Evidence

- `test/integration/spec/docs-language.test.ts`: 6 cases
- Full suite: 21 files passing, 0 failing
- Existing `response-style.test.ts` still passes, so the new block does not break the reply steps.

## Deviations from APPROACH

None.

## Acceptance Criteria Status

- [x] AC-1 — verified by `docs-language.test.ts` → "puts the rule in each file-writing step"
- [x] AC-2 — verified by `docs-language.test.ts` → "defines and fills the setting"
- [x] AC-3 — verified by `docs-language.test.ts` → "classifies every command", "keeps chat-only commands free of the rule"
- [x] AC-4 — verified by `docs-language.test.ts` → "A task written in pt-BR stays parseable"

## Performance / Non-Functional Checks

- Lint: ✅ for this task's files. `npm run lint` flags 2 files in `.deepspec/specs/archive/worktree-parallel-tasks/`, which come from another task; I did not touch them.
- Typecheck: ✅
- Size: the inline block is 3 lines per command (NFR met).

## Lessons Learned

None worth promoting. The only notable fact is that a new command must be classified in both `response-style.test.ts` and `docs-language.test.ts`, and the failing tests already say so.

## Follow-ups

- [ ] `memory.mjs` `forget`: ignore markdown formatting (backticks) when matching, and warn when nothing was removed (found while forgetting a lesson on 2026-12-14)
- [ ] Optional: let `validate` warn when a task's prose language differs from the Docs language (needs a language heuristic; out of scope here)
