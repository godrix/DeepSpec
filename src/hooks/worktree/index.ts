import { cwd } from 'node:process';
import { runHook } from '../../cli/run-hook.js';
import { worktree } from './worktree.js';

/**
 * Worktree mode (`.deepspec/config.json` → `worktrees.enabled`).
 *
 * @example node ./.deepspec/hooks/worktree.mjs '{"action":"open","slug":"my-task"}'
 * @example node ./.deepspec/hooks/worktree.mjs '{"action":"close","slug":"my-task"}'
 */
await runHook(import.meta.url, (args) => worktree(cwd(), args[0] ?? '{}'));
