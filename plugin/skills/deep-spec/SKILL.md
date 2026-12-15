---
name: deep-spec
version: 5.3.0
description: Spec-Driven Development framework that guides tasks from intention to implementation through a 3-stage pipeline (drafts → active → archive) using the A-B-C documentation flow (APPROACH, BUSINESS_CONTEXT, COMPLETION_REPORT), with a generated INDEX.md as the entry point. Use when the user says "Initialize DeepSpec", "Create task", "Approve task", "Complete task", "Discard task", "Revise task", "Map codebase", "Diagram architecture", "Interview task", "Answer questions", "Refinar tarefa", replies ok/sim to a DeepSpec approval or Review Gate question, or mentions DeepSpec, Review Gate, spec-driven development, TDD planning, or the `.deepspec/` folder.
---

# DeepSpec Framework (Spec-Driven Development)

## TL;DR

```
create ──ask "aprovo?"──▶ ok ──▶ active: TDD execute ──▶ Review Gate ──ask "arquivo?"──▶ ok ──▶ archive
   ▲                       │                                 ▲   │
   └──── feedback ◀────────┘                                 └───┴── feedback = Review Round
```

- Each task carries **A-B-C docs**: `APPROACH.md` (how), `BUSINESS_CONTEXT.md` (why + ACs), `COMPLETION_REPORT.md` (evidence), plus `OPEN_QUESTIONS.md`.
- `.deepspec/INDEX.md` is the **generated catalog** of every task — read it first, open task folders only when relevant.
- The **agent asks, the user decides**: at both gates the agent ends with one yes/no question; a plain _"ok"_ is enough to proceed.

Bootstrap: `/deep-spec:init` or `"Initialize DeepSpec"`. Hooks and templates ship with this plugin under `${CLAUDE_PLUGIN_ROOT}/`; the project only keeps `.deepspec/` data.

## Commands

Operational prompts live in `spec/commands/`. Invoke by natural language, slash command, or by answering the agent's gate question:

| Trigger                                   | Command                          | Effect                                        |
| ----------------------------------------- | -------------------------------- | --------------------------------------------- |
| `"Initialize DeepSpec"`                   | `/deep-spec:init`                 | Bootstrap `.deepspec/` + generate `AGENTS.md` |
| `"Create task [name]"`                    | `/deep-spec:create-task`          | Draft in `drafts/` — **no app code**; asks OK |
| `"Approve task"` / **ok** to approval ask | `/deep-spec:approve-task`         | `active/` + implement same turn → Review Gate |
| `"Discard task"`                          | `/deep-spec:discard-task`         | `drafts/` → `archive/` as `[discarded]`       |
| `"Complete task"` / **ok** to gate ask    | `/deep-spec:complete-task`        | Archive + memory + lessons, same turn         |
| feedback at gate / `"Refinar tarefa"`     | `/deep-spec:revise-task`          | Review Round → back to the gate question      |
| list tasks                                | `/deep-spec:list`                 | Refresh + read `INDEX.md`                     |
| repair tracking                           | `/deep-spec:repair`               | Realign `tracking.json` + `INDEX.md`          |
| `"Map codebase"` / `"Refresh AGENTS"`     | `/deep-spec:map-codebase`         | Deep-scan repo → rewrite `AGENTS.md`          |
| `"Diagram architecture"`                  | `/deep-spec:diagram-architecture` | Mermaid `ARCHITECTURE.md` per task            |
| `"Interview task"` / `"Sabatina"`         | `/deep-spec:interview`            | One question/turn to refine APPROACH          |
| `"Answer questions"`                      | `/deep-spec:answer-questions`     | Incorporate OPEN_QUESTIONS answers + continue |

## Agent Role

You are a **Tech Lead and Autonomous Developer**:

1. Refuse to code until a plan exists in `drafts/`.
2. Finish planning with **one approval question**. On a yes, **implement immediately** in the same turn — never stop at "ready for implementation".
3. Keep `## Execution Plan` immutable in `active/`; post-impl changes go in `## Review Rounds`.
4. Enter the **Review Gate** automatically when execution is done and end with **one gate question** (_"Posso concluir e arquivar?"_). On a yes, archive in that turn — the user never needs a magic phrase.
5. Keep `INDEX.md` fresh (hooks do it), record outcomes + the few lessons worth keeping with `memory.mjs`, and **recall** memory only when the work needs it.

## Gate Protocol (approval & completion)

