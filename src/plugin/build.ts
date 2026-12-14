import type { BundledAsset } from '../types/core.js';
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadAssets } from '../core/assets.js';
import {
  readDistributionScripts,
  readScriptsIn,
} from '../distribution/scripts.js';
import { buildPluginFiles, PLUGIN_DIR } from './plugin-build.js';
import type { PluginMeta } from './plugin-build.js';

const PLUGIN_SCRIPTS_DIR = 'lib/plugin/scripts/';
/** Square PNG the validator and plugin directory pick up from `.claude-plugin/icon.png` */
const ICON_SOURCE = '.github/assets/deepspec-icon-question.png';
export const ICON_TARGET = `${PLUGIN_DIR}/.claude-plugin/icon.png`;

type PackageJson = {
  version: string;
  description: string;
  homepage: string;
  license: string;
  repository: { url: string };
  author: string;
};

export const readPluginMeta = async (packageRoot: URL): Promise<PluginMeta> => {
  const pkg: PackageJson = JSON.parse(
    await readFile(new URL('package.json', packageRoot), 'utf8')
  );

  return {
    version: pkg.version,
    description: pkg.description,
    homepage: pkg.homepage,
    repository: pkg.repository.url.replace(/^git\+/, '').replace(/\.git$/, ''),
    license: pkg.license,
    author: 'godrix',
  };
};

/** Plugin-only scripts (SessionStart) plus the shared ones (scaffold) */
export const readPluginScripts = async (
  packageRoot: URL
): Promise<BundledAsset[]> =>
  (
    await Promise.all([
      readScriptsIn(packageRoot, PLUGIN_SCRIPTS_DIR),
      readDistributionScripts(packageRoot),
    ])
  )
    .flat()
    .toSorted((a, b) => a.fileName.localeCompare(b.fileName));

/** Regenerates `plugin/` and `.claude-plugin/marketplace.json` from `spec/` */
export const writePlugin = async (packageRoot: URL): Promise<number> => {
  const [assets, scripts, meta] = await Promise.all([
    loadAssets(packageRoot),
    readPluginScripts(packageRoot),
    readPluginMeta(packageRoot),
  ]);
  const files = buildPluginFiles(assets, scripts, meta);

  await rm(new URL(`${PLUGIN_DIR}/`, packageRoot), {
    recursive: true,
    force: true,
  });

  for (const file of files) {
    const path = fileURLToPath(new URL(file.relativePath, packageRoot));

    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, file.contents, 'utf8');
  }

  await copyFile(
    new URL(ICON_SOURCE, packageRoot),
    new URL(ICON_TARGET, packageRoot)
  );

  return files.length + 1;
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const count = await writePlugin(new URL('../../', import.meta.url));

  process.stdout.write(`Claude Code plugin generated (${count} files).\n`);
}
