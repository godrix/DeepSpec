# [A] APPROACH — Directory portal minor warnings

## Summary

Fix the two minor findings from the Anthropic directory portal: generated skill frontmatter with an invalid YAML value, and the SessionStart hook written as a shell one-liner. Also document where the "May use a credential from the user's machine" flag comes from.

## Affected Files

| File                                        | Change     | Rationale                                                                                                      |
| ------------------------------------------- | ---------- | -------------------------------------------------------------------------------------------------------------- |
| `src/transform/command-template.ts`         | modify     | emit `argument-hint` as a double-quoted YAML string (`list` hint contains `: `)                                |
| `src/plugin/plugin-build.ts`                | modify     | SessionStart hook in exec form: `command: "node"`, `args: ["${CLAUDE_PLUGIN_ROOT}/scripts/session-start.mjs"]` |
| `test/integration/spec/frontmatter.test.ts` | modify     | parse the frontmatter of every **generated** skill/command (plugin/, deep-spec/) too                           |
| `test/integration/plugin/plugin.test.ts`    | modify     | hook uses exec form                                                                                            |
| `plugin/**`, `deep-spec/**`                 | regenerate | `npm run build`                                                                                                |

## Dependencies & Constraints

- Related tasks: `plugin-readme-disclosure`, `worktree-parallel-tasks`.
- Exec form is documented in the Claude Code hooks reference: with `args`, `command` is spawned directly, without a shell, and `${CLAUDE_PLUGIN_ROOT}` is substituted in `args`.
- Credential flag (investigation only): the only credential-using path is worktree `join: "pr"`. `worktree.mjs` suggests `git -C <worktree> push -u origin <branch>` and `gh pr create` in `next`, and `skills/complete-task` tells the agent to run them. Both use the GitHub credential already on the machine. No script reads an environment token. Changing this changes worktree behavior, so it is a follow-up.

## Execution Plan (atomic steps)

1. **Step 1 — Tests** — the generated frontmatter parses as YAML, with `argument-hint` as the original string (AC-1); the hook is in exec form (AC-2).
2. **Step 2 — Quote argument-hint** — `src/transform/command-template.ts`.
3. **Step 3 — Exec-form hook** — `src/plugin/plugin-build.ts`.
4. **Step 4 — Build and validate** — `npm run build`, `claude plugin validate ./plugin`, `npm test`, typecheck, lint.

## Out of Scope

- Changing the worktree `join: "pr"` behavior (follow-up).
- The name-similarity warning (`deep-spec` vs `deepspace`).

## Deviations

<!-- Add entries here only when execution discovers the plan must change. -->

## Review Rounds

<!-- Populated after first user feedback during [IN REVIEW]. Remove this comment when used. -->
