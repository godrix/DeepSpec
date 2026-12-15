# Workflow

## 1. Initialize

Say `"Initialize DeepSpec"` or run `/deepspec.init`. The agent scans your repo and writes `.deepspec/AGENTS.md`.

## 2. Create task (Draft)

`"Create task [name]"` → `/deepspec.create-task`

Creates `.deepspec/specs/drafts/[slug]/` with A-B-C files. **No application code** in this stage. The agent ends by asking _"Posso aprovar e começar?"_

## 3. Approve + Execute

Reply **ok** (or say `"Approve task"`) → `/deepspec.approve-task`

Moves to `active/` and **implements immediately** in the same turn with TDD.

## 4. Review Gate

When execution completes, status becomes `[IN REVIEW]`. The agent presents a review package and asks one question: _"Posso concluir e arquivar?"_ You reply:

- **ok** / **sim** / `"Complete task"` — archive
- Feedback (even _"ok, mas…"_) — triggers a Review Round via `/deepspec.revise-task`, then the agent asks again

## 5. Archive

Your **ok** → `/deepspec.complete-task`

Moves to `archive/`, records the outcome and at most 3 verified lessons in `memory.md`, and offers drafts for follow-ups.

### Memory is queried, not loaded

Agents never read `memory.md` whole. When the work touches paths that archived tasks touched, they run `recall.mjs` and get the few entries that match. Results are hints, not facts: the agent checks them against the current code, the code wins when they disagree, and the agent asks you when it cannot verify one. Bad memory is worse than no memory.

## Chat replies (STE)

Every message the agent writes in the chat during the workflow uses **ASD-STE100 (Simplified Technical English)** rules: short sentences, active voice, and up to four sections — _Result_, _Attention_, _Changes / Findings_, _Next steps_. At a gate, the yes/no question is always the last line.

- If the `ste-summary` skill is installed, the agent uses it; otherwise each command carries a compact copy of the rules.
- The style applies to **chat only**. `APPROACH.md`, `BUSINESS_CONTEXT.md`, `COMPLETION_REPORT.md`, `memory.md` and `AGENTS.md` keep their template format.

## INDEX.md

`.deepspec/INDEX.md` is a generated catalog of every task — **In review**, **Active**, **Drafts**, **Archive** — with status, open-question count, date, and one-line summary. Agents read it first; you can open it to see what needs your answer. It is rewritten by the hooks, so never edit it by hand.

## Parallel tasks with worktrees

Run several tasks at once without mixing their code in one branch. Worktree mode is **off by default**. Turn it on in `.deepspec/config.json`:

```json
{
  "worktrees": {
    "enabled": true,
    "dir": "../{repo}-worktrees/{slug}",
    "join": "merge"
  }
}
```

| Moment             | What happens                                                                                                                                       |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Approve            | A `git worktree` is created on branch `deepspec/<slug>` from `base`. If the session already runs in a linked worktree, DeepSpec adopts it instead. |
| Execute / revise   | Code and commits go to the task worktree only.                                                                                                     |
| Review Gate        | The review package shows the branch and its diff against `base`.                                                                                   |
| Complete (your OK) | `join: "merge"` merges `--no-ff` into `base` and removes the worktree and branch. `join: "pr"` pushes the branch and opens a pull request.         |

- **One spec root.** Specs stay in the main checkout's `.deepspec/`. Hooks run from a linked worktree read and write it there, so `INDEX.md` and `tracking.json` never diverge between branches.
- **Conflicts block archive.** A failed merge is aborted. The task stays `[IN REVIEW]` and the agent lists the files.
- **Dirty worktrees block archive.** Commit the task's work before you confirm the Review Gate.
- `base` is optional. The default is the branch checked out in the main checkout.

## Discard

`"Discard task"` archives a draft without implementation.

## Docs language

Set one language for your DeepSpec documents in `.deepspec/AGENTS.md`:

```markdown
## DeepSpec

- **Docs language:** pt-BR
```

`init` fills it with your language. Agents write all prose in it (titles, summaries, acceptance criteria, steps, lessons) but keep headings, field labels, status tokens, IDs, slugs, and paths in English, because the hooks and `INDEX.md` parse them. Without the field, agents use the language you write in. Chat replies always use your language.

## Hooks

Deterministic operations via `.deepspec/hooks/`:

- `index.mjs` — regenerate `INDEX.md`
- `list.mjs` — tasks by stage
- `memory.mjs` — record a task outcome, its paths, and its lessons in `memory.md` (no duplicates); `forget` removes a stale lesson
- `recall.mjs` — query `memory.md` by paths and keywords; returns the top matches as hints to verify
- `track.mjs` — register paths (and refresh `INDEX.md`)
- `repair.mjs` — fix tracking after renames (and refresh `INDEX.md`)
- `validate.mjs` — check A-B-C structure and status; warns on open questions, unchecked ACs, archived tasks missing from `memory.md`, and tracked worktrees that no longer exist
- `worktree.mjs` — worktree mode: `open` creates or adopts a task worktree, `close` joins its branch (merge or PR) and cleans up
