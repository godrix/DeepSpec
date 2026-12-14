import { cwd } from 'node:process';
import { runHook } from '../../cli/run-hook.js';
import { recall } from './recall.js';

/**
 * @example node ./.deepspec/hooks/recall.mjs '{"paths":["src/auth/login.ts"],"terms":["oauth"],"limit":5}'
 */
await runHook(import.meta.url, (args) => recall(cwd(), args[0] ?? '{}'));
