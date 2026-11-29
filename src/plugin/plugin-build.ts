import type {
  BundledAsset,
  BundledAssets,
  CommandKey,
  CommandWrite,
} from '../types/core.js';
import { COMMAND_PREFIX, PACKAGE_NAME, ROOT_DIR } from '../core/brand.js';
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

type Replacement = {
  from: string | RegExp;
  to: string;
  /** Fail the build when the pattern is missing, so source drift is caught */
  required?: boolean;
};

/** Hooks live inside the plugin; the project keeps only `.deepspec/` data */
const PATH_REWRITES: Replacement[] = [
  { from: /\.\/\.deepspec\/hooks\//g, to: `${PLUGIN_ROOT}/scripts/` },
  { from: /`\.deepspec\/hooks\//g, to: `\`${PLUGIN_ROOT}/scripts/` },
  { from: /`\.deepspec\/templates\//g, to: `\`${PLUGIN_ROOT}/templates/` },
  {
    from: new RegExp(`/${COMMAND_PREFIX}\\.([a-z-]+)`, 'g'),
    to: `/${PLUGIN_NAME}:$1`,
  },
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
      'Do **not** run `npx deep-spec init` here: the plugin already provides the commands, and the CLI would install duplicate skills. The layout below is for reference.',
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

const apply = (
  contents: string,
  replacements: Replacement[],
  label: string
): string =>
  replacements.reduce((text, { from, to, required }) => {
    const found =
      typeof from === 'string' ? text.includes(from) : from.test(text);

    if (typeof from !== 'string') from.lastIndex = 0;

    if (required && !found)
      throw new Error(
        `Plugin build: expected text not found in ${label}: ${String(from)}`
      );

    return typeof from === 'string'
      ? text.replaceAll(from, to)
      : text.replace(from, to);
  }, contents);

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
            command: `node "${PLUGIN_ROOT}/scripts/session-start.mjs"`,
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
