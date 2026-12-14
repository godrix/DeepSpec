import { cwd } from 'node:process';
import { runHook } from '../../cli/run-hook.js';
import { resolveWorkspace } from '../../core/worktree.js';
import { memory } from './memory.js';

/**
 * @example node ./.deepspec/hooks/memory.mjs '{"slug":"my-task","outcome":"Login with Google works","lessons":["OAuth callback needs an absolute URL"]}'
 * @example node ./.deepspec/hooks/memory.mjs '{"slug":"my-task","outcome":"Out of MVP scope","discarded":true}'
 */
await runHook(import.meta.url, async (args) =>
  memory(await resolveWorkspace(cwd()), args[0] ?? '{}')
);
