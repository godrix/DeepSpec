# [A] APPROACH — Distribuições independentes (CLI, skill, plugin)

> **The Blueprint.** Technical solution design and step-by-step execution plan.
> Once this task enters `active/`, `## Execution Plan` is **immutable**; post-impl changes use `## Review Rounds` at the Review Gate.

## Summary

Gerar o skill standalone `deep-spec/` a partir de `spec/` (como já é feito com `plugin/`), com comandos, templates e scripts próprios, para que CLI, skill e plugin Claude funcionem sozinhos, sem depender um do outro.

Hoje só o `plugin/` é autossuficiente. O `deep-spec/` é escrito à mão e está desatualizado: tem 3 de 7 templates, nenhum comando e nenhum hook. Ele também manda rodar `npx deep-spec init` e `./.deepspec/hooks/*.mjs`, que só existem depois da CLI. A solução extrai um núcleo comum de "distribuição" (reescrita de caminhos + scripts empacotados) do `plugin-build.ts`. O núcleo gera três saídas de uma única fonte (`spec/`): CLI (`./.deepspec/hooks/`), plugin (`${CLAUDE_PLUGIN_ROOT}/scripts/`) e skill (`<skill-dir>/scripts/`, pasta do `SKILL.md`). Cada saída descreve só o próprio bootstrap e nunca manda o usuário instalar outro formato.

## Affected Files

| File                                                     | Change | Rationale                                                                           |
| -------------------------------------------------------- | ------ | ----------------------------------------------------------------------------------- |
| `src/distribution/rewrite.ts`                            | create | `Replacement` + `apply()` + reescritas de caminho por formato (extraídas do plugin) |
| `src/plugin/plugin-build.ts`                             | modify | usa o núcleo comum; sem mudança de saída                                            |
| `src/skill/skill-build.ts`                               | create | gera `deep-spec/` (SKILL.md, `commands/*.md`, `templates/`, `scripts/`)             |
| `src/skill/build.ts`                                     | create | entrypoint que escreve `deep-spec/` no build                                        |
| `src/plugin/scripts/scaffold.ts`                         | modify | resolver templates/manifest relativo ao script, válido para plugin **e** skill      |
| `scripts/build.sh`                                       | modify | compila e roda o gerador do skill                                                   |
| `spec/commands/deepspec.init.md`                         | modify | texto neutro de bootstrap (sem "CLI path"); cada formato injeta o seu passo         |
| `spec/commands/deepspec.repair.md`                       | modify | idem para "refresh skills"                                                          |
| `spec/SKILL.md` (ou `spec/orchestrator.md`)              | create | fonte do orquestrador (hoje é `deep-spec/SKILL.md`, que passa a ser gerado)         |
| `src/core/assets.ts`                                     | modify | ler o orquestrador da nova fonte                                                    |
| `deep-spec/**`                                           | regen  | saída gerada, commitada (como `plugin/`)                                            |
| `test/integration/skill/skill.test.ts`                   | create | AC-1..AC-4                                                                          |
| `test/integration/plugin/plugin.test.ts`                 | modify | AC-5 (plugin não cita CLI) usando o núcleo comum                                    |
| `.github/workflows/ci_test.yml`                          | modify | drift check também em `deep-spec/`                                                  |
| `README.md`, `website/docs/**`, `deep-spec/CHANGELOG.md` | modify | documentar os 3 formatos como independentes                                         |

## Dependencies & Constraints

- Related tasks (from `INDEX.md`): nenhuma (`.deepspec/` não existia neste worktree).
- Base: commit `39296d5` (plugin gerado de `spec/`) — mesmo padrão a reaproveitar.
- External libs: nenhuma nova.
- Contract: `deep-spec/` vira **gerado**; quem copia a pasta (`cp -R deep-spec/. .cursor/skills/deep-spec/`) ganha scripts e templates.
- `npm` `files` já inclui `deep-spec`; tamanho do pacote cresce com os `.mjs` (~dezenas de KB).
- Agent Skills não têm variável tipo `${CLAUDE_PLUGIN_ROOT}`: o skill usa "a pasta que contém este `SKILL.md`" (`<skill-dir>`) — ver OPEN_QUESTIONS Q1.
- `writeFileIfAbsent` continua: o scaffold nunca sobrescreve `.deepspec/`.

## Execution Plan (atomic steps)

1. **Step 1 — Extrair núcleo de distribuição**
   - Files: `src/distribution/rewrite.ts`, `src/plugin/plugin-build.ts`
   - Done when: `plugin/` regenerado fica byte-idêntico (`git diff --exit-code -- plugin`).

2. **Step 2 — Neutralizar fontes que citam a CLI**
   - Files: `spec/commands/deepspec.init.md`, `deepspec.repair.md`, fonte do orquestrador, `src/core/assets.ts`
   - Trocar "CLI path" / `npx deep-spec init` por um marcador neutro que cada formato substitui (CLI mantém o texto atual).
   - Tests: AC-5
   - Done when: saída da CLI inalterada; plugin continua passando.

