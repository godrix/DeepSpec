import { spawnSync, execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, strict } from 'poku';
import { runRelease } from '../../../src/release/release.js';
import { packageRoot } from '../spec/__utils__.js';

const root = fileURLToPath(packageRoot);
const tsx = join(root, 'node_modules/.bin/tsx');
const script = join(root, 'scripts/release.ts');

const git = (cwd: string, ...args: string[]): string =>
  execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();

const MEMORY = `# DeepSpec Memory\n\n## Archived Tasks\n\n[2026-12-10] [new-task]: Adds a thing. Ref: specs/archive/new-task\n`;
const CHANGELOG = `# Changelog\n\n## [Unreleased]\n\n### Added\n\n- Note.\n\n## [1.0.0] — 2026-12-01\n\n- First.\n`;

/** Temp git repo on `main` with memory, changelog and version sources committed */
const withRepo = async (run: (dir: string) => Promise<void>) => {
  const dir = await mkdtemp(join(tmpdir(), 'deep-spec-release-'));

  try {
    await mkdir(join(dir, '.deepspec'));
    await mkdir(join(dir, 'deep-spec'));
    await mkdir(join(dir, 'spec'));
    await writeFile(join(dir, '.deepspec/memory.md'), MEMORY);
    await writeFile(join(dir, 'deep-spec/CHANGELOG.md'), CHANGELOG);
    await writeFile(
      join(dir, 'package.json'),
      `${JSON.stringify({ name: 'demo', version: '1.0.0' }, null, 2)}\n`
    );
    await writeFile(
      join(dir, 'spec/SKILL.md'),
      '---\nname: demo\nversion: 1.0.0\n---\n'
    );
    git(dir, 'init', '-q', '-b', 'main');
    git(dir, 'config', 'user.email', 'test@example.com');
    git(dir, 'config', 'user.name', 'Test');
    git(dir, 'add', '-A');
    git(dir, 'commit', '-q', '-m', 'init');
    await run(dir);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
};

const cli = (cwd: string, ...args: string[]) =>
  spawnSync(tsx, [script, ...args], { cwd, encoding: 'utf8' });

await describe('AC-5: check and dry-run modes', async () => {
  await withRepo(async (dir) => {
    const check = cli(dir, '--check');

    await it('--check fails and names the pending slugs', () => {
      strict.strictEqual(check.status, 1, check.stderr);
      strict.ok(check.stderr.includes('new-task'), check.stderr);
    });

    const dry = cli(dir, '--dry-run');

    await it('--dry-run prints the next version and section', () => {
      strict.strictEqual(dry.status, 0, dry.stderr);
      strict.ok(dry.stdout.includes('1.1.0'), dry.stdout);
      strict.ok(dry.stdout.includes('- **new-task** — Adds a thing.'));
    });

    await it('--dry-run writes nothing', () =>
      strict.strictEqual(git(dir, 'status', '--porcelain'), ''));

    const major = cli(dir, '--dry-run', '--bump', 'major');

    await it('--bump overrides the default minor', () =>
      strict.ok(major.stdout.includes('2.0.0'), major.stdout));
  });
});

await describe('AC-4 / AC-5: real release', async () => {
  await withRepo(async (dir) => {
    let built = 0;
    const result = await runRelease({
      root: dir,
      bump: 'minor',
      date: '2026-12-14',
      build: () => {
        built += 1;
      },
    });

    await it('releases the pending slugs as the next minor', () => {
      strict.strictEqual(result.version, '1.1.0');
      strict.deepStrictEqual(result.slugs, ['new-task']);
      strict.strictEqual(built, 1);
    });

    await it('writes changelog and versions, then commits and tags', async () => {
      const changelog = await readFile(
        join(dir, 'deep-spec/CHANGELOG.md'),
        'utf8'
      );

      strict.ok(changelog.includes('## [1.1.0] — 2026-12-14'));
      strict.ok(
        (await readFile(join(dir, 'spec/SKILL.md'), 'utf8')).includes(
          'version: 1.1.0'
        )
      );
      strict.strictEqual(
        git(dir, 'log', '-1', '--format=%s'),
        'chore(release): 1.1.0'
      );
      strict.strictEqual(git(dir, 'tag', '--list'), 'v1.1.0');
      strict.strictEqual(git(dir, 'status', '--porcelain'), '');
    });

    const check = cli(dir, '--check');

    await it('--check passes once everything is released', () =>
      strict.strictEqual(check.status, 0, check.stderr));

    await it('refuses when there is nothing to release', async () => {
      await strict.rejects(
        runRelease({ root: dir, bump: 'minor', build: () => {} }),
        /nothing to release/i
      );
    });
  });
});

await describe('AC-5: release guards', async () => {
  await withRepo(async (dir) => {
    await writeFile(join(dir, 'README.md'), 'dirty\n');

    await it('refuses on a dirty tree', async () => {
      await strict.rejects(
        runRelease({ root: dir, bump: 'minor', build: () => {} }),
        /uncommitted/i
      );
    });

    await rm(join(dir, 'README.md'));
    git(dir, 'checkout', '-q', '-b', 'feature');

    await it('refuses outside main', async () => {
      await strict.rejects(
        runRelease({ root: dir, bump: 'minor', build: () => {} }),
        /main/
      );
    });
  });
});
