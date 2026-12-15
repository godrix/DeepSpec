import type {
  BundledAsset,
  BundledAssets,
  CommandKey,
  CommandWrite,
} from '../types/core.js';
import type { Replacement } from '../distribution/rewrite.js';
import { COMMAND_PREFIX, PACKAGE_NAME, ROOT_DIR } from '../core/brand.js';
import {
  apply,
  bundledPathRewrites,
  COMMAND_REFERENCE,
} from '../distribution/rewrite.js';
import { transformCommand } from '../transform/command-template.js';

/** Plugin name doubles as the skill namespace: `/deep-spec:create-task` */
export const PLUGIN_NAME = PACKAGE_NAME;
export const MARKETPLACE_NAME = 'deepspec';
export const PLUGIN_DIR = 'plugin';

const PLUGIN_ROOT = '${CLAUDE_PLUGIN_ROOT}';

export type PluginMeta = {
  version: string;
  description: string;
  homepage: string;
  repository: string;
  license: string;
  author: string;
};

/** Hooks live inside the plugin; the project keeps only `.deepspec/` data */
const PATH_REWRITES: Replacement[] = [
  ...bundledPathRewrites(PLUGIN_ROOT),
  { from: COMMAND_REFERENCE, to: `/${PLUGIN_NAME}:$1` },
];

const INIT_REWRITES: Replacement[] = [
  {
    from: '### Step 2: Verify scaffold (CLI path)',
    to: [
      '### Step 2: Scaffold (Claude Code plugin)',
      '',
      'Run the plugin scaffold — idempotent, never overwrites existing files:',
      '',
      '```bash',
      `node ${PLUGIN_ROOT}/scripts/scaffold.mjs`,
      '```',
      '',
      'Do **not** install DeepSpec a second way here (CLI or a copied skill folder): the plugin already provides the commands, and a second install duplicates them. The layout below is for reference.',
      '',
      '#### Reference layout',
    ].join('\n'),
    required: true,
  },
];

const INIT_EXTRA_REWRITES: Replacement[] = [
  {
    from: 'Suggest `npx deep-spec init <agent>` only if they need agent commands reinstalled.',
    to: `Suggest \`/plugin marketplace update ${MARKETPLACE_NAME}\` only if they need the plugin's commands refreshed.`,
    required: true,
  },
  {
    from: 'If the user ran `npx deep-spec init <agent>`, the CLI already created:',
    to: 'The scaffold creates:',
    required: true,
  },
];

const REPAIR_REWRITES: Replacement[] = [
  {
    from: 'Re-run `npx deep-spec init <agent>` to refresh skills (idempotent)',
    to: `Run \`node ${PLUGIN_ROOT}/scripts/scaffold.mjs\` to add any missing files (idempotent)`,
    required: true,
  },
];

const ORCHESTRATOR_REWRITES: Replacement[] = [
  {
    from: 'Bootstrap: `npx deep-spec init <agent>` or `"Initialize DeepSpec"`.',
    to: `Bootstrap: \`/${PLUGIN_NAME}:init\` or \`"Initialize DeepSpec"\`. Hooks and templates ship with this plugin under \`${PLUGIN_ROOT}/\`; the project only keeps \`${ROOT_DIR}/\` data.`,
    required: true,
  },
];

const skillFor = (asset: BundledAsset, key: CommandKey): string => {
  const rendered = transformCommand(asset, key, 'skill').replace(
    `name: ${COMMAND_PREFIX}.${key}`,
    `name: ${key}`
  );
  const extra: Record<string, Replacement[]> = {
    init: [...INIT_REWRITES, ...INIT_EXTRA_REWRITES],
    repair: REPAIR_REWRITES,
  };

  return apply(
    rendered,
    [...(extra[key] ?? []), ...PATH_REWRITES],
    `command ${key}`
  );
};

const orchestratorFor = (asset: BundledAsset): string =>
  apply(
    asset.contents,
    [...ORCHESTRATOR_REWRITES, ...PATH_REWRITES],
    'orchestrator SKILL.md'
  );

const json = (value: unknown): string => `${JSON.stringify(value, null, 2)}\n`;

export const pluginManifest = (meta: PluginMeta) => ({
  name: PLUGIN_NAME,
  displayName: 'DeepSpec',
  version: meta.version,
  description: meta.description,
  author: { name: meta.author },
  homepage: meta.homepage,
  repository: meta.repository,
  license: meta.license,
  keywords: ['spec-driven-development', 'tdd', 'planning', 'review-gate'],
});

