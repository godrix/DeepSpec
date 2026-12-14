# Open Questions — Distribuições independentes (CLI, skill, plugin)

> **Agent-maintained.** Add questions here when blocked on a user decision.

**Format:** use `### Qn — short title` for each question.
Set `**Status:** answered` and fill `**Answer:**` when resolved.

---

### Q1 — Como o skill acha a própria pasta

- **Status:** answered
- **Asked:** 2026-12-14
- **Blocking:** Execution Plan step 4 (não bloqueia aprovação)
- **Question:** Agent Skills não têm `${CLAUDE_PLUGIN_ROOT}`. Proposta: o `SKILL.md` diz "rode `node <skill-dir>/scripts/<hook>.mjs`, onde `<skill-dir>` é a pasta deste SKILL.md" e lista caminhos comuns (`.claude/skills/deep-spec`, `.cursor/skills/deep-spec`, `~/.claude/skills/deep-spec`). OK, ou prefere copiar os scripts para `.deepspec/hooks/` no scaffold (como a CLI) e chamar sempre de lá?
- **Answer:** Proposta aceita na aprovação (2026-12-14): `<skill-dir>/scripts/` com lista de caminhos comuns.

### Q2 — Fallback sem Node

- **Status:** answered
- **Asked:** 2026-12-14
- **Blocking:** Execution Plan step 4 (não bloqueia aprovação)
- **Question:** Node vira pré-requisito do skill (proposta), ou o SKILL.md deve descrever um fallback manual (criar pastas e editar `INDEX.md` à mão) quando `node` não existir?
- **Answer:** Proposta aceita na aprovação (2026-12-14): Node ≥ 20 é pré-requisito.
