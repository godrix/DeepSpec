import { readdir, readFile } from 'node:fs/promises';
import { describe, it, strict } from 'poku';
import { packageRoot } from './__utils__.js';

const MARKER = '<!-- response-style -->';
const COMMANDS_DIR = new URL('spec/commands/', packageRoot);
const TEMPLATES_DIR = new URL('spec/templates/', packageRoot);

/** Command → heading of the step that writes the final reply to the user. */
const REPLY_STEPS: Record<string, string> = {
  'deepspec.answer-questions.md': '### Step 3: Continue',
  'deepspec.approve-task.md': '### Step 6: Enter the Review Gate (automatic)',
  'deepspec.complete-task.md': '### Step 7: Announce and hand off',
  'deepspec.create-task.md': '### Step 6: Present and ask for approval',
  'deepspec.diagram-architecture.md':
    '### Step 4: Cross-link APPROACH (optional)',
  'deepspec.discard-task.md': '### Step 6: Announce',
  'deepspec.init.md': '### Step 4: Present for review',
  'deepspec.interview.md': '### Step 3: Ask exactly one question',
  'deepspec.list.md': '### Step 2: Report',
  'deepspec.map-codebase.md': '### Step 4: Summarize for the user',
  'deepspec.repair.md': '### Step 4: Summarize',
  'deepspec.revise-task.md':
    '### Step 3: Return to the Review Gate (same turn)',
};

/** Text from `heading` up to the next `until` heading (or end of file); throws when the heading is missing. */
const sectionOf = (
  contents: string,
  heading: string,
  until = /\n### Step /
): string => {
  const start = contents.indexOf(heading);

  if (start === -1) throw new Error(`heading not found → ${heading}`);

  const rest = contents.slice(start + heading.length);
  const next = rest.search(until);

  return next === -1 ? rest : rest.slice(0, next);
};

const read = (dir: URL, name: string) => readFile(new URL(name, dir), 'utf8');

describe('Chat response style (STE)', () => {
  it('covers every command in spec/commands', async () => {
    const commands = (await readdir(COMMANDS_DIR)).filter((name) =>
      name.endsWith('.md')
    );

    strict.deepStrictEqual(
      commands.sort(),
      Object.keys(REPLY_STEPS).sort(),
      'every command must declare its reply step in REPLY_STEPS'
    );
  });

  it('puts the response-style block in each reply step (AC-1, AC-2)', async () => {
    for (const [command, heading] of Object.entries(REPLY_STEPS)) {
      const section = sectionOf(await read(COMMANDS_DIR, command), heading);

      strict(section.includes(MARKER), `${command}: block missing`);
      strict(
        section.includes('`ste-summary`'),
        `${command}: block does not delegate to ste-summary`
      );
      strict(
        /never apply this style to files/i.test(section),
        `${command}: block does not exclude written files`
      );
    }
  });

  it('keeps templates free of the response style (AC-3)', async () => {
    for (const name of await readdir(TEMPLATES_DIR)) {
      const contents = await read(TEMPLATES_DIR, name);

      strict(!contents.includes(MARKER), `${name} carries the marker`);
    }
  });

  it('documents the rule in the orchestrator skill (AC-4)', async () => {
    const skill = await readFile(
      new URL('deep-spec/SKILL.md', packageRoot),
      'utf8'
    );
    const section = sectionOf(skill, '## Response Style (chat)', /\n## /);

    strict(section.includes('`ste-summary`'));
    strict(/last line/i.test(section), 'gate-question-last rule missing');
    strict(/APPROACH\.md/.test(section), 'artifact exclusion missing');
  });

  it('keeps one gate question as the last line (AC-5)', async () => {
    for (const command of [
      'deepspec.create-task.md',
      'deepspec.approve-task.md',
    ]) {
      const section = sectionOf(
        await read(COMMANDS_DIR, command),
        REPLY_STEPS[command]
      );

      strict(
        /gate question[^\n]*last line/i.test(section),
        `${command}: gate-question-last rule missing`
      );
    }
  });
});
