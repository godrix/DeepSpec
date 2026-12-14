# [A] APPROACH — On-demand memory

> **The Blueprint.** Technical solution design and step-by-step execution plan.
> Once this task enters `active/`, `## Execution Plan` is **immutable**; post-impl changes use `## Review Rounds` at the Review Gate.

## Summary

Stop loading `memory.md` on every command and turn it into a store the agent queries with a `recall` hook, by paths and keywords, only when the work touches an area with history. Recalled entries are **hints, not facts**: the agent checks them against the current code, and asks the user when it cannot verify one that matters. Writing gets stricter too: at most 3 verified lessons per task, each entry scoped by the paths of its task, and a way to remove stale lessons. The file can grow without limit, because recall returns only the top matches.

## Affected Files

| File                                                                          | Change        | Rationale                                                                                                                       |
| ----------------------------------------------------------------------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `src/core/memory-view.ts`                                                     | modify        | parse an optional `Paths:` suffix on outcome lines and attach lessons to their entry                                            |
| `src/core/memory-write.ts`                                                    | modify        | write `Paths:`; fill paths from `tracking.json` when not given; `forget` lessons; outcome optional when the slug already exists |
| `src/core/memory-recall.ts`                                                   | create        | rank entries by path overlap, keyword hits, and recency; return top N                                                           |
| `src/hooks/recall/index.ts`, `recall.ts`                                      | create        | `recall.mjs` hook (JSON in, JSON out)                                                                                           |
| `src/hooks/memory/memory.ts`                                                  | modify        | accept `paths` and `forget`                                                                                                     |
| `src/core/task-index.ts`                                                      | modify        | INDEX.md "Project context" line: query memory with `recall`, do not read the whole file                                         |
| `deep-spec/SKILL.md`                                                          | modify        | remove memory from Context Loading; add a "Memory (on demand)" section with when to recall and the trust rules                  |
| `spec/commands/deepspec.create-task.md`                                       | modify        | replace "read memory.md" with a conditional `recall` step                                                                       |
| `spec/commands/deepspec.interview.md`, `deepspec.answer-questions.md`         | modify        | same                                                                                                                            |
| `spec/commands/deepspec.complete-task.md`                                     | modify        | stricter lesson criteria (max 3, verified, not derivable from code); pass paths                                                 |
| `spec/templates/memory.template.md`                                           | modify        | document `Paths:` and that the file is queried, not loaded                                                                      |
| `test/integration/memory/*.test.ts`                                           | modify/create | cover AC-1…AC-6                                                                                                                 |
| `deep-spec/CHANGELOG.md`, `website/docs/workflow.md`, `deep-spec/examples.md` | modify        | document `recall` and the new rules                                                                                             |
| `plugin/**`, `.deepspec/hooks/**`                                             | regenerate    | `npm run build`                                                                                                                 |

## Dependencies & Constraints

- Related tasks (from `INDEX.md`): none. This builds on the `memory.mjs` hook (commit `cf8a657`).
- External libs added/removed: none.
- API/contract changes:
  - Outcome line gains an optional suffix: `[date] [slug]: outcome. Ref: specs/archive/slug · Paths: a, b`. The current regex already ignores text after `Ref:`, so old files and old readers keep working.
  - `memory.mjs` payload: new optional `paths: string[]` and `forget: string[]`. `outcome` becomes optional when the slug is already indexed (lesson-only update).
  - New hook `recall.mjs '{"paths":[...],"terms":[...],"limit":5}'`.
- `track` overwrites paths with `[]` at archive time. `memory.mjs` runs **before** `track` in `complete-task` and in discard, so it can still read the task's paths from `tracking.json`.
- Migration required? No. Old lines without `Paths:` still match by keyword and appear in recall.
- Non-functional: recall output stays small (default limit 5, each lesson ≤ 1 line) no matter how big `memory.md` gets.

## Execution Plan (atomic steps)

1. **Step 1 — Parse paths and group lessons**
   - Files: `src/core/memory-view.ts`
   - Tests added: `AC-5` (old lines still parse), part of `AC-2`
   - Done when: `parseMemoryLine` returns `paths: string[]` (empty when absent) and a reader returns each entry with its lessons.

