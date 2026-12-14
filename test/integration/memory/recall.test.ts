import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it, strict } from 'poku';
import {
  parseMemory,
  readMemoryEntries,
} from '../../../src/core/memory-view.js';
import { recallFrom } from '../../../src/core/memory-recall.js';
import { recordMemory, upsertMemory } from '../../../src/core/memory-write.js';
import { recall } from '../../../src/hooks/recall/recall.js';

const NOW = new Date('2026-12-14T12:00:00Z');

const memoryFile = [
  '# DeepSpec Memory',
  '',
  '## Archived Tasks',
  '',
  '[2026-10-01] [auth-login]: Login with Google works. Ref: specs/archive/auth-login · Paths: src/auth, test/auth',
  '[2026-11-01] [billing-retry]: Webhook retries 3 times. Ref: specs/archive/billing-retry · Paths: src/billing/webhook.ts',
  '[2026-12-01] [old-style]: Dark mode toggle in settings. Ref: specs/archive/old-style',
  '[2026-12-02] [dropped]: [discarded] auth via magic link is out of scope. Ref: specs/archive/dropped · Paths: src/auth/magic.ts',
  '',
  '## Lessons',
  '',
  '- [auth-login] OAuth callback needs an absolute URL in production',
  '- [billing-retry] Stripe sends events out of order',
  '',
].join('\n');

const withWorkspace = async (
  run: (workspace: string) => Promise<void>
): Promise<void> => {
  const workspace = await mkdtemp(join(tmpdir(), 'deep-spec-recall-'));

  try {
    await mkdir(join(workspace, '.deepspec'), { recursive: true });
    await run(workspace);
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }
};

describe('parseMemory', () => {
  it('reads the optional Paths suffix and attaches lessons (AC-3, AC-5)', () => {
    const items = parseMemory(memoryFile);
    const auth = items.find((item) => item.slug === 'auth-login');
    const old = items.find((item) => item.slug === 'old-style');

    strict.deepStrictEqual(auth?.paths, ['src/auth', 'test/auth']);
    strict.deepStrictEqual(auth?.lessons, [
      'OAuth callback needs an absolute URL in production',
    ]);
    strict.strictEqual(auth?.summary, 'Login with Google works');
    strict.deepStrictEqual(old?.paths, []);
    strict.strictEqual(old?.summary, 'Dark mode toggle in settings');
  });
});

describe('recallFrom', () => {
  it('returns only entries whose paths overlap the query (AC-2)', () => {
    const result = recallFrom(parseMemory(memoryFile), {
      paths: ['src/billing/webhook.ts'],
      now: NOW,
    });

    strict.deepStrictEqual(
      result.entries.map((entry) => entry.slug),
      ['billing-retry']
    );
    strict.deepStrictEqual(result.entries[0].lessons, [
      'Stripe sends events out of order',
    ]);
    strict.strictEqual(result.entries[0].ref, 'specs/archive/billing-retry');
    strict.strictEqual(result.entries[0].ageDays, 43);
  });

  it('matches paths by prefix in both directions', () => {
    const below = recallFrom(parseMemory(memoryFile), {
      paths: ['src/auth/login.ts'],
      now: NOW,
    });
    const above = recallFrom(parseMemory(memoryFile), {
      paths: ['./src/billing/'],
      now: NOW,
    });

    strict.deepStrictEqual(
      below.entries.map((entry) => entry.slug),
      ['auth-login']
    );
    strict.deepStrictEqual(
      above.entries.map((entry) => entry.slug),
      ['billing-retry']
    );
    strict.strictEqual(
      recallFrom(parseMemory(memoryFile), { paths: ['src/authz'], now: NOW })
        .entries.length,
      0
    );
  });

  it('finds old lines without paths by keyword (AC-5)', () => {
    const result = recallFrom(parseMemory(memoryFile), {
      terms: ['DARK MODE'],
      now: NOW,
    });

    strict.deepStrictEqual(
      result.entries.map((entry) => entry.slug),
      ['old-style']
    );
  });

  it('ranks path matches before keyword-only matches, then recency', () => {
    const result = recallFrom(parseMemory(memoryFile), {
      paths: ['src/auth'],
      terms: ['stripe'],
      now: NOW,
    });

    strict.deepStrictEqual(
      result.entries.map((entry) => entry.slug),
      ['dropped', 'auth-login', 'billing-retry']
    );
    strict.strictEqual(result.entries[0].status, 'discarded');
  });

  it('never returns more than the limit and reports the total', () => {
    const many = Array.from(
      { length: 30 },
      (_, index) =>
        `[2026-01-${String((index % 28) + 1).padStart(2, '0')}] [t${index}]: Task ${index}. Ref: specs/archive/t${index} · Paths: src/shared`
    ).join('\n');
    const result = recallFrom(parseMemory(many), {
      paths: ['src/shared/util.ts'],
      now: NOW,
    });
    const limited = recallFrom(parseMemory(many), {
      paths: ['src/shared'],
      limit: 2,
      now: NOW,
    });

    strict.strictEqual(result.entries.length, 5);
    strict.strictEqual(result.total, 30);
    strict.strictEqual(limited.entries.length, 2);
  });

  it('says to ask instead of guessing when nothing matches (AC-6)', () => {
    const result = recallFrom(parseMemory(memoryFile), {
      paths: ['src/unknown'],
      now: NOW,
    });

    strict.deepStrictEqual(result.entries, []);
    strict.match(result.note, /nothing/i);
    strict.match(result.note, /ask the user/i);
  });

  it('labels found entries as hints to verify', () => {
    const result = recallFrom(parseMemory(memoryFile), {
      terms: ['webhook'],
      now: NOW,
    });

    strict.match(result.note, /verify/i);
  });
});

