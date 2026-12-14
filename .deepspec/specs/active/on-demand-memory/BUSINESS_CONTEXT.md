# [B] BUSINESS CONTEXT — On-demand memory

> **The Goal.** Why this task exists and how we'll know it's done.
> Acceptance Criteria here drive TDD in the Active stage.

## Problem Statement

Today every command (create-task, interview, answer-questions, and the orchestrator's Context Loading) tells the agent to read the whole `memory.md`. That causes two problems:

1. **Size**: the file only grows. After a few hundred tasks it fills the context with lines that have nothing to do with the work.
2. **Trust**: the agent receives every lesson as if it were current fact. A stale or wrong lesson is **worse than no memory**: with no memory the agent at least asks the user, but with bad memory it acts on a false premise with confidence.

## User Story

> As a **developer using DeepSpec**, I want the agent to **consult memory only when the work touches an area with history, and to treat what it finds as hints to verify** so that **the context stays small and old lessons never override the current code or my answers**.

## Business Value

- Impact: constant context cost no matter how big `memory.md` gets; fewer wrong decisions taken from stale lessons.
- Priority: high
- Stakeholder(s): DeepSpec users with long-lived projects

## Acceptance Criteria (TDD targets)

- **AC-1 — Memory is not loaded by default**
  - **Given** the commands in `spec/commands/` and `deep-spec/SKILL.md`
  - **When** they list the context to load
  - **Then** none of them tells the agent to read `memory.md` whole, and they point to `recall.mjs` instead (verified by a test that scans the files)

- **AC-2 — Recall returns only relevant entries**
  - **Given** `memory.md` with entries scoped to `src/auth` and `src/billing`
  - **When** `recall.mjs '{"paths":["src/auth/login.ts"]}'` runs
  - **Then** it returns only the `src/auth` entry with its lessons, date, and ref, and never more than `limit` entries

- **AC-3 — Entries are scoped by paths**
  - **Given** a task tracked with paths in `tracking.json`
  - **When** `memory.mjs` records its outcome without `paths`
  - **Then** the outcome line ends with `· Paths: <tracked paths>`; when the payload has `paths`, those win

- **AC-4 — Stale lessons can be removed**
  - **Given** an archived slug with two lessons
  - **When** `memory.mjs '{"slug":"x","forget":["<lesson text>"]}'` runs
  - **Then** only that lesson is removed, and the outcome line is kept

- **AC-5 — Old memory files keep working**
  - **Given** a `memory.md` written before this change (no `Paths:` suffix)
  - **When** it is parsed, indexed, and recalled by keyword
  - **Then** summaries in INDEX.md are unchanged and keyword recall finds the entries

- **AC-6 — No memory means ask, not guess**
  - **Given** nothing in memory matches the query
  - **When** `recall.mjs` runs
  - **Then** it returns `"entries": []` and a `note` telling the agent that memory has nothing here and to ask the user or read the code

## Non-Functional Requirements

- Performance: recall reads one file and `tracking.json`; output ≤ `limit` entries (default 5).
- Compatibility: the `memory.md` format stays backward compatible; the CLI command `deep-spec memory` still lists everything.

## Open Questions

Blocking decisions live in `OPEN_QUESTIONS.md` (same folder) — not here — so the index and panel can track them.

## Success Metric

In this repo (dogfooding), context loading no longer includes `memory.md`, and over the next tasks at least one recall surfaces a lesson that is relevant and verified, with zero plans built on a stale lesson.
