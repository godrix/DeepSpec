# DeepSpec — Agent Context

> This repository develops DeepSpec itself and uses it for its own work (dogfooding).
> The full agent context lives in the root [`AGENTS.md`](../AGENTS.md). Read it first; this file only adds what matters when running the DeepSpec workflow here.

## Tech Stack

- **Language:** TypeScript (strict), bundled with esbuild (`scripts/build.sh`)
- **Runtime:** Node.js >= 20 (build target node22)
- **Package manager:** npm
- **Docs site:** Docusaurus (`website/`)

## Coding Standards

- **Lint/format:** Prettier (`npm run lint`, `npm run lint:fix`)
- **Typecheck:** `npm run typecheck`
- **Generated files:** never hand-edit `lib/`, `plugin/`, or `.deepspec/INDEX.md`

## Testing Setup

- **Runner:** Poku (`npm test`, which builds first)
- **Conventions:** e2e tests in `test/e2e/`, integration tests in `test/integration/`
- **Scope:** test deterministic code (hooks, scaffold, CLI); LLM behavior stays in `spec/commands/`

## Notes for tasks in this repo

- Start sessions with `npm run claude` so the `/deep-spec:*` commands come from `./plugin` (this repo's source), not the published plugin.
- `.deepspec/hooks/` and `.deepspec/templates/` are refreshed by `npm run build` (`scripts/sync-dogfood.sh`). Never edit them by hand; commit them with the source change.
- A change to a command or template usually touches `spec/`, the mirror in `deep-spec/templates/`, and the generated `plugin/` (via `npm run build`).
