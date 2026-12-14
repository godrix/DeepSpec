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

/** The folder that holds `scripts/` and `templates/`: a plugin or a standalone skill */
const bundleRoot = new URL('../', import.meta.url);

const readOptional = async (path: string): Promise<string | undefined> => {
  try {
    return await readFile(new URL(path, bundleRoot), 'utf8');
  } catch {
    return undefined;
  }
};

/** Plugin bundles carry `.claude-plugin/plugin.json`; skills carry `SKILL.md` */
const detectBundle = async (): Promise<{ key: string; version: string }> => {
  const plugin = await readOptional('.claude-plugin/plugin.json');

  if (plugin) {
    const manifest: { version?: string } = JSON.parse(plugin);

    return { key: 'claude-plugin', version: manifest.version ?? '0.0.0' };
  }

  const skill = await readOptional('SKILL.md');
  const version = skill?.match(/^version:\s*(\S+)\s*$/m)?.[1];

  return { key: 'skill', version: version ?? '0.0.0' };
};

/** Data-only provider: the bundle already ships commands and hooks */
const bundleProvider = (key: string): AgentProvider => ({
  key,
  displayName: key === 'skill' ? 'Standalone skill' : 'Claude Code plugin',
  buildCommands: () => [],
});

const readTemplate = async (relativePath: string): Promise<BundledAsset> => {
  const fileName = relativePath.slice(relativePath.lastIndexOf('/') + 1);

  return {
    fileName,
    contents: await readFile(
      new URL(`templates/${fileName}`, bundleRoot),
      'utf8'
    ),
  };
};

/**
 * Creates `.deepspec/` (AGENTS.md, memory.md, INDEX.md, tracking.json,
 * manifest.json, specs/, templates/) without overwriting anything.
 * Works from any bundle that ships `scripts/` next to `templates/`.
 *
 * @example node ${CLAUDE_PLUGIN_ROOT}/scripts/scaffold.mjs
 * @example node <skill-dir>/scripts/scaffold.mjs
 */
await runHook(import.meta.url, async () => {
  const keys = Object.keys(TEMPLATE_FILES) as TemplateKey[];
  const templates = Object.fromEntries(
    await Promise.all(
      keys.map(async (key) => [key, await readTemplate(TEMPLATE_FILES[key])])
    )
  ) as Record<TemplateKey, BundledAsset>;
  const bundle = await detectBundle();
  const assets = {
    commands: {},
    templates,
    hooks: [],
    orchestrator: { fileName: 'SKILL.md', contents: '' },
  } as unknown as BundledAssets;

  const result = await scaffold({
    targetDir: env.CLAUDE_PROJECT_DIR ?? cwd(),
    provider: bundleProvider(bundle.key),
    assets,
    version: bundle.version,
    now: new Date(),
  });

  return `${JSON.stringify(
    { created: result.created, skipped: result.skipped },
    null,
    2
  )}\n`;
});
