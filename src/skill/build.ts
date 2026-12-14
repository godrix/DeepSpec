import { chmod, mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadAssets } from '../core/assets.js';
import { readDistributionScripts } from '../distribution/scripts.js';
import {
  buildSkillFiles,
  GENERATED_ENTRIES,
  SKILL_DIR,
} from './skill-build.js';

/** Regenerates the standalone skill in `deep-spec/` from `spec/`, keeping hand-written files */
export const writeSkill = async (packageRoot: URL): Promise<number> => {
  const [assets, scripts] = await Promise.all([
    loadAssets(packageRoot),
    readDistributionScripts(packageRoot),
  ]);
  const files = buildSkillFiles(assets, scripts);

  await Promise.all(
    GENERATED_ENTRIES.map((entry) =>
      rm(new URL(`${SKILL_DIR}/${entry}`, packageRoot), {
        recursive: true,
        force: true,
      })
    )
  );

  for (const file of files) {
    const path = fileURLToPath(new URL(file.relativePath, packageRoot));

    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, file.contents, 'utf8');

    if (path.endsWith('.mjs')) await chmod(path, 0o755);
  }

  return files.length;
};

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const count = await writeSkill(new URL('../../', import.meta.url));

  process.stdout.write(`Standalone skill generated (${count} files).\n`);
}