3. **Step 3 — Scaffold portátil**
   - Files: `src/plugin/scripts/scaffold.ts` (mover para `src/distribution/scripts/` se fizer sentido)
   - Resolver `templates/` e versão relativo ao próprio script; `targetDir` = `CLAUDE_PROJECT_DIR` ?? `cwd()`.
   - Tests: AC-3
   - Done when: rodar `scaffold.mjs` de dentro de `deep-spec/scripts/` cria `.deepspec/` completo num diretório vazio.

4. **Step 4 — Gerador do skill standalone**
   - Files: `src/skill/skill-build.ts`, `src/skill/build.ts`, `scripts/build.sh`
   - Saída: `deep-spec/SKILL.md` (orquestrador com bootstrap via `<skill-dir>/scripts/scaffold.mjs` e tabela apontando para `commands/<key>.md`), `deep-spec/commands/*.md`, `deep-spec/templates/*` (todos), `deep-spec/scripts/*.mjs` (hooks + scaffold), `CHANGELOG.md`/`examples.md` preservados.
   - Tests: AC-1, AC-2, AC-4
   - Done when: `npm run build` gera `deep-spec/` sem referências a `./.deepspec/hooks/`, `npx deep-spec` ou `${CLAUDE_PLUGIN_ROOT}`.

5. **Step 5 — CI e docs**
   - Files: `.github/workflows/ci_test.yml`, `README.md`, `website/docs/**`, `deep-spec/CHANGELOG.md`
   - Done when: CI checa drift de `plugin/`, `.claude-plugin/` e `deep-spec/`; README mostra os 3 caminhos como alternativas.

6. **Step 6 — Final validation**
   - `npm run typecheck`, `npm test`, `npm run lint`.
   - Smoke: copiar `deep-spec/` para um projeto vazio, rodar `scaffold.mjs` e `track.mjs` dele → `.deepspec/INDEX.md` gerado.

## Risks & Mitigations

| Risk                                                                 | Likelihood | Mitigation                                                                     |
| -------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------ |
| Agente não resolve `<skill-dir>` em ferramentas sem "base directory" | med        | SKILL.md explica como achar a pasta; fallback com caminhos comuns (Q1)         |
| Ambiente sem Node para rodar `.mjs`                                  | low        | Q2: fallback manual documentado ou Node como pré-requisito                     |
| Reescritas quebram silenciosamente com drift do texto-fonte          | med        | `required: true` nas reescritas + testes de "nenhum vestígio de outro formato" |
| Usuário instala skill **e** plugin/CLI → skills duplicados           | med        | Cada formato avisa que basta um; `.deepspec/` é compartilhado e idempotente    |
| `deep-spec/SKILL.md` editado à mão depois de virar gerado            | med        | Cabeçalho "Generated — do not edit" + CI drift check                           |

## Out of Scope

- Novos providers de agente na CLI.
- Mudar o formato de `.deepspec/` ou dos templates A-B-C.
- Publicar o skill em marketplaces externos.
- Reescrever hooks em outra linguagem (sem Node).

## Deviations

- **D1 — Step 2 sem marcadores neutros (2026-12-14).** A fonte em `spec/` mantém o texto da CLI. Plugin e skill trocam esse texto com reescritas `required: true`, que quebram o build se a fonte mudar. Motivo: o resultado é o mesmo, e a saída da CLI fica idêntica sem precisar de uma reescrita só para a CLI. Os ACs não mudam.
- **D2 — Correção fora do plano em `src/cli/run-hook.ts`.** O teste do AC-3 mostrou que os scripts não rodavam quando chamados por um caminho com symlink. Isso acontece no macOS (`/var` → `/private/var`) e com skills instalados por symlink. Agora `runHook` compara os caminhos reais. A correção vale para os três formatos.
- **D3 — Pequenas mudanças de texto fora de `deep-spec/`.** O template `ARCHITECTURE.template.md` não usa mais `/deepspec.diagram-architecture` (estava errado no plugin). O `init` do plugin não cita mais `npx deep-spec init`. O `.prettierignore` ignora os arquivos gerados do skill. A regra de frontmatter aceita `version` em `spec/SKILL.md`.

## Review Rounds

### Round 1 — 2026-12-14

**Feedback:** juntar na `main` as tarefas dos outros chats e depois arquivar todas as que estão em revisão.

**Delta steps:**

1. **Step R1.1 — Merge na main.** `deep-spec/SKILL.md` (alterado na main) virou a fonte `spec/SKILL.md`. Em `build.sh` e no CI ficam as duas coisas: o skill gerado e o sync do dogfood.
2. **Step R1.2 — Template de memória neutro.** `memory.template.md` citava `.deepspec/hooks/recall.mjs`, que só existe na CLI. O AC-2 pegou isso. Agora o texto diz "the DeepSpec `recall` hook".
