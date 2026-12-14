# [B] BUSINESS CONTEXT — Distribuições independentes (CLI, skill, plugin)

> **The Goal.** Why this task exists and how we'll know it's done.
> Acceptance Criteria here drive TDD in the Active stage.

## Problem Statement

O DeepSpec tem três formas de instalação: CLI (`npx deep-spec init <agent>`), skill (copiar `deep-spec/`) e plugin do Claude Code. Só a CLI e o plugin funcionam sozinhos. O skill depende da CLI: manda rodar `npx deep-spec init` e `./.deepspec/hooks/*.mjs`, e não traz comandos nem templates atuais. Quem escolhe "só o skill" fica com um fluxo quebrado (sem `INDEX.md`, `track`, `validate`).

## User Story

> Como **dev usando qualquer agente de IA**, quero **instalar o DeepSpec por CLI, skill ou plugin, qualquer um deles sozinho**, para **ter o fluxo completo sem precisar de outro formato**.

## Business Value

- Impact: adoção sem Node/npm global; uma fonte (`spec/`) para três saídas, sem drift manual.
- Priority: high
- Stakeholder(s): usuários de Cursor/Codex/outros agentes que usam skills; mantenedores.

## Acceptance Criteria (TDD targets)

- **AC-1 — Skill autossuficiente**
  - **Given** o `deep-spec/` gerado
  - **When** listo seus arquivos
  - **Then** ele tem `SKILL.md`, um `commands/<key>.md` por comando em `spec/commands/`, todos os templates de `spec/templates/` e `scripts/{scaffold,index,list,track,repair,validate}.mjs`

- **AC-2 — Skill não cita outros formatos**
  - **Given** os `.md` do `deep-spec/`
  - **When** procuro `npx deep-spec`, `./.deepspec/hooks/`, `${CLAUDE_PLUGIN_ROOT}` e `/deepspec.`-só-de-CLI
  - **Then** não há ocorrências; hooks são chamados via `<skill-dir>/scripts/`

- **AC-3 — Scaffold do skill funciona sozinho**
  - **Given** um diretório vazio e o `deep-spec/` copiado em outro lugar
  - **When** rodo `node <skill-dir>/scripts/scaffold.mjs` e depois `track.mjs` com um draft
  - **Then** `.deepspec/` completo é criado e `INDEX.md` lista o draft; rodar de novo não sobrescreve nada

- **AC-4 — Fonte única, sem drift**
  - **Given** `npm run build`
  - **When** o CI roda `git diff --exit-code -- deep-spec plugin .claude-plugin`
  - **Then** passa; `deep-spec/SKILL.md` marca que é gerado

- **AC-5 — Plugin e CLI continuam independentes**
  - **Given** os skills do plugin e os comandos instalados pela CLI
  - **When** procuro instruções de outro formato
  - **Then** o plugin não cita `npx deep-spec` nem `./.deepspec/hooks/`; a CLI não cita `${CLAUDE_PLUGIN_ROOT}` nem `<skill-dir>`; a saída da CLI segue igual à atual

## Non-Functional Requirements

- Compatibility: Node ≥ 20 para os scripts; nenhum pacote novo.
- Idempotência: scaffold nunca sobrescreve `.deepspec/` (mesma regra de `writeFileIfAbsent`).
- Tamanho: `deep-spec/` gerado < 500 KB.

## Open Questions

Blocking decisions live in `OPEN_QUESTIONS.md` (same folder).

## Success Metric

Um projeto novo consegue ir de `create-task` a `complete-task` com só o `deep-spec/` copiado (smoke manual), e o CI barra drift entre os três formatos.
