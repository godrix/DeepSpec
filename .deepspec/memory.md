# DeepSpec Memory

> Archived outcomes and reusable lessons. Never store full task content here — only index entries and concise notes.
> Agents do **not** load this file: they query it with `.deepspec/hooks/recall.mjs` (by paths and keywords) and treat results as hints to verify.
> For the live catalog of every task (drafts, active, in review, archive) see `INDEX.md`.

## Archived Tasks

<!--
  Written by the memory hook (.deepspec/hooks/memory.mjs) — one line per completed or discarded task.
  Re-running for the same slug updates its line, never duplicates it.

  Completed:
  [YYYY-MM-DD] [slug]: one-line outcome summary. Ref: specs/archive/[slug] · Paths: src/a.ts, src/b

  Discarded:
  [YYYY-MM-DD] [slug]: [discarded] reason or summary. Ref: specs/archive/[slug] · Paths: …
-->

[2026-12-14] [ste-chat-responses]: DeepSpec chat replies follow ASD-STE100 (Result/Attention/Changes/Next steps, gate question last) via `ste-summary` or an inline fallback in all 12 commands; artifacts unchanged. Ref: specs/archive/ste-chat-responses · Paths: deep-spec/SKILL.md, spec/commands/, test/integration/spec/response-style.test.ts, plugin/

## Lessons

<!--
  Reusable gotchas and patterns promoted from COMPLETION_REPORT → Lessons Learned.
  Written by the memory hook, one line each, prefixed with the source slug (at most 3 per task,
  verified, not derivable from the code). Remove a stale one with the hook's `forget`:
  - [slug] lesson
-->

- [ste-chat-responses] Commands must be self-contained: per-agent renders do not load SKILL.md, so cross-cutting rules need a short inline copy plus a marker test.
- [ste-chat-responses] `.deepspec/` is gitignored, so worktrees have no task state; the dogfooded instance lives in the main checkout.
