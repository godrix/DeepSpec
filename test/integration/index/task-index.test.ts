import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it, strict } from 'poku';
import {
  collectIndexEntries,
  countOpenQuestions,
  renderIndex,
} from '../../../src/core/task-index.js';
import { validateTask } from '../../../src/hooks/validate/validate.js';

const withWorkspace = async (
  run: (workspace: string) => Promise<void>
): Promise<void> => {
  const workspace = await mkdtemp(join(tmpdir(), 'deep-spec-index-'));

  try {
    await mkdir(join(workspace, '.deepspec/specs'), { recursive: true });
    await run(workspace);
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }
};

const writeTask = async (
  workspace: string,
  stageFolder: string,
  slug: string,
  files: Record<string, string>
): Promise<void> => {
  const dir = join(workspace, '.deepspec/specs', stageFolder, slug);

  await mkdir(dir, { recursive: true });
  await Promise.all(
    Object.entries(files).map(([name, contents]) =>
      writeFile(join(dir, name), contents, 'utf8')
    )
  );
};

const approach = (title: string, summary: string) =>
  `# [A] APPROACH — ${title}\n\n## Summary\n\n${summary}\n\n## Execution Plan\n\n1. Step\n`;

const report = (status: string, extra = '') =>
  `# [C] COMPLETION REPORT\n\n**Status:** \`${status}\`\n**Started:** 2026-11-01\n${extra}`;

const entryOf = async (workspace: string, slug: string) =>
  (await collectIndexEntries(workspace)).find((entry) => entry.slug === slug);

describe('countOpenQuestions', () => {
  it('is case-insensitive and needs a whole word', () => {
    strict.strictEqual(
      countOpenQuestions(
        '**Status:** OPEN\n**Status:** opened\n**Status:**open\n'
      ),
      2
    );
    strict.strictEqual(countOpenQuestions(''), 0);
  });
});

describe('collectIndexEntries', async () => {
  await it('reads title, summary, status and dates', () =>
    withWorkspace(async (workspace) => {
      await writeTask(workspace, 'drafts', 'a', {
        'APPROACH.md': approach(
          'Alpha',
          '> hint\n<!-- comment -->\nReal summary.'
        ),
        'COMPLETION_REPORT.md': report('[PENDING]'),
      });

      const entry = await entryOf(workspace, 'a');

      strict.strictEqual(entry?.title, 'Alpha');
      strict.strictEqual(entry?.summary, 'Real summary.');
      strict.strictEqual(entry?.status, '[PENDING]');
      strict.strictEqual(entry?.started, '2026-11-01');
    }));

  await it('ignores template placeholders and invalid dates', () =>
    withWorkspace(async (workspace) => {
      await writeTask(workspace, 'drafts', 'b', {
        'APPROACH.md': approach(
          '[name]',
          'One paragraph describing the technical solution and more'
        ),
        'COMPLETION_REPORT.md':
          '# [C]\n\n**Status:** `[PENDING]`\n**Started:** YYYY-MM-DD\n',
      });

      const entry = await entryOf(workspace, 'b');

      strict.strictEqual(entry?.title, 'b');
      strict.strictEqual(entry?.summary, '');
      strict.strictEqual(entry?.started, undefined);
    }));

  await it('clips long summaries and escapes table pipes', () =>
    withWorkspace(async (workspace) => {
      await writeTask(workspace, 'drafts', 'c', {
        'APPROACH.md': approach('C', `a | b ${'x'.repeat(200)}`),
      });

      const summary = (await entryOf(workspace, 'c'))?.summary ?? '';

      strict.strictEqual(summary.length, 140);
      strict(summary.endsWith('…'));
      strict(summary.startsWith('a \\| b'));
    }));

  await it('prefers the memory.md outcome for archived tasks', () =>
    withWorkspace(async (workspace) => {
      await writeTask(workspace, 'archive', 'd', {
        'APPROACH.md': approach('D', 'Planned summary.'),
        'COMPLETION_REPORT.md': report('[DONE]'),
      });
      await writeTask(workspace, 'active', 'e', {
        'APPROACH.md': approach('E', 'Active summary.'),
      });
      await writeFile(
        join(workspace, '.deepspec/memory.md'),
        '## Archived Tasks\n\n[2026-12-01] [d]: Delivered outcome. Ref: x\n[2026-12-01] [e]: ignored. Ref: x\n',
        'utf8'
      );

      const archived = await entryOf(workspace, 'd');
      const active = await entryOf(workspace, 'e');

      strict.strictEqual(archived?.summary, 'Delivered outcome');
      strict.strictEqual(archived?.completed, '2026-12-01');
      strict.strictEqual(active?.summary, 'Active summary.');
    }));
});

describe('renderIndex', () => {
  it('sorts tasks into sections and is deterministic', () => {
    const contents = renderIndex([
      {
        slug: 'r',
        stage: 'active',
        status: '[IN REVIEW]',
        title: 'r',
        summary: 'Rev',
        openQuestions: 2,
      },
      {
        slug: 'p',
        stage: 'active',
        status: '[IN PROGRESS]',
        title: 'P title',
        summary: '',
        openQuestions: 0,
      },
      {
        slug: 'z',
        stage: 'archive',
        status: '[DONE]',
        title: 'z',
        summary: '',
        openQuestions: 0,
        completed: '2026-12-01',
      },
    ]);

    strict.strictEqual(
      contents,
      renderIndex([
        {
          slug: 'r',
          stage: 'active',
          status: '[IN REVIEW]',
          title: 'r',
          summary: 'Rev',
          openQuestions: 2,
        },
        {
          slug: 'p',
          stage: 'active',
          status: '[IN PROGRESS]',
          title: 'P title',
          summary: '',
          openQuestions: 0,
        },
        {
          slug: 'z',
          stage: 'archive',
          status: '[DONE]',
          title: 'z',
          summary: '',
          openQuestions: 0,
          completed: '2026-12-01',
        },
      ])
    );
    strict(contents.includes('## In review — awaiting user approval (1)'));
    strict(
      contents.includes(
        '| [r](specs/active/r/) | `[IN REVIEW]` | 2 | — | Rev |'
      )
    );
    strict(contents.includes('## Active (1)'));
    strict(
      contents.includes(
        '| [p](specs/active/p/) | `[IN PROGRESS]` | — | — | P title |'
      )
    );
    strict(contents.includes('## Drafts (0)\n\n_None._'));
    strict(
      contents.includes(
        '| [z](specs/archive/z/) | `[DONE]` | — | 2026-12-01 | — |'
      )
    );
  });
});

describe('validate memory check', async () => {
  const abc = {
    'APPROACH.md': approach('F', 'S.'),
    'BUSINESS_CONTEXT.md': '# [B] BUSINESS CONTEXT\n',
    'COMPLETION_REPORT.md': report('[DONE]'),
  };

  await it('warns when an archived task has no memory line', () =>
    withWorkspace(async (workspace) => {
      await writeTask(workspace, 'archive', 'f', abc);

      const result = await validateTask(workspace, 'f', '[DONE]');

      strict(result.valid);
      strict(result.warnings.some((warning) => warning.includes('memory.md')));
    }));

  await it('stays quiet once the memory line exists', () =>
    withWorkspace(async (workspace) => {
      await writeTask(workspace, 'archive', 'f', abc);
      await writeFile(
        join(workspace, '.deepspec/memory.md'),
        '[2026-12-01] [f]: Done. Ref: specs/archive/f\n',
        'utf8'
      );

      const result = await validateTask(workspace, 'f', '[DONE]');

      strict.deepStrictEqual(result.warnings, []);
    }));
});
