import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import {
  mkdir,
  mkdtemp,
  readFile,
  realpath,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it, strict } from 'poku';
import {
  collectIndexEntries,
  renderIndex,
} from '../../../src/core/task-index.js';
import { loadTrackingMap } from '../../../src/core/tracking.js';
import { resolveWorkspace } from '../../../src/core/worktree.js';
import { formatTaskList, listTasks } from '../../../src/hooks/list/list.js';
import { track } from '../../../src/hooks/track/track.js';
import { validateTask } from '../../../src/hooks/validate/validate.js';
import { worktree } from '../../../src/hooks/worktree/worktree.js';

const git = (cwd: string, ...args: string[]): string =>
  execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();

const APPROACH = `# [A] APPROACH — Demo\n\n## Summary\n\nDemo task.\n\n## Execution Plan\n\n1. Step\n`;
const BUSINESS = `# [B] BUSINESS CONTEXT — Demo\n`;
const REPORT = (status: string) =>
  `# [C] COMPLETION REPORT — Demo\n\n**Status:** \`${status}\`\n**Started:** 2026-12-14\n`;

type Repo = { root: string; sandbox: string };

/** Temp git repo with a committed `.deepspec/` and one active task */
const withRepo = async (
  run: (repo: Repo) => Promise<void>,
  config?: Record<string, unknown>
): Promise<void> => {
  const sandbox = await realpath(
    await mkdtemp(join(tmpdir(), 'deep-spec-worktree-'))
  );
  const root = join(sandbox, 'app');

  try {
    await mkdir(join(root, '.deepspec/specs/active/demo'), { recursive: true });
    await writeFile(join(root, 'README.md'), 'base\n');
    await writeFile(
      join(root, '.deepspec/specs/active/demo/APPROACH.md'),
      APPROACH
    );
    await writeFile(
      join(root, '.deepspec/specs/active/demo/BUSINESS_CONTEXT.md'),
      BUSINESS
    );
    await writeFile(
      join(root, '.deepspec/specs/active/demo/COMPLETION_REPORT.md'),
      REPORT('[IN PROGRESS]')
    );

    if (config)
      await writeFile(
        join(root, '.deepspec/config.json'),
        JSON.stringify(config, null, 2)
      );

    git(root, 'init', '-q', '-b', 'main');
    git(root, 'config', 'user.email', 'test@example.com');
    git(root, 'config', 'user.name', 'Test');
    git(root, 'config', 'commit.gpgsign', 'false');
    git(root, 'add', '.');
    git(root, 'commit', '-q', '-m', 'init');

    await track(
      root,
      JSON.stringify({
        entries: [{ name: 'demo', stage: 'active', paths: ['src/a.ts'] }],
      })
    );
    await run({ root, sandbox });
  } finally {
    await rm(sandbox, { recursive: true, force: true });
  }
};

const ENABLED = { worktrees: { enabled: true } };

const open = async (cwd: string, slug = 'demo') =>
  JSON.parse(await worktree(cwd, JSON.stringify({ action: 'open', slug })));

const close = async (cwd: string, slug = 'demo') =>
  JSON.parse(await worktree(cwd, JSON.stringify({ action: 'close', slug })));

const commitIn = async (dir: string, file: string, contents: string) => {
  await writeFile(join(dir, file), contents);
  git(dir, 'add', file);
  git(dir, 'commit', '-q', '-m', `edit ${file}`);
};