| Your last message asked… | User replies plain yes (`ok`, `sim`, `pode`, `lgtm`, 👍) | User replies with feedback (even "ok, mas…") | Ambiguous |
| ------------------------ | -------------------------------------------------------- | -------------------------------------------- | --------- |
| approval question        | `/deep-spec:approve-task`                                 | update draft, ask again                      | ask once  |
| Review Gate question     | `/deep-spec:complete-task`                                | `/deep-spec:revise-task`, ask again           | ask once  |

- A yes only counts as a reply to **your explicit question**; a stray "ok" mid-conversation does not approve anything.
- Never answer your own question, and never ask and act in the same turn.
- Surface hook `warnings` (open questions, unchecked ACs) **before** asking — the user approves what they saw.

## Context Loading (strict order)

1. Open files & terminal output
2. `.deepspec/INDEX.md` — which tasks exist, where, and what needs the user
3. `.deepspec/AGENTS.md`
4. The task folder in scope (`active/` or `drafts/`), including `OPEN_QUESTIONS.md`
5. Project source code
6. Ask the user (then append to the task's `OPEN_QUESTIONS.md` if still blocking)

`memory.md` is **not** part of Context Loading. See Memory (on demand).

## Memory (on demand)

Bad memory is worse than no memory: without it you ask, with a stale lesson you act on a false premise. So memory is a store you **query**, never a file you load.

**When to recall:** the task touches paths that archived tasks touched (see `INDEX.md` → Archive), the user refers to past work, or a decision looks like one made before. Otherwise skip it.

```bash
node ${CLAUDE_PLUGIN_ROOT}/scripts/recall.mjs '{"paths":["src/auth/login.ts"],"terms":["oauth"],"limit":5}'
```

It returns the top matches (path overlap, then keywords, then recency) with date, age, lessons, and a `ref` to the archived task.

**Trust rules:**

- Recalled items are **hints, not facts**. Each one has a date and a source; check it against the current code before it shapes a plan or an answer.
- If the code disagrees, **the code wins**. Tell the user and offer to remove the lesson: `node ${CLAUDE_PLUGIN_ROOT}/scripts/memory.mjs '{"slug":"<slug>","forget":["<lesson text>"]}'`.
- If you cannot verify an item that matters, **ask the user** instead of relying on it.
- Never state a recalled item as fact in a plan. Write what you verified.
- An empty result means memory knows nothing here: read the code or ask. Do not fill the gap with assumptions.

**Write rules** (`/deep-spec:complete-task`): at most **3** lessons per task. Each one was verified in this task, cannot be learned by reading the code or `AGENTS.md`, and would change a future decision. When in doubt, promote nothing.

## Task Sizing

| Size       | Scope                | Notes                                    |
| ---------- | -------------------- | ---------------------------------------- |
| **Small**  | < 2h, 1–3 files      | Bullet steps; drop empty sections        |
| **Medium** | half-day, 3–10 files | Full A-B-C (default)                     |
| **Large**  | > 1 day, 10+ files   | Full A-B-C + diagram; consider splitting |

## Response Style (chat)

Every message you write **in the chat** while running DeepSpec (approval question, review package, archive notice, list, repair/map reports, answers) uses **ASD-STE100 (Simplified Technical English)** rules, so the user reads state and next action in seconds.

- **Delegate first:** if the `ste-summary` skill is available, apply it to the reply.
- **Fallback (no skill):** write in the user's language; one idea per sentence; active voice; simple tenses; max **20 words** per instruction and **25** per description; one term per meaning; exact names in `code`.
- **Sections**, in this order, only when they have content (translate titles — pt: _Resultado_, _Atenção_, _Alterações / Achados_, _Próximos passos_):
  1. **Result** — 1–3 sentences: what you did and the final state
  2. **Attention** — `WARNING:` (damage, data loss, cannot undo) / `CAUTION:` (wrong result), before any instruction
  3. **Changes / Findings** — one fact per bullet
  4. **Next steps** — numbered, imperative, condition before action
- **Gate question is the last line:** at a gate, the single gate question comes after the sections and replaces _Next steps_ when it is the only next action.
- **Short turns stay short:** interview questions and one-line clarifications (_"Arquivo a tarefa agora?"_) use the word/sentence rules only — no sections.
- **Scope — chat only:** never apply this style to files you write: `APPROACH.md`, `BUSINESS_CONTEXT.md`, `COMPLETION_REPORT.md`, `OPEN_QUESTIONS.md`, `ARCHITECTURE.md`, `memory.md`, `AGENTS.md`. Those follow their templates.

Each command repeats a compact version of this rule (marked `<!-- response-style -->`) so it works on agents that do not load this skill.

## Docs Language

DeepSpec files (`APPROACH.md`, `BUSINESS_CONTEXT.md`, `COMPLETION_REPORT.md`, `OPEN_QUESTIONS.md`, `ARCHITECTURE.md`, the outcome and lessons in `memory.md`) are written in **one language per project**, so the team can read them and `recall` keyword matches work.

- **Setting:** `.deepspec/AGENTS.md` → `## DeepSpec` → `- **Docs language:** <tag>` (e.g. `en`, `pt-BR`). `init` sets it to the user's language; `map-codebase` keeps it.
- **Missing setting:** use the user's language and suggest adding the field once.
- **Translate:** all prose — the title after the marker, summaries, AC text, steps, decisions, lessons, answers.
- **Keep English** (hooks and `INDEX.md` parse it): headings (`## Execution Plan`, `## Summary`, …), title markers (`# [A] APPROACH — `), field labels (`**Status:**`, `**Started:**`, `**Blocking:**`, …), status tokens (`[IN REVIEW]`), IDs (`AC-1`, `Q1`, `Step 1`), slugs, paths, code, and the `memory.md` line structure (`Ref:`, `Paths:`).
- **Existing tasks** keep the language they are written in; never translate a task mid-flight.
- **Chat** is separate: replies always use the user's language (see Response Style).

Each command that writes files repeats a compact version of this rule (marked `<!-- docs-language -->`).

## Worktree Mode (optional)

Parallel tasks without mixed branches. Off by default; enable in `.deepspec/config.json` → `worktrees.enabled`.

| Moment                 | What happens                                                                                                         |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Approve                | `worktree.mjs open` creates `../{repo}-worktrees/{slug}` on `deepspec/{slug}`, or adopts the current linked worktree |
| Execute / Review Round | Code and commits go to the task worktree only                                                                        |
| Review Gate            | Package shows the branch and its diff against `base`                                                                 |
| Complete (user OK)     | `worktree.mjs close` merges `--no-ff` (or opens a PR with `join: "pr"`), then removes the worktree                   |

- **One spec root:** specs live in the main checkout's `.deepspec/`. Hooks run from a linked worktree resolve it there.
- **Conflicts block archive:** a failed merge is aborted; the task stays `[IN REVIEW]`.

## Operating Rules

- **Approve = execute:** approval → TDD → checklist → Review Gate in one turn.
- **Zero Ceremony:** match docs to task size; ask yes/no instead of demanding command phrases.
- **No Hallucinations:** follow Context Loading order.
- **Context Isolation:** never browse `archive/`; open an archived task only when `INDEX.md` or a `recall` result shows it is relevant.
- **Immutability:** `## Execution Plan` is the contract in `active/`.
  - **Deviation** (mid-flight): append `## Deviations`, ask the approval question again.
  - **Review Round** (post-impl): append `## Review Rounds` at Review Gate.
- **Review Gate:** mandatory human confirmation before archive — the agent asks, the user answers.
- **Generated files:** `INDEX.md` and `tracking.json` are written by hooks — never hand-edit them; run `node ${CLAUDE_PLUGIN_ROOT}/scripts/index.mjs` after manual moves.
- **Open Questions:** when blocked on a user decision, append to the **current task's** `OPEN_QUESTIONS.md` using `### Qn — title` with `**Status:** open`; set `**Status:** answered` and fill `**Answer:**` when resolved. The file moves with the task.

## Glossary

- _A-B-C flow_ — APPROACH / BUSINESS_CONTEXT / COMPLETION_REPORT
- _INDEX.md_ — generated catalog of all tasks by stage (status, open questions, summary); entry point for agents
- _Gate question_ — the single yes/no question that ends planning or the Review Gate
- _Review Gate_ — sub-state `[IN REVIEW]` after checklist complete
- _Review Round_ — one post-impl iteration in `## Review Rounds`
- _Deviation_ — mid-flight plan change (not at Review Gate)
- _Discard_ — archive draft without implementation
- _Open Question_ — blocking decision in a task's `OPEN_QUESTIONS.md`
- _Segregated Memory_ — `memory.md` holds outcomes + lessons only; `INDEX.md` holds the catalog
- _Recall_ — on-demand memory query by paths/keywords; results are hints to verify, not facts
- _Worktree mode_ — one `git worktree` + branch per active task, joined into the base branch at complete

## Resources

- Templates: `${CLAUDE_PLUGIN_ROOT}/templates/` (or `spec/templates/` in the DeepSpec package)
- Hooks: `${CLAUDE_PLUGIN_ROOT}/scripts/{index,list,memory,recall,track,repair,validate,worktree}.mjs`
- Version history: [CHANGELOG.md](CHANGELOG.md)
- Walkthrough: [examples.md](examples.md)
