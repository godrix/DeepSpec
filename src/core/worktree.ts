import { execFile } from 'node:child_process';
import { access, readFile } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { LEGACY_ROOT_DIR, ROOT_DIR, resolveSpecRoot } from './brand.js';

const execFileAsync = promisify(execFile);

export const CONFIG_FILE = 'config.json';
export const BRANCH_PREFIX = 'deepspec/';

export type JoinStrategy = 'merge' | 'pr';

export type WorktreeConfig = {
  /** Off by default: tasks run in the current working tree, as before */
  enabled: boolean;
  /** Folder for new worktrees; `{repo}` and `{slug}` are replaced. Relative to the main checkout */
  dir: string;
  /** Branch new worktrees start from and join into; default = branch checked out in the main checkout */
  base?: string;
  /** How the work joins at complete: local `--no-ff` merge (default) or push + PR */
  join: JoinStrategy;
};

export const DEFAULT_WORKTREE_CONFIG: WorktreeConfig = {
  enabled: false,
  dir: '../{repo}-worktrees/{slug}',
  join: 'merge',
};

export type GitResult = { ok: boolean; stdout: string; stderr: string };

/** Runs git without throwing; `ok` is false on a non-zero exit */
export const runGit = async (
  cwd: string,
  args: string[]
): Promise<GitResult> => {
  try {
    const { stdout, stderr } = await execFileAsync('git', args, {
      cwd,
      encoding: 'utf8',
    });

    return { ok: true, stdout: stdout.trim(), stderr: stderr.trim() };
  } catch (error) {
    const failure = error as { stdout?: string; stderr?: string };

    return {
      ok: false,
      stdout: String(failure.stdout ?? '').trim(),
      stderr: String(failure.stderr ?? '').trim(),
    };
  }
};

const gitPath = async (
  cwd: string,
  flag: string
): Promise<string | undefined> => {
  const result = await runGit(cwd, ['rev-parse', flag]);

  if (!result.ok || result.stdout.length === 0) return undefined;

  return isAbsolute(result.stdout)
    ? result.stdout
    : resolve(cwd, result.stdout);
};

/** Top folder of the worktree that contains `dir`; undefined outside git */
export const worktreeRoot = (dir: string): Promise<string | undefined> =>
  gitPath(dir, '--show-toplevel');

/**
 * Root of the main checkout (the folder that owns `.git/`). Undefined outside git
 * or for bare repositories.
 */
export const mainCheckoutRoot = async (
  dir: string
): Promise<string | undefined> => {
  const commonDir = await gitPath(dir, '--git-common-dir');

  if (!commonDir || basename(commonDir) !== '.git') return undefined;

  return dirname(commonDir);
};

/** True when `dir` is inside a linked worktree (not the main checkout) */
export const isLinkedWorktree = async (dir: string): Promise<boolean> => {
  const [gitDir, commonDir] = await Promise.all([
    gitPath(dir, '--git-dir'),
    gitPath(dir, '--git-common-dir'),
  ]);

  return (
    gitDir !== undefined && commonDir !== undefined && gitDir !== commonDir
  );
};

export const currentBranch = async (
  dir: string
): Promise<string | undefined> => {
  const result = await runGit(dir, ['branch', '--show-current']);

  return result.ok && result.stdout.length > 0 ? result.stdout : undefined;
};

const exists = async (path: string): Promise<boolean> =>
  access(path).then(
    () => true,
    () => false
  );

const hasSpecRoot = async (dir: string): Promise<boolean> =>
  (await exists(join(dir, ROOT_DIR))) ||
  (await exists(join(dir, LEGACY_ROOT_DIR)));

/** Reads `.deepspec/config.json` → `worktrees`, filling defaults for missing or invalid values */
export const readWorktreeConfig = async (
  workspace: string
): Promise<WorktreeConfig> => {
  const rootDir = await resolveSpecRoot(workspace);
  const raw = await readFile(
    join(workspace, rootDir, CONFIG_FILE),
    'utf8'
  ).catch(() => '');

  if (raw.length === 0) return { ...DEFAULT_WORKTREE_CONFIG };

  let parsed: unknown;

  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ...DEFAULT_WORKTREE_CONFIG };
  }

  const section = (parsed as { worktrees?: unknown }).worktrees;

  if (typeof section !== 'object' || section === null)
    return { ...DEFAULT_WORKTREE_CONFIG };

  const value = section as Record<string, unknown>;

  return {
    enabled: value.enabled === true,
    dir:
      typeof value.dir === 'string' && value.dir.length > 0
        ? value.dir
        : DEFAULT_WORKTREE_CONFIG.dir,
    base:
      typeof value.base === 'string' && value.base.length > 0
        ? value.base
        : undefined,
    join: value.join === 'pr' ? 'pr' : 'merge',
  };
};

/**
 * Folder the hooks must treat as the workspace. In worktree mode the specs live
 * only in the main checkout, so a hook run from a linked worktree reads and
 * writes the main checkout's `.deepspec/`. Rules:
 * - not in a linked worktree → `dir`
 * - main checkout has no spec root → `dir`
 * - `dir` has no spec root → main checkout
 * - both have one → main checkout only when its config enables worktree mode
 */
export const resolveWorkspace = async (dir: string): Promise<string> => {
  if (!(await isLinkedWorktree(dir))) return dir;

  const main = await mainCheckoutRoot(dir);

  if (!main || !(await hasSpecRoot(main))) return dir;
  if (!(await hasSpecRoot(dir))) return main;

  return (await readWorktreeConfig(main)).enabled ? main : dir;
};

/** Absolute folder for a task worktree from the `dir` pattern */
export const worktreePathFor = (
  mainRoot: string,
  slug: string,
  pattern: string
): string =>
  resolve(
    mainRoot,
    pattern.replaceAll('{repo}', basename(mainRoot)).replaceAll('{slug}', slug)
  );

export const branchFor = (slug: string): string => `${BRANCH_PREFIX}${slug}`;
