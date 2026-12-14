import { execFile } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { describe, it, strict } from 'poku';

const run = promisify(execFile);
const packageRoot = new URL('../../../', import.meta.url);

const env = { ...process.env };
delete env.CLAUDE_PROJECT_DIR;

describe('AC-3: standalone skill bootstraps a project on its own', async () => {
  const sandbox = await mkdtemp(join(tmpdir(), 'deep-spec-skill-'));
  const skillDir = join(sandbox, 'home', '.agents', 'skills', 'deep-spec');
  const project = join(sandbox, 'project');

  try {
    await cp(fileURLToPath(new URL('deep-spec/', packageRoot)), skillDir, {
      recursive: true,
    });
    await mkdir(project, { recursive: true });

    const script = (name: string) => join(skillDir, 'scripts', `${name}.mjs`);
    const node = (name: string, ...args: string[]) =>
      run('node', [script(name), ...args], { cwd: project, env });

    await it('scaffold creates .deepspec/ from the skill folder', async () => {
      const { stdout } = await node('scaffold');
      const created: string[] = JSON.parse(stdout).created;

      for (const file of [
        '.deepspec/AGENTS.md',
        '.deepspec/memory.md',
        '.deepspec/INDEX.md',
        '.deepspec/tracking.json',
        '.deepspec/templates/APPROACH.template.md',
        '.deepspec/templates/OPEN_QUESTIONS.template.md',
      ])
        strict(created.includes(file), file);

      const manifest = JSON.parse(
        await readFile(join(project, '.deepspec/manifest.json'), 'utf8')
      );

      strict.strictEqual(manifest.agent, 'skill');
    });

    await it('track lists a draft in INDEX.md', async () => {
      const task = join(project, '.deepspec/specs/drafts/demo');

      await mkdir(task, { recursive: true });
      await writeFile(
        join(task, 'APPROACH.md'),
        '# [A] APPROACH — Demo\n\n## Summary\n\nDemo task.\n'
      );
      await writeFile(
        join(task, 'COMPLETION_REPORT.md'),
        '**Status:** `[PENDING]`\n'
      );
      await node(
        'track',
        '{"entries":[{"name":"demo","stage":"draft","paths":[]}]}'
      );

      const index = await readFile(join(project, '.deepspec/INDEX.md'), 'utf8');

      strict(index.includes('demo'), index);
    });

    await it('re-running scaffold overwrites nothing', async () => {
      await writeFile(join(project, '.deepspec/AGENTS.md'), 'mine\n');

      const { stdout } = await node('scaffold');

      strict.deepStrictEqual(JSON.parse(stdout).created, []);
      strict.strictEqual(
        await readFile(join(project, '.deepspec/AGENTS.md'), 'utf8'),
        'mine\n'
      );
    });
  } finally {
    await rm(sandbox, { recursive: true, force: true });
  }
});
