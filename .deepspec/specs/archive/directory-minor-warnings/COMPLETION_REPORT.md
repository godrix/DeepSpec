# [C] COMPLETION REPORT — Directory portal minor warnings

> **The Evidence.** Updated continuously during Active execution.
> Initialize as `[PENDING]`. Set `[IN REVIEW]` when entering Review Gate. Set `[DONE]` when the user confirms the Review Gate question (or says `"Complete task"`). Set `[DISCARDED]` on `"Discard task"` (draft only).

**Status:** `[DONE]`
**Started:** 2026-12-14
**Completed:** 2026-12-14

## Execution Log

### Step 1 — Tests

- **Files touched:** `test/integration/spec/frontmatter.test.ts`, `test/integration/plugin/plugin.test.ts`
- **Tests added:** AC-1 (every generated `SKILL.md`/command under `plugin/skills/` and `deep-spec/` has no unquoted value containing `: `, parses as YAML, and the `list` hint keeps its text), AC-2 (exec-form hook)
- **Outcome:** ✅ done. Both failed first ("quote this value: argument-hint: Optional stage filter: …").

### Step 2 — Quote argument-hint

- **Files touched:** `src/transform/command-template.ts`
- **Decisions:** Every generated `argument-hint` is emitted with `JSON.stringify` (a JSON string is valid double-quoted YAML), not only the one that broke, so a future hint cannot break it again.
- **Outcome:** ✅ done

### Step 3 — Exec-form hook

- **Files touched:** `src/plugin/plugin-build.ts`
- **Decisions:** `command: "node"`, `args: ["${CLAUDE_PLUGIN_ROOT}/scripts/session-start.mjs"]`, as in the Claude Code hooks reference (exec form: no shell, `${CLAUDE_PLUGIN_ROOT}` substituted in `args`).
- **Outcome:** ✅ done

### Step 4 — Build and validate

- **Snippets / commands:**
  ```
  npm test → PASS 21, FAIL 0
  npm run typecheck → ok
  npm run lint → ok
  claude plugin validate ./plugin → ✔ Validation passed
  node plugin/scripts/session-start.mjs → prints the pipeline digest
  regenerated: 13 files in plugin/ and deep-spec/
  ```
- **Outcome:** ✅ done

### Investigation — "May use a credential from the user's machine" (AC-3)

- No script reads an environment token (`GITHUB_TOKEN`, `process.env` credentials): none found in `plugin/`.
- The only credential-using path is worktree `join: "pr"`:
  - `src/hooks/worktree/worktree.ts:237-238` puts `git -C "<worktree>" push -u origin <branch>` and `gh pr create --base <base> --head <branch> --fill` in `next`.
  - `spec/commands/deepspec.complete-task.md:54` tells the agent to run the commands in `next`.
  - `git push` and `gh` use the GitHub credential already on the machine and send it to GitHub. That matches the checklist rule.
- Not fixed here, because it changes worktree behavior. See Follow-ups.

## Review Gate

### Review submission — 2026-12-14

- **Submitted by:** agent (auto on checklist complete)
- **AC summary:** AC-1 ✅, AC-2 ✅, AC-3 ✅
- **User decision:** approved (2026-12-14, "ok")

## Test Evidence

- `frontmatter.test.ts`: new block for generated files (one case per file + the `list` hint check)
- `plugin.test.ts`: exec-form hook case
- Full suite: 21 files passing

## Deviations from APPROACH

None.

## Acceptance Criteria Status

- [x] AC-1 — verified by `frontmatter.test.ts` → "generated frontmatter is strict YAML"
- [x] AC-2 — verified by `plugin.test.ts` → "runs the SessionStart hook in exec form"
- [x] AC-3 — documented in Execution Log → Investigation

## Lessons Learned

- Frontmatter tests covered only `spec/` sources, but the generators add fields (`argument-hint`). Validate the generated outputs too, because they are what ships.

## Follow-ups

- [ ] Credential flag: with `join: "pr"`, have the plugin show `git push` / `gh pr create` for the user to run instead of running them, or drop `pr` from the plugin build. Needs a product decision.
