# [B] BUSINESS CONTEXT — Memory-driven changelog and release before push

> **The Goal.** Why this task exists and how we'll know it's done.
> Acceptance Criteria here drive TDD in the Active stage.

## Problem Statement

`deep-spec/CHANGELOG.md` and the version (5.2.0) are kept by hand. Four tasks were archived since 5.2.0 and reached `main` with no release. `memory.md` already holds one verified outcome line per archived task, so it can feed the changelog. Nothing stops a push of finished work without a version.

## User Story

> As the **DeepSpec maintainer**, I want to **generate the changelog and the next version from `memory.md` with one command, and be stopped before pushing unreleased work to `main`** so that **every push to remote carries a version and a changelog entry**.

## Business Value

- Impact: no unversioned work on `origin/main`; the changelog is never forgotten.
- Priority: medium
- Stakeholder(s): maintainer, plugin/skill users reading the changelog.

## Acceptance Criteria (TDD targets)

- **AC-1 — Unreleased entries come from memory**
  - **Given** `memory.md` with completed and discarded outcome lines, and a changelog that already lists some slugs
  - **When** the generator runs
  - **Then** only completed slugs not yet in the changelog are selected

- **AC-2 — Versioned section is rendered**
  - **Given** selected entries and version 5.3.0 on 2026-12-14
  - **When** the release is applied
  - **Then** the changelog has `## [5.3.0] — 2026-12-14` with a `### Tasks` list `- **slug** — summary`, and a new empty `## [Unreleased]` above it

- **AC-3 — Hand-written notes are kept**
  - **Given** `## [Unreleased]` with Added/Changed/Fixed bullets
  - **When** the release is applied
  - **Then** those bullets move into the new version section unchanged

- **AC-4 — Version bumped in every source**
  - **Given** version 5.2.0 and bump `minor` (default) or `--bump major|patch`
  - **When** the release runs
  - **Then** `package.json`, `package-lock.json` and `spec/SKILL.md` hold the new version, and build syncs plugin, marketplace, skill and `.deepspec/manifest.json`

- **AC-5 — Check and dry-run modes**
  - **Given** pending entries
  - **When** `release --check` runs **Then** it exits non-zero and names the pending slugs
  - **When** `release --dry-run` runs **Then** it prints the next version and section and changes no file
  - **Given** nothing pending **Then** `--check` exits 0 and a real release refuses with "nothing to release"

- **AC-6 — Push to main is gated**
  - **Given** the pre-push hook is enabled and memory has unreleased entries
  - **When** the user pushes to `main`
  - **Then** the push is rejected with the message to run `npm run release`
  - **And** a push to any other branch passes

## Non-Functional Requirements

- Performance: `--check` runs in under 1 s (no build).
- Compatibility: Node ≥ 20, macOS and Linux shells; no new dependency.
- Telemetry/logging: clear one-line messages; no stack traces for expected refusals.

## Open Questions

Blocking decisions live in `OPEN_QUESTIONS.md` (same folder) — not here — so the index and panel can track them.

## Success Metric

Every commit on `origin/main` after this task that archives a task is followed by a `chore(release)` commit and a `vX.Y.Z` tag before it is pushed.
