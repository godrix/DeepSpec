import { readdir, readFile } from 'node:fs/promises';
import { describe, it, strict } from 'poku';
import { renderIndex } from '../../../src/core/task-index.js';
import { packageRoot } from './__utils__.js';

const read = (path: string): Promise<string> =>
  readFile(new URL(path, packageRoot), 'utf8');

const commandFiles = async (): Promise<string[]> =>
  (await readdir(new URL('spec/commands/', packageRoot)))
    .filter((name) => name.endsWith('.md'))
    .map((name) => `spec/commands/${name}`);

/** A numbered context-loading item that names memory.md, e.g. `4. .deepspec/memory.md` */
const LOADS_MEMORY = /^\s*\d+\.\s.*memory\.md/m;

describe('memory is consulted on demand (AC-1)', async () => {
  await it('no command or the orchestrator loads memory.md as context', async () => {
    for (const path of [...(await commandFiles()), 'deep-spec/SKILL.md']) {
      const contents = await read(path);

      strict(!LOADS_MEMORY.test(contents), `${path} still loads memory.md`);
    }
  });

  await it('planning commands point to the recall hook', async () => {
    for (const path of [
      'spec/commands/deepspec.create-task.md',
      'spec/commands/deepspec.interview.md',
      'spec/commands/deepspec.answer-questions.md',
      'deep-spec/SKILL.md',
    ])
      strict((await read(path)).includes('recall.mjs'), `${path} lacks recall`);
  });

  await it('the orchestrator states the trust rules', async () => {
    const skill = await read('deep-spec/SKILL.md');

    strict(/hints?, not facts?/i.test(skill));
    strict(/code wins/i.test(skill));
  });

  await it('INDEX.md does not invite reading memory.md whole', () => {
    const index = renderIndex([]);

    strict(!index.includes('[memory.md](memory.md)'));
    strict(index.includes('recall'));
  });
});
