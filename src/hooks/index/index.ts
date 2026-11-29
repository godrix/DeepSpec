import { cwd } from 'node:process';
import { runHook } from '../../cli/run-hook.js';
import { collectIndexEntries, refreshIndex } from '../../core/task-index.js';

/**
 * Regenerates `.deepspec/INDEX.md` from the task folders.
 * `track` and `repair` already refresh it; run this after manual moves or edits.
 *
 * @example node ./.deepspec/hooks/index.mjs
 */
await runHook(import.meta.url, async () => {
  await refreshIndex(cwd());
  const entries = await collectIndexEntries(cwd());

  return `INDEX.md refreshed (${entries.length} task${entries.length === 1 ? '' : 's'}).\n`;
});
