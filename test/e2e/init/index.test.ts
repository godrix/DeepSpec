import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, it, strict } from 'poku';
import { createDraftTask } from '../../../src/core/create-task.js';
import {
  countOpenQuestions,
  refreshIndex,
} from '../../../src/core/task-index.js';
import {
  approveDraftTask,
  discardDraftTask,
} from '../../../src/core/task-ops.js';
import { loadTrackingMap } from '../../../src/core/tracking.js';
import { track } from '../../../src/hooks/track/track.js';
import {
  uncheckedAcceptance,
  validateTask,
} from '../../../src/hooks/validate/validate.js';
import { initInto, newWorkspace, packageRoot } from './__utils__.js';

const readIndex = (workspace: string): Promise<string> =>
  readFile(join(workspace, '.deepspec/INDEX.md'), 'utf8');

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

const abc = (title: string, status: string, summary: string) => ({
  'APPROACH.md': `# [A] APPROACH — ${title}\n\n## Summary\n\n${summary}\n\n## Execution Plan\n\n1. Step\n`,
  'BUSINESS_CONTEXT.md': `# [B] BUSINESS CONTEXT — ${title}\n`,
  'COMPLETION_REPORT.md': `# [C] COMPLETION REPORT — ${title}\n\n**Status:** \`${status}\`\n**Started:** 2026-11-01\n**Completed:** YYYY-MM-DD\n`,
});

await describe('INDEX.md', async () => {
  await it('is created empty at init', async () => {
    const workspace = await newWorkspace();

    await initInto(workspace, { init: true, agent: 'cursor-agent' });

    const index = await readIndex(workspace);

    strict(index.startsWith('# DeepSpec Index'));
    strict(index.includes('## Drafts (0)'));
    strict(index.includes('[AGENTS.md](AGENTS.md)'));
  });

  await it('ships the index hook', async () => {
    const workspace = await newWorkspace();

    await initInto(workspace, { init: true, agent: 'cursor-agent' });

    const hooks = await readdir(join(workspace, '.deepspec/hooks'));

    strict(hooks.includes('index.mjs'), 'index.mjs exists');
  });

  await it('groups tasks by stage with review split from active', async () => {
    const workspace = await newWorkspace();

    await initInto(workspace, { init: true, agent: 'cursor-agent' });
    await writeTask(workspace, 'drafts', 'plan-a', {
      ...abc('Plan A', '[PENDING]', 'Adds retry to webhook. More detail here.'),
      'OPEN_QUESTIONS.md':
        '<!-- **Status:** open -->\n### Q1\n- **Status:** open\n### Q2\n- **Status:** answered\n',
    });
    await writeTask(
      workspace,
      'active',
      'build-b',
      abc('Build B', '[IN PROGRESS]', 'Builds B.')
    );
    await writeTask(
      workspace,
      'active',
      'review-c',
      abc('Review C', '[IN REVIEW]', 'Reviews C.')
    );

    const index = await refreshIndex(workspace);
    const section = (heading: string): string =>
      index.split(`## ${heading}`)[1]?.split('\n## ')[0] ?? '';

    strict(section('In review').includes('review-c'));
    strict(!section('Active').includes('review-c'));
    strict(section('Active').includes('build-b'));
    strict(section('Drafts').includes('[plan-a](specs/drafts/plan-a/)'));
    strict(section('Drafts').includes('| 1 |'), 'one open question counted');
    strict(section('Drafts').includes('Adds retry to webhook.'));
    strict(section('Drafts').includes('2026-11-01'));
  });

  await it('is idempotent', async () => {
    const workspace = await newWorkspace();

    await initInto(workspace, { init: true, agent: 'cursor-agent' });
    await writeTask(
      workspace,
      'drafts',
      'same',
      abc('Same', '[PENDING]', 'Stable.')
    );

    strict.strictEqual(
      await refreshIndex(workspace),
      await refreshIndex(workspace)
    );
  });

  await it('stays fresh through create, approve, and discard', async () => {
    const workspace = await newWorkspace();

    await initInto(workspace, { init: true, agent: 'cursor-agent' });

    const created = await createDraftTask(workspace, {
      description: 'add export button',
    });

    strict(created.ok, created.error);
    strict((await readIndex(workspace)).includes('## Drafts (1)'));

    await approveDraftTask(workspace, created.slug!);
    strict((await readIndex(workspace)).includes('## Active (1)'));

    const other = await createDraftTask(workspace, {
      description: 'drop legacy flag',
    });

    await discardDraftTask(workspace, other.slug!, 'no longer needed');

    const index = await readIndex(workspace);

    strict(index.includes('## Archive (1)'));
    strict(index.includes('no longer needed'), 'archive uses memory outcome');
  });
});

await describe('approve keeps tracked paths', async () => {
  await it('does not erase paths registered at draft time', async () => {
    const workspace = await newWorkspace();

    await initInto(workspace, { init: true, agent: 'cursor-agent' });

    const created = await createDraftTask(workspace, {
      description: 'tracked paths',
    });

    await track(
      workspace,
      JSON.stringify({
        entries: [{ name: created.slug, stage: 'draft', paths: ['src/a.ts'] }],
      })
    );
    await approveDraftTask(workspace, created.slug!);

    const entry = (await loadTrackingMap(workspace)).entries.find(
      (item) => item.name === created.slug
    );

    strict.strictEqual(entry?.stage, 'active');
    strict.deepStrictEqual(entry?.paths, ['src/a.ts']);
  });
});

await describe('validate warnings', async () => {
  await it('counts open questions outside comments', () => {
    strict.strictEqual(
      countOpenQuestions(
        '<!-- - **Status:** open -->\n- **Status:** open\n- **Status:** answered\n'
      ),
      1
    );
  });

  await it('lists unchecked ACs but skips deferred ones', () => {
    const report = [
      '## Acceptance Criteria Status',
      '',
      '- [x] AC-1 — verified',
      '- [ ] AC-2 — missing test',
      '- [ ] AC-3 — deferred (see Follow-ups)',
      '',
      '## Lessons Learned',
      '- [ ] AC-9 — not in section',
    ].join('\n');

    strict.deepStrictEqual(uncheckedAcceptance(report), ['AC-2']);
  });

  await it('surfaces warnings without failing validation', async () => {
    const workspace = await newWorkspace();

    await initInto(workspace, { init: true, agent: 'cursor-agent' });
    await writeTask(workspace, 'active', 'gate', {
      ...abc('Gate', '[IN REVIEW]', 'Gate.'),
      'OPEN_QUESTIONS.md': '### Q1\n- **Status:** open\n',
    });

    const result = await validateTask(workspace, 'gate', '[IN REVIEW]');

    strict(result.valid, JSON.stringify(result.errors));
    strict.strictEqual(result.warnings.length, 1);
  });
});

await describe('standalone skill templates', async () => {
  await it('deep-spec/templates mirror spec/templates', async () => {
    const [mirrored, sources] = await Promise.all([
      readdir(new URL('deep-spec/templates/', packageRoot)),
      readdir(new URL('spec/templates/', packageRoot)),
    ]);

    strict.deepStrictEqual(mirrored.toSorted(), sources.toSorted());

    for (const name of mirrored) {
      const [copy, source] = await Promise.all([
        readFile(new URL(`deep-spec/templates/${name}`, packageRoot), 'utf8'),
        readFile(new URL(`spec/templates/${name}`, packageRoot), 'utf8'),
      ]);

      strict.strictEqual(copy, source, `${name} drifted from spec/templates`);
    }
  });
});