describe('recall hook', async () => {
  await it('reads memory.md from the project', () =>
    withWorkspace(async (workspace) => {
      await writeFile(join(workspace, '.deepspec/memory.md'), memoryFile);

      const output = JSON.parse(
        await recall(workspace, '{"paths":["src/billing"],"limit":1}')
      );

      strict.strictEqual(output.entries.length, 1);
      strict.strictEqual(output.entries[0].slug, 'billing-retry');
    }));

  await it('works when memory.md is missing', () =>
    withWorkspace(async (workspace) => {
      const output = JSON.parse(await recall(workspace, '{"terms":["x"]}'));

      strict.deepStrictEqual(output.entries, []);
    }));

  await it('rejects invalid input', () =>
    withWorkspace(async (workspace) => {
      for (const payload of [
        '{"paths":"src"}',
        '{"terms":[1]}',
        '{"limit":0}',
        '{"limit":"5"}',
      ])
        await strict.rejects(() => recall(workspace, payload), payload);
    }));
});

describe('memory writes for recall', async () => {
  const base = upsertMemory('', {
    slug: 'a',
    outcome: 'A done',
    date: '2026-12-01',
    paths: ['src/a.ts', 'src/b'],
    lessons: ['first lesson', 'second lesson'],
  }).contents;

  await it('writes the Paths suffix (AC-3)', () => {
    strict(
      base.includes(
        '[2026-12-01] [a]: A done. Ref: specs/archive/a · Paths: src/a.ts, src/b'
      )
    );
    strict.deepStrictEqual(parseMemory(base)[0].paths, ['src/a.ts', 'src/b']);
  });

  await it('keeps existing paths when a re-run gives none', () => {
    const rerun = upsertMemory(base, {
      slug: 'a',
      outcome: 'A done again',
      date: '2026-12-02',
    }).contents;

    strict.deepStrictEqual(parseMemory(rerun)[0].paths, ['src/a.ts', 'src/b']);
  });

  await it('forgets one lesson and keeps the outcome (AC-4)', () => {
    const result = upsertMemory(base, {
      slug: 'a',
      date: '2026-12-14',
      forget: ['FIRST lesson.'],
    });
    const item = parseMemory(result.contents)[0];

    strict.strictEqual(result.forgotten, 1);
    strict.deepStrictEqual(item.lessons, ['second lesson']);
    strict.strictEqual(item.summary, 'A done');
    strict.strictEqual(item.date, '2026-12-01');
  });

  await it('needs an outcome for a slug that is not indexed yet', () => {
    strict.throws(() =>
      upsertMemory(base, { slug: 'new', date: '2026-12-14', forget: ['x'] })
    );
  });

  await it('fills paths from tracking.json when the payload has none (AC-3)', () =>
    withWorkspace(async (workspace) => {
      await writeFile(
        join(workspace, '.deepspec/tracking.json'),
        JSON.stringify({
          name: 'deep-spec',
          entries: [{ name: 't', stage: 'active', paths: ['src/t.ts'] }],
        })
      );

      await recordMemory(workspace, {
        slug: 't',
        outcome: 'T done',
        date: '2026-12-14',
      });
      await recordMemory(workspace, {
        slug: 'u',
        outcome: 'U done',
        date: '2026-12-14',
        paths: ['src/u.ts'],
      });

      const entries = await readMemoryEntries(workspace);

      strict.deepStrictEqual(
        entries.map((entry) => [entry.slug, entry.paths]),
        [
          ['t', ['src/t.ts']],
          ['u', ['src/u.ts']],
        ]
      );
    }));
});
