import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it, strict } from 'poku';
import { readVersion, writeVersion } from '../../../src/release/version.js';

const SKILL = `---\nname: deep-spec\nversion: 5.2.0\ndescription: x\n---\n\n# Body\n\nversion: 5.2.0 stays in prose\n`;

await describe('AC-4: version written in every source', async () => {
  const root = await mkdtemp(join(tmpdir(), 'deep-spec-version-'));

  try {
    await mkdir(join(root, 'spec'));
    await writeFile(
      join(root, 'package.json'),
      `${JSON.stringify({ name: 'deep-spec', version: '5.2.0' }, null, 2)}\n`
    );
    await writeFile(
      join(root, 'package-lock.json'),
      `${JSON.stringify(
        {
          name: 'deep-spec',
          version: '5.2.0',
          packages: {
            '': { name: 'deep-spec', version: '5.2.0' },
            'node_modules/x': { version: '5.2.0' },
          },
        },
        null,
        2
      )}\n`
    );
    await writeFile(join(root, 'spec/SKILL.md'), SKILL);

    strict.strictEqual(await readVersion(root), '5.2.0');

    await writeVersion(root, '5.3.0');

    const pkg = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
    const lock = JSON.parse(
      await readFile(join(root, 'package-lock.json'), 'utf8')
    );
    const skill = await readFile(join(root, 'spec/SKILL.md'), 'utf8');

    await it('updates package.json', () =>
      strict.strictEqual(pkg.version, '5.3.0'));

    await it('updates the lockfile root only', () => {
      strict.strictEqual(lock.version, '5.3.0');
      strict.strictEqual(lock.packages[''].version, '5.3.0');
      strict.strictEqual(lock.packages['node_modules/x'].version, '5.2.0');
    });

    await it('updates the SKILL.md frontmatter only', () => {
      strict.ok(skill.includes('---\nname: deep-spec\nversion: 5.3.0\n'));
      strict.ok(skill.includes('version: 5.2.0 stays in prose'));
    });

    await it('reads the new version back', async () =>
      strict.strictEqual(await readVersion(root), '5.3.0'));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
