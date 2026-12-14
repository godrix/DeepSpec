# [B] BUSINESS CONTEXT — STE nas respostas de chat do DeepSpec

> **The Goal.** Why this task exists and how we'll know it's done.
> Acceptance Criteria here drive TDD in the Active stage.

## Problem Statement

DeepSpec chat replies (approval question, review package, archive notice, list) have free-form prose. They are long, mix ideas in one sentence, and the next action is hard to find. The user wants the conversation to be faster to read and more dynamic, without changing the plan documents.

## User Story

> As a **developer using DeepSpec in chat**, I want **every agent reply to follow the STE structure (Result / Attention / Changes / Next steps)** so that **I can read the state and decide the next action in seconds**.

## Business Value

- Impact: shorter, scannable replies at each gate; fewer misread gate questions.
- Priority: medium
- Stakeholder(s): DeepSpec users; maintainer (dogfooding).

## Acceptance Criteria (TDD targets)

- **AC-1 — Every chat-facing command carries the response style**
  - **Given** the command files in `spec/commands/`
  - **When** a command has a step that writes a reply to the user
  - **Then** that step contains the `<!-- response-style -->` block

- **AC-2 — Artifacts keep their own format**
  - **Given** the block text
  - **When** an agent writes A-B-C docs, `memory.md` or `AGENTS.md`
  - **Then** the block explicitly says the style does not apply to files

- **AC-3 — Templates stay untouched**
  - **Given** `spec/templates/*.md`
  - **When** the test scans them
  - **Then** none contains the response-style marker

- **AC-4 — SKILL.md documents the rule**
  - **Given** `deep-spec/SKILL.md`
  - **Then** it has a `## Response Style (chat)` section with scope, `ste-summary` delegation, fallback rules and the gate-question-last rule

- **AC-5 — Gate protocol unchanged**
  - **Given** create-task Step 6 and approve-task Step 6
  - **Then** the reply still ends with exactly one gate question, as the last line

- **AC-6 — Plugin regenerated**
  - **Given** `npm run build`
  - **Then** `plugin/` skills contain the block and the plugin test passes

## Non-Functional Requirements

- Compatibility: works on every provider in `src/providers/registry.ts`, with or without `ste-summary` installed.
- Prompt size: inline block ≤ 6 lines per command.

## Open Questions

Blocking decisions live in `OPEN_QUESTIONS.md` (same folder) — not here — so the index and panel can track them.

## Success Metric

Gate replies in dogfooding follow the 4-section shape with the gate question as the last line, with no STE leakage into A-B-C files.