describe('AC-1 — hooks find the spec root from a linked worktree', () => {
  it('resolves the main checkout when the worktree has no .deepspec/', async () => {
    await withRepo(async ({ root, sandbox }) => {
      const linked = join(sandbox, 'linked');

      git(root, 'worktree', 'add', '-q', '-b', 'side', linked);
      await rm(join(linked, '.deepspec'), { recursive: true, force: true });

      strict.strictEqual(await resolveWorkspace(linked), root);
    });
  });

  it('prefers the main checkout over a committed copy when the mode is on', async () => {
    await withRepo(async ({ root, sandbox }) => {
      const linked = join(sandbox, 'linked');

      git(root, 'worktree', 'add', '-q', '-b', 'side', linked);

      strict.strictEqual(await resolveWorkspace(linked), root);
    }, ENABLED);
  });

  it('keeps the local copy when the mode is off (today’s behavior)', async () => {
    await withRepo(async ({ root, sandbox }) => {
      const linked = join(sandbox, 'linked');

      git(root, 'worktree', 'add', '-q', '-b', 'side', linked);

      strict.strictEqual(await resolveWorkspace(linked), linked);
    });
  });

  it('returns the folder itself outside git', async () => {
    const dir = await realpath(
      await mkdtemp(join(tmpdir(), 'deep-spec-nogit-'))
    );

    try {
      strict.strictEqual(await resolveWorkspace(dir), dir);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

describe('AC-2 — tracking keeps the worktree fields', () => {
  it('keeps worktree/branch on later track calls and drops them on archive', async () => {
    await withRepo(async ({ root }) => {
      await track(
        root,
        JSON.stringify({
          entries: [
            {
              name: 'demo',
              stage: 'active',
              paths: ['src/a.ts'],
              worktree: '/tmp/wt/demo',
              branch: 'deepspec/demo',
              base: 'main',
            },
          ],
        })
      );
      await track(
        root,
        JSON.stringify({
          entries: [{ name: 'demo', stage: 'active', paths: ['src/b.ts'] }],
        })
      );

      const kept = (await loadTrackingMap(root)).entries[0];

      strict.strictEqual(kept.branch, 'deepspec/demo');
      strict.strictEqual(kept.worktree, '/tmp/wt/demo');
      strict.strictEqual(kept.base, 'main');
      strict.deepStrictEqual(kept.paths, ['src/b.ts']);

      await track(
        root,
        JSON.stringify({
          entries: [{ name: 'demo', stage: 'archive', paths: [] }],
        })
      );

      const archived = (await loadTrackingMap(root)).entries[0];

      strict.strictEqual(archived.branch, undefined);
      strict.strictEqual(archived.worktree, undefined);
    });
  });

  it('loads an old tracking.json without the new fields', async () => {
    await withRepo(async ({ root }) => {
      const entry = (await loadTrackingMap(root)).entries[0];

      strict.deepStrictEqual(Object.keys(entry).sort(), [
        'name',
        'paths',
        'stage',
      ]);
    });
  });
});

describe('AC-3 — approve opens an isolated worktree', () => {
  it('does nothing when the mode is off', async () => {
    await withRepo(async ({ root }) => {
      const result = await open(root);

      strict.strictEqual(result.enabled, false);
      strict.strictEqual(
        (await loadTrackingMap(root)).entries[0].worktree,
        undefined
      );
    });
  });

  it('creates ../<repo>-worktrees/<slug> on deepspec/<slug> from base', async () => {
    await withRepo(async ({ root, sandbox }) => {
      const result = await open(root);
      const expected = join(sandbox, 'app-worktrees', 'demo');

      strict.strictEqual(result.created, true);
      strict.strictEqual(result.worktree, expected);
      strict.strictEqual(result.branch, 'deepspec/demo');
      strict.strictEqual(result.base, 'main');
      strict.strictEqual(
        git(expected, 'branch', '--show-current'),
        'deepspec/demo'
      );

      const entry = (await loadTrackingMap(root)).entries[0];

      strict.strictEqual(entry.worktree, expected);
      strict.strictEqual(entry.branch, 'deepspec/demo');
    }, ENABLED);
  });

  it('is idempotent: a second open reuses the same worktree', async () => {
    await withRepo(async ({ root }) => {
      const first = await open(root);
      const second = await open(root);

      strict.strictEqual(second.created, false);
      strict.strictEqual(second.worktree, first.worktree);
    }, ENABLED);
  });

  it('reuses the current linked worktree when the session already runs in one', async () => {
    await withRepo(async ({ root, sandbox }) => {
      const linked = join(sandbox, 'orca-ws');

      git(root, 'worktree', 'add', '-q', '-b', 'feature/x', linked);

      const result = await open(linked);

      strict.strictEqual(result.reused, true);
      strict.strictEqual(result.worktree, linked);
      strict.strictEqual(result.branch, 'feature/x');
      strict.strictEqual(existsSync(join(sandbox, 'app-worktrees')), false);
      strict.strictEqual((await loadTrackingMap(root)).entries[0].reused, true);
    }, ENABLED);
  });
});

describe('AC-4 — complete joins the branch and cleans up', () => {
  it('merges --no-ff into base and removes worktree + branch', async () => {
    await withRepo(async ({ root }) => {
      const { worktree: dir } = await open(root);

      await commitIn(dir, 'feature.txt', 'done\n');

      const result = await close(root);

      strict.strictEqual(result.ok, true);
      strict.strictEqual(result.merged, true);
      strict.strictEqual(
        await readFile(join(root, 'feature.txt'), 'utf8'),
        'done\n'
      );
      strict.strictEqual(existsSync(dir), false);
      strict.strictEqual(git(root, 'branch', '--list', 'deepspec/demo'), '');
      strict.match(git(root, 'log', '-1', '--format=%s'), /deepspec\/demo/);
    }, ENABLED);
  });

  it('refuses when the worktree has uncommitted changes', async () => {
    await withRepo(async ({ root }) => {
      const { worktree: dir } = await open(root);

      await writeFile(join(dir, 'dirty.txt'), 'wip\n');

      const result = await close(root);

      strict.strictEqual(result.ok, false);
      strict.match(result.error, /uncommitted/);
      strict.strictEqual(existsSync(dir), true);
    }, ENABLED);
  });

  it('aborts on conflict, lists the files and keeps the worktree', async () => {
    await withRepo(async ({ root }) => {
      const { worktree: dir } = await open(root);

      await commitIn(dir, 'README.md', 'branch\n');
      await commitIn(root, 'README.md', 'main\n');

      const result = await close(root);

      strict.strictEqual(result.ok, false);
      strict.deepStrictEqual(result.conflicts, ['README.md']);
      strict.strictEqual(existsSync(dir), true);
      strict.strictEqual(
        git(root, 'status', '--porcelain', '--', 'README.md'),
        ''
      );
      strict.strictEqual(
        await readFile(join(root, 'README.md'), 'utf8'),
        'main\n'
      );
    }, ENABLED);
  });

  it('join: pr leaves the branch and returns the push/PR commands', async () => {
    await withRepo(
      async ({ root }) => {
        const { worktree: dir } = await open(root);

        await commitIn(dir, 'feature.txt', 'done\n');

        const result = await close(root);

        strict.strictEqual(result.ok, true);
        strict.strictEqual(result.join, 'pr');
        strict.strictEqual(result.merged, false);
        strict.ok(
          result.next.some((cmd: string) => cmd.includes('gh pr create'))
        );
        strict.strictEqual(existsSync(dir), true);
      },
      { worktrees: { enabled: true, join: 'pr' } }
    );
  });

  it('merges a reused worktree but never removes it', async () => {
    await withRepo(async ({ root, sandbox }) => {
      const linked = join(sandbox, 'orca-ws');

      git(root, 'worktree', 'add', '-q', '-b', 'feature/x', linked);
      await open(linked);
      await commitIn(linked, 'feature.txt', 'done\n');

      const result = await close(linked);

      strict.strictEqual(result.merged, true);
      strict.strictEqual(existsSync(linked), true);
      strict.notStrictEqual(git(root, 'branch', '--list', 'feature/x'), '');
    }, ENABLED);
  });

  it('skips tasks without a worktree', async () => {
    await withRepo(async ({ root }) => {
      const result = await close(root);

      strict.strictEqual(result.ok, true);
      strict.strictEqual(result.skipped, true);
    });
  });
});

describe('AC-5 — worktree is visible and stale paths are warned', () => {
  it('shows the branch in INDEX.md and list', async () => {
    await withRepo(async ({ root }) => {
      await open(root);

      const index = renderIndex(await collectIndexEntries(root));
      const list = formatTaskList(await listTasks(root));

      strict.match(index, /`⎇ deepspec\/demo`/);
      strict.match(list, /demo \[IN PROGRESS\] ⎇ deepspec\/demo/);
    }, ENABLED);
  });

  it('warns when the tracked worktree path no longer exists', async () => {
    await withRepo(async ({ root }) => {
      await track(
        root,
        JSON.stringify({
          entries: [
            {
              name: 'demo',
              stage: 'active',
              paths: [],
              worktree: join(root, 'gone'),
              branch: 'deepspec/demo',
            },
          ],
        })
      );

      const result = await validateTask(root, 'demo');

      strict.ok(
        result.warnings.some((line) => /worktree .*does not exist/.test(line))
      );
    });
  });
});
