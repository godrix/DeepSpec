import type { BundledAsset } from '../types/core.js';
import { readdir, readFile } from 'node:fs/promises';

/** Compiled scripts shared by every bundled distribution (plugin, skill) */
export const DISTRIBUTION_SCRIPTS_DIR = 'lib/distribution/scripts/';

export const readScriptsIn = async (
  packageRoot: URL,
  relativeDir: string
): Promise<BundledAsset[]> => {
  const dir = new URL(relativeDir, packageRoot);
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

export const readDistributionScripts = (
  packageRoot: URL
): Promise<BundledAsset[]> =>
  readScriptsIn(packageRoot, DISTRIBUTION_SCRIPTS_DIR);
