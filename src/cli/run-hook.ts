import type { HookHandler } from '../types/core.js';
import { realpathSync } from 'node:fs';
import process, { argv, stderr, stdout } from 'node:process';
import { fileURLToPath } from 'node:url';

const realPath = (path: string): string => {
  try {
    return realpathSync(path);
  } catch {
    return path;
  }
};

/**
 * True when the module is the executed entry. Compares real paths: Node
 * resolves symlinks in `import.meta.url` but not in `argv[1]`, so skills
 * installed through a symlink would otherwise never run.
 */
const isEntry = (moduleUrl: string): boolean =>
  argv[1] !== undefined &&
  realPath(fileURLToPath(moduleUrl)) === realPath(argv[1]);

/** Runs the handler only when the module is the executed entry, printing its result */
export const runHook = async (
  moduleUrl: string,
  handler: HookHandler
): Promise<void> => {
  if (!isEntry(moduleUrl)) return;

  try {
    stdout.write(await handler(argv.slice(2)));
  } catch (error) {
    stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  }
};