export const marketplaceManifest = (meta: PluginMeta) => ({
  name: MARKETPLACE_NAME,
  description: 'DeepSpec — Spec-Driven Development workflow for Claude Code',
  owner: { name: meta.author },
  plugins: [
    {
      name: PLUGIN_NAME,
      source: `./${PLUGIN_DIR}`,
      description: meta.description,
      version: meta.version,
    },
  ],
});

/** SessionStart injects the INDEX.md digest so every session knows what needs the user */
export const pluginHooks = () => ({
  hooks: {
    SessionStart: [
      {
        hooks: [
          {
            type: 'command',
            // Exec form: spawned directly, no shell
            command: 'node',
            args: [`${PLUGIN_ROOT}/scripts/session-start.mjs`],
            timeout: 10,
          },
        ],
      },
    ],
  },
});

const README = `# DeepSpec — Claude Code plugin

> **Generated** from \`spec/\` by \`npm run build\`. Do not edit files in this folder by hand.

Spec-Driven Development for Claude Code: drafts → active → Review Gate → archive, with A-B-C docs per task.

## Install

\`\`\`text
/plugin marketplace add godrix/DeepSpec
/plugin install ${PLUGIN_NAME}@${MARKETPLACE_NAME}
\`\`\`

Then, in your project: \`/${PLUGIN_NAME}:init\` (or say "Initialize DeepSpec").

## What it adds

- Skills \`/${PLUGIN_NAME}:create-task\`, \`approve-task\`, \`complete-task\`, \`revise-task\`, … (natural-language triggers work too)
- Hooks and templates bundled in the plugin — your repo only keeps \`.deepspec/\` data
- A SessionStart hook that tells Claude which tasks are in review, active, or waiting on your answers

## What it runs

Everything runs locally, inside your project. The scripts have no network access and send no telemetry.

- **SessionStart hook** (\`scripts/session-start.mjs\`): reads \`.deepspec/\` and prints a short pipeline digest (tasks in review, active, drafts, open questions) into the session context. Writes nothing.
- **Workflow scripts** (\`scripts/*.mjs\`, run with \`node\` by the skills): read and write only \`.deepspec/\` in your project — \`INDEX.md\`, \`tracking.json\`, \`memory.md\`, \`manifest.json\`, and task folders under \`specs/\`. \`scaffold.mjs\` creates that folder and never overwrites existing files.
- **Git (opt-in worktree mode only)**: when you enable \`worktrees\` in \`.deepspec/config.json\`, \`worktree.mjs\` runs local \`git\` commands — \`rev-parse\`, \`status\`, \`branch\`, \`git worktree add\`/\`remove\`, and \`merge\`. It is off by default.
- **Pull requests (opt-in)**: only with \`"join": "pr"\` in that config, the agent runs \`git push\` and \`gh pr create\` at the Review Gate, after you approve. Nothing is pushed otherwise.

## Data and privacy

DeepSpec reads no personal data and stores nothing outside your repository. Your specs, memory, and index stay in \`.deepspec/\`, under your control and your version control.
`;

/** Every file of the generated plugin, relative to the repository root */
export const buildPluginFiles = (
  assets: BundledAssets,
  pluginScripts: BundledAsset[],
  meta: PluginMeta
): CommandWrite[] => {
  const keys = Object.keys(assets.commands) as CommandKey[];
  const at = (path: string, contents: string): CommandWrite => ({
    relativePath: `${PLUGIN_DIR}/${path}`,
    contents,
  });

  return [
    {
      relativePath: '.claude-plugin/marketplace.json',
      contents: json(marketplaceManifest(meta)),
    },
    at('.claude-plugin/plugin.json', json(pluginManifest(meta))),
    at('README.md', README),
    at('hooks/hooks.json', json(pluginHooks())),
    at(`skills/${PLUGIN_NAME}/SKILL.md`, orchestratorFor(assets.orchestrator)),
    ...keys.map((key) =>
      at(`skills/${key}/SKILL.md`, skillFor(assets.commands[key], key))
    ),
    ...Object.values(assets.templates).map((template) =>
      at(`templates/${template.fileName}`, template.contents)
    ),
    ...[...assets.hooks, ...pluginScripts].map((script) =>
      at(`scripts/${script.fileName}`, script.contents)
    ),
  ];
};
