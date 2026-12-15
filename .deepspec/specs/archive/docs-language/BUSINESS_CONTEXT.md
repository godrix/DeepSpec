# [B] BUSINESS CONTEXT — Docs language setting

> **The Goal.** Why this task exists and how we'll know it's done.
> Acceptance Criteria here drive TDD in the Active stage.

## Problem Statement

DeepSpec has no rule for the language of the files it writes. Each agent picks one: this repo already has tasks in English and a task titled in Portuguese. As a result:

- A team cannot count on reading its specs in its own language.
- `recall` matches keywords as text, so a lesson written in one language is invisible to a query in another.
- Reviewers switch languages between tasks.

## User Story

> As a **developer using DeepSpec**, I want to **set one language for my project's DeepSpec documents** so that **every task, report, and lesson is written in it, while the workflow keeps working**.

## Business Value

- Impact: consistent, readable specs for non-English teams; more reliable `recall`.
- Priority: medium
- Stakeholder(s): teams that do not work in English; the DeepSpec maintainer (dogfooding)

## Acceptance Criteria (TDD targets)

- **AC-1 — Every doc-writing command carries the rule**
  - **Given** the commands that write DeepSpec files (create, approve, revise, complete, discard, answer-questions, interview, diagram-architecture)
  - **When** the marker test reads them
  - **Then** each one has a `<!-- docs-language -->` block inside its file-writing step, and the block names `Docs language` and the keep-English rule

- **AC-2 — The setting exists and is filled**
  - **Given** `spec/templates/AGENTS.template.md`, `init`, and `map-codebase`
  - **When** a project is initialized or re-mapped
  - **Then** the template has `**Docs language:**`, `init` fills it with the user's language and shows it for review, and `map-codebase` keeps an existing value

- **AC-3 — Chat-only commands stay unchanged**
  - **Given** `list` and `repair`, which write no prose files
  - **When** the marker test runs
  - **Then** they have no `docs-language` block, and every command in `spec/commands/` is classified (a new command fails the test until it is classified)

- **AC-4 — Structure stays parseable**
  - **Given** a task written in Portuguese with the headings, labels, and status tokens in English
  - **When** `validate` and the index run
  - **Then** validation passes and INDEX.md shows its title and summary (covered by an integration test with a pt-BR fixture)

## Non-Functional Requirements

- Compatibility: projects without the field keep working (fallback to the user's language).
- Size: the inline block is at most 3 lines per command.

## Open Questions

Blocking decisions live in `OPEN_QUESTIONS.md` (same folder) — not here — so the index and panel can track them.

## Success Metric

New tasks in this repo all use the configured language, and `validate` passes on them with no manual fixes.
