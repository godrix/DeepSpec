import { cwd } from 'node:process';
import { runHook } from '../../cli/run-hook.js';
import { resolveWorkspace } from '../../core/worktree.js';
import { recall } from './recall.js';

/**
 * @example node ./.deepspec/hooks/recall.mjs '{"paths":["src/auth/login.ts"],"terms":["oauth"],"limit":5}'
 */
await runHook(import.meta.url, async (args) =>
  recall(await resolveWorkspace(cwd()), args[0] ?? '{}')
);
