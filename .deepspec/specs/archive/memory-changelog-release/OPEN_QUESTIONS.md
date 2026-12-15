# Open Questions — Memory-driven changelog and release before push

> **Agent-maintained.** Add questions here when blocked on a user decision.

**Format:** use `### Qn — short title` for each question.
Set `**Status:** answered` and fill `**Answer:**` when resolved.

---

### Q1 — Changelog location

- **Status:** answered
- **Asked:** 2026-12-14
- **Blocking:** none (default applies: keep `deep-spec/CHANGELOG.md`)
- **Question:** Keep the changelog at `deep-spec/CHANGELOG.md` (current, shipped with the skill) or move it to a root `CHANGELOG.md`?
- **Answer:** Default applied — kept `deep-spec/CHANGELOG.md` (approved with the plan).

### Q2 — Hook behaviour

- **Status:** answered
- **Asked:** 2026-12-14
- **Blocking:** none (default applies: block and ask to run `npm run release`)
- **Question:** On push to `main` with unreleased tasks, should the hook only block (default), or run the release itself and then ask to push again?
- **Answer:** Default applied — the hook blocks and asks for `npm run release` (approved with the plan).
