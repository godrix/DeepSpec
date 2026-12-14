#!/usr/bin/env bash
# Keeps this repo's own DeepSpec instance (.deepspec/) on the code being developed:
# hooks from lib/hooks/, templates from spec/templates/, version from package.json.
# User data (AGENTS.md, memory.md, INDEX.md, tracking.json, specs/) is never touched.
set -euo pipefail

[[ -d .deepspec ]] || exit 0

mkdir -p .deepspec/hooks .deepspec/templates
rm -f .deepspec/hooks/*.mjs
cp lib/hooks/*.mjs .deepspec/hooks/
rm -f .deepspec/templates/*.template.md
cp spec/templates/*.template.md .deepspec/templates/

node -e '
const fs = require("node:fs");
const path = ".deepspec/manifest.json";
if (!fs.existsSync(path)) process.exit(0);
const manifest = JSON.parse(fs.readFileSync(path, "utf8"));
const { version } = JSON.parse(fs.readFileSync("package.json", "utf8"));
if (manifest.version === version) process.exit(0);
manifest.version = version;
fs.writeFileSync(path, JSON.stringify(manifest, null, 2) + "\n");
'
