import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it, strict } from 'poku';
import { parseMemoryLine } from '../../../src/core/memory-view.js';
import {
  formatOutcomeLine,
  parseMemoryPayload,
  upsertMemory,
} from '../../../src/core/memory-write.js';
import { memory } from '../../../src/hooks/memory/memory.js';

const template = await readFile(
  new URL('../../../spec/templates/memory.template.md', import.meta.url),
  'utf8'
);

const record = (slug: string, outcome: string, lessons?: string[]) => ({
  slug,
  outcome,
  date: '2026-12-14',
  lessons,
});

const entries = (contents: string) =>
  contents
    .split('\n')
    .map(parseMemoryLine)
    .filter((entry) => entry !== undefined);

describe('parseMemoryLine', () => {
  it('parses a completed outcome line', () => {
    strict.deepStrictEqual(
      parseMemoryLine(
        '[2026-12-14] [login]: Login with Google works. Ref: specs/archive/login'
      ),
      {
        date: '2026-12-14',
        slug: 'login',
        summary: 'Login with Google works',
        discarded: false,
        paths: [],
      }
    );
  });

  it('parses a discarded line and falls back when the reason is empty', () => {
    strict.strictEqual(
      parseMemoryLine('[2026-12-14] [x]: [discarded] out of scope. Ref: a')
        ?.summary,
      'out of scope'
    );
    strict.deepStrictEqual(
      parseMemoryLine('[2026-12-14] [x]: [DISCARDED]')?.summary,
      'Discarded draft'
    );
  });

  it('keeps dots inside the summary and accepts lines without Ref', () => {
    strict.strictEqual(
      parseMemoryLine('[2026-12-14] [v]: Ships v1.2.3 to npm. Ref: x')?.summary,
      'Ships v1.2.3 to npm'
    );
    strict.strictEqual(
      parseMemoryLine('  [2026-12-14] [v]: no ref here')?.summary,
      'no ref here'
    );
  });

  it('rejects malformed lines', () => {
    for (const line of [
      '[YYYY-MM-DD] [slug]: one-line outcome summary. Ref: specs/archive/[slug]',
      '2026-12-14 [x]: missing brackets',
      '[2026-12-14] x: missing slug brackets',
      '[2026-12-14] [x] missing colon',
      '- [x] a lesson',
      '',
    ])
      strict.strictEqual(parseMemoryLine(line), undefined, line);
  });
});