2. **Step 2 — Scope and prune on write**
   - Files: `src/core/memory-write.ts`, `src/hooks/memory/memory.ts`
   - Tests added: `AC-3`, `AC-4`
   - Done when: the hook writes `· Paths:` (from the payload, or else from `tracking.json`), `forget` removes matching lessons of the slug, and a lesson-only update works without `outcome`.

3. **Step 3 — Recall hook**
   - Files: `src/core/memory-recall.ts`, `src/hooks/recall/*`
   - Tests added: `AC-2`, `AC-6`
   - Done when: `recall.mjs` returns at most `limit` entries, ranked by path overlap (prefix in either direction), then keyword hits, then recency. Each entry has `slug`, `date`, `outcome`, `lessons`, `paths`, `ref`. No match returns `[]`, plus a `note` that says memory has nothing on this and the agent should ask.

4. **Step 4 — On-demand rules in the workflow**
   - Files: `deep-spec/SKILL.md`, `spec/commands/deepspec.{create-task,interview,answer-questions,complete-task}.md`, `spec/templates/memory.template.md`, `src/core/task-index.ts`
   - Tests added: `AC-1` (no command or skill tells the agent to read `memory.md` whole)
   - Done when:
     - Context Loading no longer lists `memory.md`.
     - A "Memory (on demand)" section says **when** to recall: planning in paths that have archived tasks, the user refers to past work, or a decision looks like one made before.
     - The **trust rules** are written: a recalled item is a hint with a date and a source; check it against the current code before using it; if the code disagrees, the code wins and the agent offers to `forget` the lesson; if it cannot verify an item that matters, it asks the user; it never states memory as fact in a plan.
     - The **write rules** are written: at most 3 lessons per task, each verified in this task, not derivable from the code or AGENTS.md, and likely to change a future decision. When in doubt, promote nothing.

5. **Step 5 — Docs, build, final validation**
   - Files: `deep-spec/CHANGELOG.md`, `website/docs/workflow.md`, `deep-spec/examples.md`, regenerated `plugin/` and `.deepspec/hooks/`
   - Run `npm run build`, `npm run typecheck`, `npm run lint`, `npm test`.
   - Smoke check: a temp project gets 30 entries from `memory.mjs`, and then `recall.mjs` by path returns only the relevant ones.

## Risks & Mitigations

| Risk                                                             | Likelihood | Mitigation                                                                                                                                    |
| ---------------------------------------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| The agent never calls `recall`, so useful history is lost        | med        | Concrete triggers in create-task (run recall with the task's paths when INDEX.md shows archived tasks); recall is cheap and returns few lines |
| Path matching misses tasks scoped by other names (renamed files) | med        | Keyword `terms` as a second signal; old lines without paths can still match by keyword                                                        |
| Stale lessons still mislead                                      | med        | Each item carries a date and the verify-first rule; `forget` makes cleanup a one-line hook call                                               |
| `tracking.json` has no paths for a task (the paths were `[]`)    | med        | Payload `paths` wins; the complete-task command tells the agent to pass the files it changed                                                  |
| Format change breaks old `memory.md` files                       | low        | The suffix is optional and comes after `Ref:`; AC-5 covers old lines                                                                          |

## Out of Scope

- Semantic or embedding search. Matching is deterministic (paths and keywords).
- Automatic expiry of lessons by age. Age is shown; deletion is an explicit `forget`.
- Shrinking the `INDEX.md` Archive table when it grows (follow-up candidate).
- A CLI subcommand for recall (`deep-spec memory --paths …`) (follow-up candidate).

## Deviations

> Mid-flight plan changes discovered during execution (before Review Gate).
> Append-only; requires re-approval via `"Approve task"`.

<!-- Add entries here only when execution discovers the plan must change. -->

## Review Rounds

> Post-implementation adjustments requested at the Review Gate.
> The Execution Plan above remains the approved contract; only delta steps belong here.

<!-- Populated after first user feedback during [IN REVIEW]. Remove this comment when used. -->
