# [A] APPROACH — Plugin README disclosure for directory submission

## Summary

Add a "What it runs" section to the generated plugin README that states every local command, file write, and (absent) network access. The Anthropic plugin directory requires the README to disclose everything the plugin runs, sends, or fetches, and the security scan rejects a first submission with undisclosed behavior.

## Affected Files

| File                                     | Change     | Rationale                                               |
| ---------------------------------------- | ---------- | ------------------------------------------------------- |
| `src/plugin/plugin-build.ts`             | modify     | README text gains "What it runs" and "Data and privacy" |
| `test/integration/plugin/plugin.test.ts` | modify     | AC-1, AC-2                                              |
| `plugin/README.md`                       | regenerate | `npm run build`                                         |

## Dependencies & Constraints

- Related tasks: `worktree-parallel-tasks` (the source of the `git` commands and the opt-in `join: "pr"` path).
- Disclosure facts (verified in `src/core/worktree.ts`, `plugin/hooks/hooks.json`, `src/plugin/scripts/*`): Node scripts read/write only `.deepspec/` in the project; the SessionStart hook reads `.deepspec/INDEX.md` data and prints a digest; `worktree.mjs` runs local `git` (`rev-parse`, `status`, `branch`, `worktree add/remove`, `merge`) only when worktree mode is on; with `join: "pr"` the agent runs `git push` and `gh pr create`; the scripts make no network calls and collect no telemetry.

## Execution Plan (atomic steps)

1. **Step 1 — Test** — `plugin.test.ts`: the README names the SessionStart hook, `.deepspec/`, `git`, `gh pr create`, and says it has no network access or telemetry (AC-1); it stays ≥ 40 words (AC-2).
2. **Step 2 — README text** — `src/plugin/plugin-build.ts`.
3. **Step 3 — Build and validate** — `npm run build`, `claude plugin validate ./plugin`, `npm test`, typecheck, lint.

## Out of Scope

- The directory submission itself (done by the maintainer in the browser).
- Changing plugin behavior.

## Deviations

<!-- Add entries here only when execution discovers the plan must change. -->

## Review Rounds

<!-- Populated after first user feedback during [IN REVIEW]. Remove this comment when used. -->
