import { execFileSync, spawnSync } from 'node:child_process';
import {
  mkdir,
  mkdtemp,
  realpath,
  rm,
  symlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, strict } from 'poku';
import { packageRoot } from '../spec/__utils__.js';

const root = fileURLToPath(packageRoot);

const git = (cwd: string, ...args: string[]): string =>
  execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();

const push = (cwd: string, ...args: string[]) =>
  spawnSync('git', ['push', '-q', ...args], { cwd, encoding: 'utf8' });

const MEMORY = `# DeepSpec Memory\n\n## Archived Tasks\n\n[2026-12-10] [new-task]: Adds a thing. Ref: specs/archive/new-task\n`;

await describe('AC-6: pre-push gates main', async () => {
  const sandbox = await realpath(
    await mkdtemp(join(tmpdir(), 'deep-spec-prepush-'))
  );
  const remote = join(sandbox, 'remote.git');
  const dir = join(sandbox, 'app');

  try {
    git(sandbox, 'init', '-q', '--bare', remote);
    await mkdir(join(dir, '.deepspec'), { recursive: true });
    await mkdir(join(dir, 'deep-spec'));
    for (const link of ['scripts', 'src', 'node_modules', '.githooks'])
      await symlink(join(root, link), join(dir, link));
    await writeFile(
      join(dir, '.gitignore'),
      `${['scripts', 'src', 'node_modules', '.githooks'].join('\n')}\n`
    );
    await writeFile(join(dir, '.deepspec/memory.md'), MEMORY);
    await writeFile(join(dir, 'deep-spec/CHANGELOG.md'), '# Changelog\n');
    git(dir, 'init', '-q', '-b', 'main');
    git(dir, 'config', 'user.email', 'test@example.com');
    git(dir, 'config', 'user.name', 'Test');
    git(dir, 'config', 'core.hooksPath', '.githooks');
    git(dir, 'remote', 'add', 'origin', remote);
    git(dir, 'add', '-A');
    git(dir, 'commit', '-q', '-m', 'init');

    const feature = push(dir, 'origin', 'main:refs/heads/feature');

    await it('lets a push to another branch through', () =>
      strict.strictEqual(feature.status, 0, feature.stderr));

    const blocked = push(dir, 'origin', 'main');

    await it('rejects a push to main with unreleased tasks', () => {
      strict.notStrictEqual(blocked.status, 0);
      strict.ok(blocked.stderr.includes('new-task'), blocked.stderr);
      strict.ok(blocked.stderr.includes('npm run release'), blocked.stderr);
    });

    await writeFile(
      join(dir, 'deep-spec/CHANGELOG.md'),
      '# Changelog\n\n## [1.1.0] — 2026-12-14\n\n### Tasks\n\n- **new-task** — Adds a thing.\n'
    );
    git(dir, 'commit', '-q', '-am', 'chore(release): 1.1.0');

    const released = push(dir, 'origin', 'main');

    await it('lets the push to main through once released', () =>
      strict.strictEqual(released.status, 0, released.stderr));
  } finally {
    await rm(sandbox, { recursive: true, force: true });
  }
});
