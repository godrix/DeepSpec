import { cwd } from 'node:process';
import { runHook } from '../../cli/run-hook.js';
import { resolveWorkspace } from '../../core/worktree.js';
import { track } from './track.js';

/**
 * @example node ./.deepspec/hooks/track.mjs '{"entries":[{"name":"my-task","stage":"draft","paths":["src/a.ts"]}]}'
 */
await runHook(import.meta.url, async (args) =>
  track(await resolveWorkspace(cwd()), args[0] ?? '{}')
);
