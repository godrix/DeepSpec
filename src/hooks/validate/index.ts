import { cwd } from 'node:process';
import { runHook } from '../../cli/run-hook.js';
import { resolveWorkspace } from '../../core/worktree.js';
import { validate } from './validate.js';

/**
 * @example node ./.deepspec/hooks/validate.mjs '{"slug":"my-task","expectStatus":"[IN REVIEW]"}'
 */
await runHook(import.meta.url, async (args) =>
  validate(await resolveWorkspace(cwd()), args[0] ?? '{}')
);
