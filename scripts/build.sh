#!/usr/bin/env bash
set -euo pipefail

rm -rf lib

npx esbuild src/bin/index.ts \
  --bundle \
  --platform=node \
  --format=esm \
  --target=node22 \
  --tree-shaking=true \
  --minify-syntax \
  --outfile=lib/bin/index.js \
  --banner:js='#!/usr/bin/env node'

chmod +x lib/bin/index.js

hookEntries=()
for entry in src/hooks/*.ts; do
  [[ -e "$entry" ]] && hookEntries+=("$entry:$(basename "$entry" .ts)")
done
for entry in src/hooks/*/index.ts; do
  [[ -e "$entry" ]] && hookEntries+=("$entry:$(basename "$(dirname "$entry")")")
done

for hookEntry in "${hookEntries[@]}"; do
  npx esbuild "${hookEntry%%:*}" \
    --bundle \
    --platform=node \
    --format=esm \
    --target=node22 \
    --tree-shaking \
    --minify-syntax \
    --outfile="lib/hooks/${hookEntry##*:}.mjs" \
    --banner:js='#!/usr/bin/env node'
done

# Scripts shared by bundled distributions (plugin, standalone skill)
for entry in src/distribution/scripts/*.ts; do
  npx esbuild "$entry" \
    --bundle \
    --platform=node \
    --format=esm \
    --target=node22 \
    --tree-shaking \
    --minify-syntax \
    --outfile="lib/distribution/scripts/$(basename "$entry" .ts).mjs" \
    --banner:js='#!/usr/bin/env node'
done

# Claude Code plugin: plugin-only scripts, then regenerate plugin/ from spec/
for entry in src/plugin/scripts/*.ts; do
  npx esbuild "$entry" \
    --bundle \
    --platform=node \
    --format=esm \
    --target=node22 \
    --tree-shaking \
    --minify-syntax \
    --outfile="lib/plugin/scripts/$(basename "$entry" .ts).mjs" \
    --banner:js='#!/usr/bin/env node'
done

npx esbuild src/plugin/build.ts \
  --bundle \
  --platform=node \
  --format=esm \
  --target=node22 \
  --outfile=lib/plugin/build.mjs

node lib/plugin/build.mjs

# Standalone skill: regenerate deep-spec/ from spec/
npx esbuild src/skill/build.ts \
  --bundle \
  --platform=node \
  --format=esm \
  --target=node22 \
  --outfile=lib/skill/build.mjs

node lib/skill/build.mjs

# Dogfooding: this repo's .deepspec/ always runs the hooks and templates built above
bash scripts/sync-dogfood.sh
