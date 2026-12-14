import { cwd } from 'node:process';
import { runHook } from '../../cli/run-hook.js';
import { resolveWorkspace } from '../../core/worktree.js';
import { repair } from './repair.js';

/**
 * @example node ./.deepspec/hooks/repair.mjs '{"entries":[{"name":"my-task","stage":"active","paths":["src/a.ts"]}]}'
 */
await runHook(import.meta.url, async (args) =>
  repair(await resolveWorkspace(cwd()), args[0] ?? '{}')
);