describe('upsertMemory', () => {
  it('writes a line the parser reads back', () => {
    const result = upsertMemory(template, record('login', 'Login works.'));
    const parsed = entries(result.contents);

    strict.strictEqual(parsed.length, 1);
    strict.strictEqual(parsed[0].slug, 'login');
    strict.strictEqual(parsed[0].summary, 'Login works');
    strict.strictEqual(result.replaced, false);
    strict(result.contents.includes('. Ref: specs/archive/login'));
  });

  it('keeps outcome lines grouped under Archived Tasks', () => {
    const first = upsertMemory(template, record('a', 'A done')).contents;
    const second = upsertMemory(first, record('b', 'B done')).contents;
    const archived = second.indexOf('## Archived Tasks');
    const lessons = second.indexOf('## Lessons');
    const a = second.indexOf('[a]:');
    const b = second.indexOf('[b]:');

    strict(archived < a && a < b && b < lessons);
    strict(second.includes('Ref: specs/archive/a\n[2026-12-14] [b]'));
  });

  it('replaces the line of an already indexed slug', () => {
    const first = upsertMemory(template, record('a', 'old')).contents;
    const result = upsertMemory(first, record('a', 'new'));

    strict.strictEqual(result.replaced, true);
    strict.deepStrictEqual(
      entries(result.contents).map((entry) => entry.summary),
      ['new']
    );
  });

  it('replaces lessons for the slug instead of duplicating them', () => {
    const first = upsertMemory(
      template,
      record('a', 'A', ['- [a] old lesson', 'second.'])
    ).contents;
    const result = upsertMemory(first, record('a', 'A', ['fresh lesson']));
    const lessonLines = result.contents
      .split('\n')
      .filter((line) => line.startsWith('- [a] '));

    strict.deepStrictEqual(lessonLines, ['- [a] fresh lesson']);
    strict(
      result.contents.indexOf('- [a]') > result.contents.indexOf('## Lessons')
    );
  });

  it('keeps existing lessons when none are given', () => {
    const first = upsertMemory(
      template,
      record('a', 'A', ['keep me'])
    ).contents;
    const result = upsertMemory(first, record('a', 'A again'));

    strict(result.contents.includes('- [a] keep me'));
    strict.strictEqual(result.lessons, 0);
  });

  it('leaves the template comments untouched', () => {
    const result = upsertMemory(template, record('slug', 'S', ['L'])).contents;

    strict(result.includes('  - [slug] lesson'));
    strict(
      result.includes(
        '[YYYY-MM-DD] [slug]: one-line outcome summary. Ref: specs/archive/[slug]'
      )
    );
  });

  it('is idempotent', () => {
    const once = upsertMemory(template, record('a', 'A', ['L'])).contents;
    const twice = upsertMemory(once, record('a', 'A', ['L'])).contents;

    strict.strictEqual(twice, once);
  });

  it('creates the skeleton for an empty or headless file', () => {
    const empty = upsertMemory('', record('a', 'A', ['L'])).contents;

    strict(empty.startsWith('# DeepSpec Memory'));
    strict(empty.indexOf('[a]:') < empty.indexOf('## Lessons'));
    strict(empty.trimEnd().endsWith('- [a] L'));

    const headless = upsertMemory(
      '# Notes\n\nfree text\n',
      record('a', 'A')
    ).contents;

    strict(headless.includes('free text'));
    strict(headless.includes('## Archived Tasks'));
    strict.strictEqual(entries(headless).length, 1);
  });

  it('formats discarded outcomes', () => {
    strict.strictEqual(
      formatOutcomeLine({
        ...record('x', '  out   of scope. '),
        discarded: true,
      }),
      '[2026-12-14] [x]: [discarded] out of scope. Ref: specs/archive/x'
    );
  });
});

describe('parseMemoryPayload', () => {
  it('fills the date and normalizes flags', () => {
    const parsed = parseMemoryPayload('{"slug":"a","outcome":"A"}');

    strict.match(parsed.date, /^\d{4}-\d{2}-\d{2}$/);
    strict.strictEqual(parsed.discarded, false);
  });

  it('rejects invalid input', () => {
    for (const payload of [
      '{"outcome":"A"}',
      '{"slug":"has space","outcome":"A"}',
      '{"slug":"a]b","outcome":"A"}',
      '{"slug":"a","outcome":"  "}',
      '{"slug":"a","outcome":"A","date":"14/12/2026"}',
      '{"slug":"a","outcome":"A","lessons":"not a list"}',
    ])
      strict.throws(() => parseMemoryPayload(payload), payload);
  });
});

describe('memory hook', async () => {
  await it('writes memory.md and refreshes INDEX.md', async () => {
    const workspace = await mkdtemp(join(tmpdir(), 'deep-spec-memory-'));

    try {
      const output = JSON.parse(
        await memory(
          workspace,
          '{"slug":"a","outcome":"A done","lessons":["L"]}'
        )
      );
      const saved = await readFile(
        join(workspace, '.deepspec/memory.md'),
        'utf8'
      );
      const index = await readFile(
        join(workspace, '.deepspec/INDEX.md'),
        'utf8'
      );

      strict.strictEqual(output.lessons, 1);
      strict.strictEqual(entries(saved)[0]?.summary, 'A done');
      strict(index.startsWith('# DeepSpec Index'));
    } finally {
      await rm(workspace, { recursive: true, force: true });
    }
  });
});
