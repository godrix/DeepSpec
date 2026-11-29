import { access } from 'node:fs/promises';
import { join } from 'node:path';
import { cwd, env } from 'node:process';
import { runHook } from '../../cli/run-hook.js';
import { ROOT_DIR } from '../../core/brand.js';
import { renderDigest } from '../../core/session-digest.js';
import { collectIndexEntries } from '../../core/task-index.js';

/**
 * SessionStart hook: prints a short DeepSpec digest that Claude Code adds to context.
 * Silent when the project has no `.deepspec/` folder.
 */
await runHook(import.meta.url, async () => {
  const projectDir = env.CLAUDE_PROJECT_DIR ?? cwd();

  try {
    await access(join(projectDir, ROOT_DIR));
  } catch {
    return '';
  }

  return renderDigest(await collectIndexEntries(projectDir));
});
