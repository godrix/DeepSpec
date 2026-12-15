# [A] APPROACH — Memory-driven changelog and release before push

> **The Blueprint.** Technical solution design and step-by-step execution plan.
> Once this task enters `active/`, `## Execution Plan` is **immutable**; post-impl changes use `## Review Rounds` at the Review Gate.

## Summary

`npm run release` turns the `memory.md` outcome lines not yet released into a new versioned section of the changelog, bumps the version everywhere, and commits plus tags it; a `pre-push` git hook blocks pushes to `main` while unreleased tasks exist.

The generator reuses `parseMemory` (`src/core/memory-view.ts`) to read completed outcome lines (discarded ones are skipped). A task is "released" when its slug already appears in the changelog. On release it:

1. Promotes the hand-written `## [Unreleased]` content to `## [X.Y.Z] — YYYY-MM-DD` (nothing hand-written is lost).
2. Appends a generated `### Tasks` subsection: `- **<slug>** — <outcome summary>` for each unreleased memory entry.
3. Leaves a fresh empty `## [Unreleased]` on top.
4. Bumps the version (default `minor` when there are new tasks; `--bump major|minor|patch` overrides) in `package.json`, `package-lock.json` and `spec/SKILL.md` frontmatter, then runs `npm run build` so `plugin/`, `.claude-plugin/marketplace.json`, `deep-spec/` and `.deepspec/manifest.json` follow.
5. Creates the commit `chore(release): X.Y.Z` and the tag `vX.Y.Z`.

`--dry-run` prints the section and the next version without writing. `--check` exits non-zero when unreleased entries exist (used by the hook).

The `pre-push` hook lives in `.githooks/pre-push` (versioned) and is enabled by a `prepare` script (`git config core.hooksPath .githooks`, guarded so it is a no-op outside a git checkout). Git computes the pushed refs before the hook runs, so the hook cannot add the release commit to the same push: it **blocks** and tells the user to run `npm run release` and push again. It only gates pushes whose remote ref is `refs/heads/main`; feature branches push freely. `git push --no-verify` bypasses it.

## Affected Files

| File                                 | Change | Rationale                                                               |
| ------------------------------------ | ------ | ----------------------------------------------------------------------- |
| `src/release/changelog.ts`           | create | pure functions: unreleased entries, render section, bump, apply to text |
| `src/release/version.ts`             | create | read/write version in package.json, lock, spec/SKILL.md                 |
| `scripts/release.ts`                 | create | CLI entry (`--dry-run`, `--check`, `--bump`), run with `tsx`            |
| `.githooks/pre-push`                 | create | blocks push to `main` while `release --check` fails                     |
| `package.json`                       | modify | `release`, `release:check`, `prepare` scripts                           |
| `deep-spec/CHANGELOG.md`             | modify | first generated release (5.3.0) when run in the final step              |
| `test/integration/release/*.test.ts` | create | covers AC-1…AC-6                                                        |
| `AGENTS.md`, `.deepspec/AGENTS.md`   | modify | document the release flow in "How to work"                              |

## Dependencies & Constraints

- Related tasks (from `INDEX.md`): `on-demand-memory` (defines the outcome line format and `parseMemory`), `standalone-distributions` (`deep-spec/` is generated; `deep-spec/CHANGELOG.md` survives the build and is the existing changelog), `worktree-parallel-tasks` (archive commits land on `main`, so the gate targets `main`).
- External libs added/removed: none (`tsx` is already a devDependency).
- API/contract changes: none to the shipped CLI, plugin or skill. The release tooling is repo-only and is **not** bundled by `scripts/build.sh`.
- Version sources must stay in sync: `package.json` is the source; `spec/SKILL.md` is hand-kept today; build regenerates the rest.
- `.deepspec/memory.md` is the only input. Memory lines have no change type, so the generated list is one `### Tasks` block; Added/Changed/Fixed stay hand-written under `[Unreleased]`.
- Lint: generated changelog text must pass Prettier.

## Execution Plan (atomic steps)

1. **Step 1 — Changelog core (TDD)**
   - Files: `src/release/changelog.ts`, `test/integration/release/changelog.test.ts`
   - Tests added: `AC-1`, `AC-2`, `AC-3`
   - Done when: given memory text + changelog text + version, it returns the new changelog text and the list of released slugs; discarded and already-listed slugs are skipped; `[Unreleased]` content is kept.

2. **Step 2 — Version bump across sources (TDD)**
   - Files: `src/release/version.ts`, test
   - Tests added: `AC-4`
   - Done when: `bump('5.2.0','minor') → 5.3.0`, and package.json, package-lock.json (root + `packages[""]`) and `spec/SKILL.md` frontmatter are rewritten in a temp dir.

3. **Step 3 — Release CLI**
   - Files: `scripts/release.ts`, `package.json`
   - Tests added: `AC-5` (`--check` exit codes, `--dry-run` writes nothing)
   - Done when: `npm run release` writes changelog + versions, runs build, commits and tags; refuses with a clear message on a dirty tree, outside `main`, or when there is nothing to release.

4. **Step 4 — pre-push hook**
   - Files: `.githooks/pre-push`, `package.json` (`prepare`)
   - Tests added: `AC-6` (temp repo: push to `main` with pending entries is rejected; feature branch push passes)
   - Done when: the hook reads stdin refs, gates only `refs/heads/main`, prints the fix command.

5. **Step 5 — Docs**
   - Files: `AGENTS.md`, `.deepspec/AGENTS.md`
   - Done when: §5 explains `npm run release` and the pre-push gate.

6. **Step 6 — Final validation**
   - Run `npm run typecheck`, `npm run lint`, `npm test`.
   - `npm run release -- --dry-run` against the real `memory.md` shows 5.3.0 with the 4 archived tasks (+ this one). The real release is left for the user to run.

## Risks & Mitigations

| Risk                                                       | Likelihood | Mitigation                                                               |
| ---------------------------------------------------------- | ---------- | ------------------------------------------------------------------------ | --- | --------------------------------- |
| Hook blocks an urgent push                                 | med        | `--no-verify`; message says so; only `main` is gated                     |
| `prepare` runs in CI / on npm pack                         | med        | guarded with `git rev-parse` and `                                       |     | true`; only sets local git config |
| First release duplicates hand-written [Unreleased] bullets | high       | accepted: `### Tasks` is a separate, slug-keyed list; text is not merged |
| Version drift (`spec/SKILL.md` forgotten)                  | low        | release writes all sources; build + CI diff catch the generated ones     |
| Release run with a dirty tree mixes unrelated changes      | med        | refuse on dirty tree                                                     |

## Out of Scope

- Publishing to npm or creating GitHub Releases.
- Auto-pushing the tag or commit (the user pushes).
- Classifying tasks into Added/Changed/Fixed automatically.
- Shipping the release tooling to DeepSpec users (CLI/plugin/skill).
- Rewriting history of old versions in the changelog.

## Deviations

> Mid-flight plan changes discovered during execution (before Review Gate).
> Append-only; requires re-approval via `"Approve task"`.

<!-- Add entries here only when execution discovers the plan must change. -->

## Review Rounds

> Post-implementation adjustments requested at the Review Gate.
> The Execution Plan above remains the approved contract; only delta steps belong here.

<!-- Populated after first user feedback during [IN REVIEW]. Remove this comment when used. -->
