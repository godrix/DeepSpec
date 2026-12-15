import {
  mkdir,
  mkdtemp,
  readdir,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it, strict } from 'poku';
import { collectIndexEntries } from '../../../src/core/task-index.js';
import { validateTask } from '../../../src/hooks/validate/validate.js';
import { packageRoot } from './__utils__.js';

const MARKER = '<!-- docs-language -->';
const COMMANDS_DIR = new URL('spec/commands/', packageRoot);
const TEMPLATES_DIR = new URL('spec/templates/', packageRoot);

/** Commands that write DeepSpec files → heading of the step that writes them */
const WRITE_STEPS: Record<string, string> = {
  'deepspec.answer-questions.md': '### Step 2: Normalize answers',
  'deepspec.approve-task.md':
    '### Step 5: Execute immediately (same turn — mandatory)',
  'deepspec.complete-task.md': '### Step 2: Finalize COMPLETION_REPORT',
  'deepspec.create-task.md': '### Step 3: Create the task folder',
  'deepspec.diagram-architecture.md': '### Step 3: Write `ARCHITECTURE.md`',
  'deepspec.discard-task.md': '### Step 3: Update COMPLETION_REPORT',
  'deepspec.interview.md': '### Step 2: If user answered a prior question',
  'deepspec.revise-task.md': '### Step 1: Record the round',
};

/** Commands that own the setting in AGENTS.md → heading of the step that writes it */
const SETTING_STEPS: Record<string, string> = {
  'deepspec.init.md': '### Step 3: Context Discovery → AGENTS.md',
  'deepspec.map-codebase.md': '### Step 3: Rewrite `.deepspec/AGENTS.md`',
};

/** Commands that write no prose files */
const CHAT_ONLY = ['deepspec.list.md', 'deepspec.repair.md'];

const sectionOf = (contents: string, heading: string): string => {
  const start = contents.indexOf(heading);

  if (start === -1) throw new Error(`heading not found → ${heading}`);

  const rest = contents.slice(start + heading.length);
  const next = rest.search(/\n### Step /);

  return next === -1 ? rest : rest.slice(0, next);
};

const read = (dir: URL, name: string) => readFile(new URL(name, dir), 'utf8');

describe('Docs language', async () => {
  await it('classifies every command (AC-3)', async () => {
    const commands = (await readdir(COMMANDS_DIR)).filter((name) =>
      name.endsWith('.md')
    );

    strict.deepStrictEqual(
      commands.toSorted(),
      [
        ...Object.keys(WRITE_STEPS),
        ...Object.keys(SETTING_STEPS),
        ...CHAT_ONLY,
      ].toSorted(),
      'classify each command in WRITE_STEPS, SETTING_STEPS or CHAT_ONLY'
    );
  });

  await it('puts the rule in each file-writing step (AC-1)', async () => {
    for (const [command, heading] of Object.entries(WRITE_STEPS)) {
      const section = sectionOf(await read(COMMANDS_DIR, command), heading);
      const block = section.slice(section.indexOf(MARKER));

      strict(section.includes(MARKER), `${command}: marker missing in step`);
      strict(block.includes('Docs language'), `${command}: names the setting`);
      strict(/English/.test(block), `${command}: keep-English rule`);
      strict(/user's language/.test(block), `${command}: fallback`);
    }
  });

  await it('keeps chat-only commands free of the rule (AC-3)', async () => {
    for (const command of CHAT_ONLY)
      strict(
        !(await read(COMMANDS_DIR, command)).includes('docs-language'),
        command
      );
  });

  await it('defines and fills the setting (AC-2)', async () => {
    const template = await read(TEMPLATES_DIR, 'AGENTS.template.md');
    const init = sectionOf(
      await read(COMMANDS_DIR, 'deepspec.init.md'),
      SETTING_STEPS['deepspec.init.md']
    );
    const map = sectionOf(
      await read(COMMANDS_DIR, 'deepspec.map-codebase.md'),
      SETTING_STEPS['deepspec.map-codebase.md']
    );
    const skill = await readFile(new URL('spec/SKILL.md', packageRoot), 'utf8');

    strict(template.includes('**Docs language:** [DOCS_LANGUAGE]'));
    strict(init.includes('Docs language') && /user's language/.test(init));
    strict(map.includes('Docs language') && /existing/i.test(map));
    strict(skill.includes('## Docs Language'));
  });

  await it('never puts the rule into artifact templates', async () => {
    for (const name of await readdir(TEMPLATES_DIR))
      strict(!(await read(TEMPLATES_DIR, name)).includes(MARKER), name);
  });
});

describe('A task written in pt-BR stays parseable (AC-4)', async () => {
  await it('passes validate and shows its title and summary', async () => {
    const workspace = await mkdtemp(join(tmpdir(), 'deep-spec-lang-'));
    const dir = join(workspace, '.deepspec/specs/active/reenvio-webhook');

    try {
      await mkdir(dir, { recursive: true });
      await writeFile(
        join(dir, 'APPROACH.md'),
        '# [A] APPROACH — Reenvio do webhook\n\n## Summary\n\nO webhook tenta de novo 3 vezes.\n\n## Execution Plan\n\n1. **Step 1 — Adicionar reenvio**\n'
      );
      await writeFile(
        join(dir, 'BUSINESS_CONTEXT.md'),
        '# [B] BUSINESS CONTEXT — Reenvio do webhook\n\n## Acceptance Criteria (TDD targets)\n\n- **AC-1 — Tenta de novo depois de erro 5xx**\n'
      );
      await writeFile(
        join(dir, 'COMPLETION_REPORT.md'),
        '# [C] COMPLETION REPORT — Reenvio do webhook\n\n**Status:** `[IN REVIEW]`\n**Started:** 2026-12-14\n\n## Acceptance Criteria Status\n\n- [x] AC-1 — verificado por `retry.test.ts`\n'
      );

      const result = await validateTask(
        workspace,
        'reenvio-webhook',
        '[IN REVIEW]'
      );
      const entry = (await collectIndexEntries(workspace))[0];

      strict(result.valid, JSON.stringify(result.errors));
      strict.deepStrictEqual(result.warnings, []);
      strict.strictEqual(entry.title, 'Reenvio do webhook');
      strict.strictEqual(entry.summary, 'O webhook tenta de novo 3 vezes.');
    } finally {
      await rm(workspace, { recursive: true, force: true });
    }
  });
});
