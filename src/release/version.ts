import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const FRONTMATTER_VERSION = /^(---\n[\s\S]*?^version:\s*)(\S+)$/m;

const readJson = async (path: string): Promise<Record<string, any>> =>
  JSON.parse(await readFile(path, 'utf8'));

const writeJson = (path: string, value: unknown): Promise<void> =>
  writeFile(path, `${JSON.stringify(value, null, 2)}\n`);

/** `package.json` is the source of the version */
export const readVersion = async (root: string): Promise<string> =>
  (await readJson(join(root, 'package.json'))).version;

/** Writes the version to package.json, the package-lock.json root and the spec/SKILL.md frontmatter */
export const writeVersion = async (
  root: string,
  version: string
): Promise<void> => {
  const pkgPath = join(root, 'package.json');
  const lockPath = join(root, 'package-lock.json');
  const skillPath = join(root, 'spec/SKILL.md');

  const pkg = await readJson(pkgPath);
  await writeJson(pkgPath, { ...pkg, version });

  const lock = await readJson(lockPath).catch(() => undefined);
  if (lock) {
    lock.version = version;
    if (lock.packages?.['']) lock.packages[''].version = version;
    await writeJson(lockPath, lock);
  }

  const skill = await readFile(skillPath, 'utf8').catch(() => undefined);
  if (skill !== undefined)
    await writeFile(
      skillPath,
      skill.replace(FRONTMATTER_VERSION, `$1${version}`)
    );
};
