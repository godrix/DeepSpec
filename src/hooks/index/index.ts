import { cwd } from 'node:process';
import { runHook } from '../../cli/run-hook.js';
import { collectIndexEntries, refreshIndex } from '../../core/task-index.js';
import { resolveWorkspace } from '../../core/worktree.js';

/**
 * Regenerates `.deepspec/INDEX.md` from the task folders.
 * `track` and `repair` already refresh it; run this after manual moves or edits.
 *
 * @example node ./.deepspec/hooks/index.mjs
 */
await runHook(import.meta.url, async () => {
  const workspace = await resolveWorkspace(cwd());

  await refreshIndex(workspace);
  const entries = await collectIndexEntries(workspace);

  return `INDEX.md refreshed (${entries.length} task${entries.length === 1 ? '' : 's'}).\n`;
});
