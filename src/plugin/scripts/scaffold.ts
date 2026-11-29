import type {
  AgentProvider,
  BundledAsset,
  BundledAssets,
  TemplateKey,
} from '../../types/core.js';
import { readFile } from 'node:fs/promises';
import { cwd, env } from 'node:process';
import { runHook } from '../../cli/run-hook.js';
import { TEMPLATE_FILES } from '../../core/assets.js';
import { scaffold } from '../../core/scaffold.js';

const pluginRoot = new URL('../', import.meta.url);

/** Data-only provider: the plugin already ships commands and hooks */
const pluginProvider: AgentProvider = {
  key: 'claude-plugin',
  displayName: 'Claude Code plugin',
  buildCommands: () => [],
};

const readTemplate = async (relativePath: string): Promise<BundledAsset> => {
  const fileName = relativePath.slice(relativePath.lastIndexOf('/') + 1);

  return {
    fileName,
    contents: await readFile(new URL(`templates/${fileName}`, pluginRoot), 'utf8'),
  };
};

/**
 * Creates `.deepspec/` (AGENTS.md, memory.md, INDEX.md, tracking.json,
 * manifest.json, specs/, templates/) without overwriting anything.
 *
 * @example node ${CLAUDE_PLUGIN_ROOT}/scripts/scaffold.mjs
 */
await runHook(import.meta.url, async () => {
  const keys = Object.keys(TEMPLATE_FILES) as TemplateKey[];
  const templates = Object.fromEntries(
    await Promise.all(
      keys.map(async (key) => [key, await readTemplate(TEMPLATE_FILES[key])])
    )
  ) as Record<TemplateKey, BundledAsset>;
  const manifest: { version?: string } = JSON.parse(
    await readFile(new URL('.claude-plugin/plugin.json', pluginRoot), 'utf8')
  );
  const assets = {
    commands: {},
    templates,
    hooks: [],
    orchestrator: { fileName: 'SKILL.md', contents: '' },
  } as unknown as BundledAssets;

  const result = await scaffold({
    targetDir: env.CLAUDE_PROJECT_DIR ?? cwd(),
    provider: pluginProvider,
    assets,
    version: manifest.version ?? '0.0.0',
    now: new Date(),
  });

  return `${JSON.stringify(
    { created: result.created, skipped: result.skipped },
    null,
    2
  )}\n`;
});
