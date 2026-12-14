# DeepSpec — End-to-End Examples

Concrete walkthroughs showing the agent's expected behavior at each stage.
The example task is `auto-save-by-sound` (auto-save a recording clip when a loud sound is detected).

---

## Example 1 — Initialization

**User:** `Initialize DeepSpec`

**Agent actions:**

1. Detects `.deepspec/` is missing.
2. Creates scaffold:
   ```
   .deepspec/
   ├── AGENTS.md
   ├── memory.md
   └── specs/{drafts,active,archive}/
   ```
3. Scans repo: `package.json`, `tsconfig.json`, `eslint.config.*`, `__tests__/`, etc.
4. Writes `.deepspec/AGENTS.md` with detected stack:

   ```markdown
   # AGENTS.md

   ## Tech Stack

   - React Native (Expo SDK 53), TypeScript
   - Nitro Modules, react-native-vision-camera
   - ffmpeg-kit-react-native for media processing

   ## Coding Standards

   - ESLint + Prettier (config in `eslint.config.mjs`)
   - Path aliases via `tsconfig.json#paths`

   ## Testing

   - Jest with `@testing-library/react-native`
   - Test files in `__tests__/` mirroring `src/`

   ## Personas

   - Mobile RN Engineer (default)
   - Media/FFmpeg specialist (for buffer/encoding tasks)
   ```

5. Presents `AGENTS.md` to user and waits for approval.

---

## Example 2 — Draft Stage

**User:** `Create task auto-save-by-sound`

**Agent actions:**

1. **Context Loading** (in order): reads open files, `INDEX.md`, `AGENTS.md`, scans `src/lib/BufferManager.ts` and `src/screens/RecordingScreen.tsx`. `INDEX.md` lists an archived task in `src/lib/`, so it runs `recall.mjs '{"paths":["src/lib/BufferManager.ts"]}'`, gets one lesson, and checks it in the code before using it.
2. Normalizes the name to kebab-case (`auto-save-by-sound`) and confirms no folder with that name exists in `drafts/`, `active/`, or `archive/`.
3. Creates `.deepspec/specs/drafts/auto-save-by-sound/` and generates the three files using the templates. Excerpts:

**`APPROACH.md`** (excerpt):

```markdown
## Execution Plan

1. Step 1 — Add `AudioLevelMonitor` module
   - Files: `src/lib/AudioLevelMonitor.ts`
   - Tests added: AC-1, AC-2
   - Done when: unit tests pass and module exposes `onPeak(threshold, cb)`.
2. Step 2 — Wire into RecordingScreen
   - Files: `src/screens/RecordingScreen.tsx`
   - Done when: peak above threshold triggers `BufferManager.exportClip()`.
3. Step 3 — Final validation (lint, typecheck, manual smoke on device).
```

**`BUSINESS_CONTEXT.md`** (excerpt):

```markdown
## Acceptance Criteria

- AC-1: Given the recording is active, when audio peak ≥ -6 dBFS for ≥ 200 ms,
  then a 15s clip ending at the peak is exported.
- AC-2: Given two peaks within 5s, when the second occurs, then a single clip
  covering both peaks is exported (no double-save).
