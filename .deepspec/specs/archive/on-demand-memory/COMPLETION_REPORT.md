# [C] COMPLETION REPORT — On-demand memory

> **The Evidence.** Updated continuously during Active execution.
> Initialize as `[PENDING]`. Set `[IN REVIEW]` when entering Review Gate. Set `[DONE]` when the user confirms the Review Gate question (or says `"Complete task"`). Set `[DISCARDED]` on `"Discard task"` (draft only).

**Status:** `[DONE]`
**Started:** 2026-12-14
**Completed:** 2026-12-14

## Execution Log

### Tests first

- **Files touched:** `test/integration/memory/recall.test.ts` (new), `test/integration/spec/memory-on-demand.test.ts` (new)
- **Tests added:** AC-1 … AC-6
- **Outcome:** ✅ done. The tests failed before the code existed.

### Step 1 — Parse paths and group lessons

- **Files touched:** `src/core/memory-view.ts`
- **Decisions:** `MemoryEntry` gets `paths` (empty for old lines). New `parseMemory` returns each entry with its lessons (`MemoryItem`). `parseLessonLine` reads only column-0 lines, so template comments are never taken as lessons.
- **Outcome:** ✅ done

### Step 2 — Scope and prune on write

- **Files touched:** `src/core/memory-write.ts`, `src/hooks/memory/memory.ts`
- **Decisions:** Paths resolve in this order: payload → `tracking.json` → the paths already on the line. A re-run without paths does not erase them. `outcome` is optional when the slug exists (lesson-only update keeps the original date). `forget` matches without case and accepts a prefix. The payload needs at least one of `outcome`, `lessons`, `forget`.
- **Outcome:** ✅ done

### Step 3 — Recall hook

- **Files touched:** `src/core/memory-recall.ts` (new), `src/hooks/recall/{index,recall}.ts` (new)
- **Decisions:** Path overlap = same path, or one contains the other as a folder (`src/auth` ⊃ `src/auth/login.ts`, but not `src/authz`). Ranking: path hits → term hits → newest → slug. Default limit 5, max 20. Every answer has a `note`: "hints, not facts… verify" when there are entries, or "nothing… ask the user" when there are none.
- **Outcome:** ✅ done

### Step 4 — On-demand rules in the workflow

- **Files touched:** `deep-spec/SKILL.md`, `spec/commands/deepspec.{create-task,interview,answer-questions,complete-task,discard-task}.md`, `spec/templates/memory.template.md`, `spec/templates/COMPLETION_REPORT.template.md` (+ mirror), `src/core/task-index.ts`
- **Decisions:** New "Memory (on demand)" section in SKILL.md (when to recall, trust rules, write rules). `create-task` runs recall only when INDEX.md lists archived tasks. `interview` and `answer-questions` run it only when the topic is past work. INDEX.md no longer links `memory.md`; it says to query it.
- **Outcome:** ✅ done

### Step 5 — Docs, build, final validation

- **Files touched:** `deep-spec/CHANGELOG.md`, `deep-spec/examples.md`, `website/docs/{workflow,intro}.md`, `website/docs/commands/complete-task.md`, `.prettierignore`, regenerated `plugin/` and `.deepspec/hooks/`
- **Snippets / commands:**
  ```
  npm test → PASS 11, FAIL 0
  npm run typecheck → ok
  smoke: 30 × memory.mjs into a temp project (memory.md = 67 lines),
         recall {"paths":["src/mod3/file.ts"],"limit":3} → 3 of 5 matches,
         recall {"paths":["src/none"]} → [] + "ask the user" note
  ```
- **Outcome:** ✅ done

## Review Gate

### Review submission — 2026-12-14

- **Submitted by:** agent (auto on checklist complete)
- **AC summary:** AC-1 ✅, AC-2 ✅, AC-3 ✅, AC-4 ✅, AC-5 ✅, AC-6 ✅
- **User decision:** approved (2026-12-14, "trazer pra main e arquivar todas que estão em revisão")

## Test Evidence

- Unit/integration: `test/integration/memory/recall.test.ts` (16 cases), `test/integration/spec/memory-on-demand.test.ts` (4 cases), updated `test/integration/memory/memory.test.ts`
- Full suite: 11 files passing, 0 failing
- Manual verification: smoke test above with the built `lib/hooks/*.mjs`

## Deviations from APPROACH

- **Deviation 1 (trivial, no re-approval):** `.prettierignore` now ignores `.deepspec/INDEX.md`. Since `.deepspec/` is committed, `npm run lint` failed on the generated INDEX.md tables (the same reason `plugin/` is ignored). Not in Affected Files.
- **Deviation 2 (trivial):** `test/integration/memory/memory.test.ts` expected the old `MemoryEntry` shape. Added `paths: []` to the assertion.
- **Deviation 3 (trivial):** the `COMPLETION_REPORT` template's Lessons Learned note now states the 3-lesson bar, so the rule is visible where lessons are written.

## Acceptance Criteria Status

- [x] AC-1 — verified by `test/integration/spec/memory-on-demand.test.ts`
- [x] AC-2 — verified by `recall.test.ts` → "returns only entries whose paths overlap", "never returns more than the limit"
- [x] AC-3 — verified by `recall.test.ts` → "writes the Paths suffix", "fills paths from tracking.json", "keeps existing paths when a re-run gives none"
- [x] AC-4 — verified by `recall.test.ts` → "forgets one lesson and keeps the outcome"
- [x] AC-5 — verified by `recall.test.ts` → "finds old lines without paths by keyword", `parseMemory` on lines without `Paths:`; INDEX summaries covered by `task-index.test.ts`
- [x] AC-6 — verified by `recall.test.ts` → "says to ask instead of guessing when nothing matches"

## Performance / Non-Functional Checks

- Lint: ✅ for this task's files. `npm run lint` still flags `.deepspec/specs/active/ste-chat-responses/APPROACH.md`, which belongs to another active task, so I did not touch it.
- Typecheck: ✅
- Runtime: recall reads one file; output is capped at `limit` (default 5, max 20)

## Lessons Learned

- `track` replaces a task's paths with the payload, so archiving with `"paths":[]` erases them. Anything that needs the task's paths must read `tracking.json` before the archive `track` call.
- Once `.deepspec/` is committed, every generated file inside it must also be excluded from Prettier, or the lint fails.

## Follow-ups

- [ ] `deep-spec memory --paths … --terms …` CLI subcommand for recall
- [ ] Keep `INDEX.md` → Archive short as it grows (e.g. last N + pointer)
- [ ] `track` could keep the existing paths when the payload sends `[]`, instead of erasing them
