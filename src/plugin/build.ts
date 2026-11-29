import type { BundledAsset } from '../types/core.js';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadAssets } from '../core/assets.js';
import { buildPluginFiles, PLUGIN_DIR } from './plugin-build.js';
import type { PluginMeta } from './plugin-build.js';

const PLUGIN_SCRIPTS_DIR = 'lib/plugin/scripts/';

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

export const readPluginScripts = async (
  packageRoot: URL
): Promise<BundledAsset[]> => {
  const dir = new URL(PLUGIN_SCRIPTS_DIR, packageRoot);
  const names = (await readdir(dir))
    .filter((name) => name.endsWith('.mjs'))
    .toSorted();

  return Promise.all(
    names.map(async (fileName) => ({
      fileName,
      contents: await readFile(new URL(fileName, dir), 'utf8'),
    }))
  );
};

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

  return files.length;
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const count = await writePlugin(new URL('../../', import.meta.url));

  process.stdout.write(`Claude Code plugin generated (${count} files).\n`);
}