```

**`COMPLETION_REPORT.md`**: initialized with `Status: [PENDING]`.

4. Runs `track.mjs` (the task now shows in `.deepspec/INDEX.md` → Drafts) and asks **one** approval question:
   _"Plano pronto em `drafts/auto-save-by-sound`. Posso aprovar e começar a implementação? Responda **ok** ou diga o que ajustar."_

**User:** `ok`

**Agent:** treats the plain yes as approval and runs Example 3 in the same turn.

---

## Example 2b — Discard Draft (abandoned spec)

**User:** `Discard task` (or `Discard task` with a reason: scope moved to another project)

**Agent actions:**

1. Moves folder: `.deepspec/specs/drafts/auto-save-by-sound/` → `.deepspec/specs/archive/` (skips `active/`).
2. Updates `COMPLETION_REPORT.md`: `Status: [DISCARDED]`, discard date, optional reason.
3. Runs `memory.mjs` with `"discarded":true`, which writes to `.deepspec/memory.md`:
   ```markdown
   [2026-05-28] [auto-save-by-sound]: [discarded] Product pivot — loud-peak auto-save deferred. Ref: specs/archive/auto-save-by-sound · Paths: src/lib/BufferManager.ts, src/screens/RecordingScreen.tsx
   ```
4. Confirms: _"Draft auto-save-by-sound discarded and archived. No implementation was started."_

**When to use:** the plan is no longer valid, duplicated, or explicitly shelved. Do **not** use `"Complete task"` (that is only for tasks that reached `active/`).

---

## Example 3 — Approval (Stage Transition + immediate execution)

**User:** `ok` replying to the approval question — or `Approve task` explicitly

**Agent actions (single turn — do not stop after the announce):**

1. `git mv .deepspec/specs/drafts/auto-save-by-sound .deepspec/specs/active/` (or equivalent file move).
2. Sets `COMPLETION_REPORT.md` → `Status: [IN PROGRESS]`.
3. Announces briefly: _"Plan approved. Entering active execution. Execution Plan is now immutable."_
4. Posts the progress checklist:
   ```
   DeepSpec Progress auto-save-by-sound:
   - [ ] Tests written from BUSINESS_CONTEXT acceptance criteria
   - [ ] APPROACH step 1: Add AudioLevelMonitor module
   - [ ] APPROACH step 2: Wire into RecordingScreen
   - [ ] APPROACH step 3: Final validation
   - [ ] All tests pass locally
   - [ ] Lint/typecheck clean
   - [ ] COMPLETION_REPORT.md updated
   - [ ] Review Gate: user confirmed
   ```
5. **In the same message**, starts Step 1 by writing the test file first (TDD) and continues execution per §4 until Review Gate or a true blocker.

---

## Example 4 — Active Execution (single step)

**Step 1 in progress:**

1. Writes `__tests__/AudioLevelMonitor.test.ts` covering AC-1 and AC-2 (tests fail — red).
2. Implements `src/lib/AudioLevelMonitor.ts` (tests pass — green).
3. Updates the checklist:
   ```
   - [x] Tests written from BUSINESS_CONTEXT acceptance criteria
   - [x] APPROACH step 1: Add AudioLevelMonitor module
   - [ ] APPROACH step 2: Wire into RecordingScreen
   ...
   ```
4. Appends to `COMPLETION_REPORT.md`:

   ```markdown
   ### Step 1 — Add AudioLevelMonitor module

   - Files touched: `src/lib/AudioLevelMonitor.ts`, `__tests__/AudioLevelMonitor.test.ts`
   - Tests added: AC-1, AC-2 (both passing)
   - Decisions: used a 50 ms ring-buffer over `Audio.recordingStatusListener` to compute peak dBFS.
   - Outcome: ✅ done
   ```

---

## Example 5 — Deviation Mid-Flight

While executing Step 2, the agent discovers `BufferManager.exportClip()` doesn't accept an `endTimestamp` parameter (was assumed in APPROACH).

**Correct behavior:**

1. **Stop** execution immediately.
2. Update `APPROACH.md`:

   ```markdown
   ## Deviations (added 2026-05-11)

   - Step 2 requires extending `BufferManager.exportClip(opts)` to accept
     `endTimestamp`. Adding sub-step 2a.
   ```

3. Ask user: _"O APPROACH precisa mudar (ver diff). Posso aprovar o ajuste e continuar?"_
4. On a yes (or `"Approve task"`): re-lock the contract and **continue execution in the same turn** (do not only acknowledge).
5. **Do not** silently change scope.

---

## Example 6b — Review Gate (direct approval)

**Context:** execution checklist is 100% complete.

**Agent actions:**

1. Sets `COMPLETION_REPORT.md` → `Status: [IN REVIEW]`.
2. Appends Review submission under `## Review Gate` with AC summary and `User decision: pending`.
3. Announces Review Gate and posts review package:
   ```
   Execução concluída. Review Gate aberto.
   - AC-1 ✅ — __tests__/AudioLevelMonitor.test.ts
   - AC-2 ✅ — __tests__/RecordingScreen.test.ts
   - Deviations: none
   - Files: src/lib/AudioLevelMonitor.ts, src/screens/RecordingScreen.tsx, …
   - Warnings: none
   Posso concluir e arquivar a tarefa? Responda ok para arquivar ou diga o que ajustar.
   ```
4. **Stops there** — never archives in the same turn it asks.

**User:** `ok`

**Agent:** treats the plain yes as Review Gate approval and proceeds to Example 6 (archive) in this turn.

---

## Example 6c — Review Gate (iteration)

**User (at Review Gate):** _"O threshold de -6 dBFS está agressivo; use -12 e adicione teste."_

**Agent actions:**

1. Appends to `APPROACH.md`:

   ```markdown
   ## Review Rounds

   ### Round 1 — 2026-05-31

   **Feedback:** Threshold too aggressive; change to -12 dBFS with test coverage.
   **Delta steps:**

   1. **Step R1.1 — Lower peak threshold to -12 dBFS**
      - Files: `src/lib/AudioLevelMonitor.ts`, `__tests__/AudioLevelMonitor.test.ts`
      - Done when: tests pass with -12 default.
   ```

2. Implements R1.1 (TDD).
3. Logs in `COMPLETION_REPORT.md` → `### Round 1 — 2026-05-31` with outcome ✅.
4. Re-opens Review Gate with a delta-only package and asks again: _"Ajustes da rodada 1 aplicados. Posso concluir e arquivar?"_

**User:** `sim`

> If the user had replied _"ok, mas também muda o nome do arquivo"_, that is **feedback**, not approval → Round 2.

**Agent:** proceeds to Example 6 (archive).

---

## Example 6 — Completion

**Prerequisite:** task is in `active/` with `Status: [IN REVIEW]`, the agent asked the gate question, and the user confirmed (`ok`, `sim`, `Complete task`, …).

**Agent actions (same turn as the confirmation):**

1. Runs `validate.mjs` (no errors; warnings were already shown in the package).
2. Sets `COMPLETION_REPORT.md` → `Status: [DONE]`; Review Gate `User decision: approved (2026-05-11, "ok")`.
3. Moves folder: `.deepspec/specs/active/auto-save-by-sound/` → `.deepspec/specs/archive/`.
4. Runs `memory.mjs` with the outcome, the changed paths, and the one lesson that passed the bar (verified, not in the code, changes a future decision):

   ```markdown
   [2026-05-11] [auto-save-by-sound]: Clips auto-save on loud audio peaks (-12 dBFS, 15s window). Ref: specs/archive/auto-save-by-sound · Paths: src/lib/BufferManager.ts, src/screens/RecordingScreen.tsx

   ## Lessons

   - [auto-save-by-sound] `Audio.recordingStatusListener` fires at ~10 Hz on Android; for peak detection prefer a native module if sub-100ms latency is required.
   ```

5. Runs `track.mjs` → stage `archive` (INDEX.md moves the task to **Archive**).
6. Runs `validate.mjs` with `[DONE]` (no warning: the memory line exists).
7. Confirms in ≤ 4 lines: archived, memory line, 1 lesson promoted, follow-ups — _"Quer que eu crie um draft para algum?"_

---

## Anti-Examples (what NOT to do)

❌ **Skipping Draft:** agent jumps to editing `src/` after `"Create task"`.
✅ Correct: only A-B-C files are created until the user approves.

❌ **Approve without executing:** agent moves to `active/` and says the spec is “ready for implementation” but writes no tests/code in that turn.
✅ Correct: same turn as the approval — checklist + `[IN PROGRESS]` + start TDD (Example 3).

❌ **Silent pivot:** agent changes implementation strategy without updating APPROACH.
✅ Correct: pause, update APPROACH, ask for re-approval.

❌ **Reading `archive/` on a hunch:** wastes context.
✅ Correct: find the task in `INDEX.md` or with `recall.mjs` first; open only the folder that is relevant.

❌ **Loading all of `memory.md`:** fills the context and treats old lessons as current facts.
✅ Correct: `recall.mjs` by paths/keywords when the work touches past tasks; verify each hint in the code; ask when you cannot.

❌ **Heavy docs on small task:** 3-page APPROACH for a 1-file change.
✅ Correct: apply the Task Sizing table — Small tasks get bullet-list APPROACH.

❌ **Deleting a draft folder:** loses audit trail of what was considered and why it stopped.
✅ Correct: `"Discard task"` → `archive/` + `[discarded]` line in `memory.md`.

❌ **Complete task on a draft:** `Complete task` only applies to `active/` tasks.
✅ Correct: use `"Discard task"` for drafts you will not implement.

❌ **Skipping Review Gate:** agent runs `Complete task` right after the last APPROACH step.
✅ Correct: set `[IN REVIEW]`, present review package, ask the gate question, wait for the user's reply.

❌ **Demanding a magic phrase:** agent tells the user to type exactly `Complete task`.
✅ Correct: ask _"Posso arquivar?"_ — a plain `ok` is enough.

❌ **Treating "ok, mas…" as approval:** agent archives while the user asked for a change.
✅ Correct: any feedback in the reply opens a Review Round.

❌ **Complete task while `[IN PROGRESS]` with work left:** user asks to archive before execution finishes.
✅ Correct: say what is left and keep executing; if the checklist is actually done, enter the Review Gate and ask the gate question.

❌ **Hand-editing `INDEX.md`:** edits are lost on the next hook run.
✅ Correct: update the task artifacts; hooks regenerate the index.

❌ **Editing Execution Plan at Review Gate:** agent rewrites original steps for post-impl feedback.
✅ Correct: append delta steps under `## Review Rounds` only.
