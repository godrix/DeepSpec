import type { TrackingEntry } from '../../types/core.js';
import { access } from 'node:fs/promises';
import { refreshIndex } from '../../core/task-index.js';
import {
  loadTrackingMap,
  serializeTrackingMap,
  writeTrackingMap,
} from '../../core/tracking.js';
import {
  branchFor,
  currentBranch,
  isLinkedWorktree,
  mainCheckoutRoot,
  readWorktreeConfig,
  resolveWorkspace,
  runGit,
  worktreePathFor,
  worktreeRoot,
} from '../../core/worktree.js';
import { track } from '../track/track.js';

type Result = Record<string, unknown>;

const exists = async (path: string): Promise<boolean> =>
  access(path).then(
    () => true,
    () => false
  );

const fail = (slug: string, error: string, extra: Result = {}): Result => ({
  ok: false,
  slug,
  error,
  ...extra,
});

const findEntry = async (
  workspace: string,
  slug: string
): Promise<TrackingEntry | undefined> =>
  (await loadTrackingMap(workspace)).entries.find(
    (entry) => entry.name === slug
  );

const record = async (
  workspace: string,
  entry: TrackingEntry,
  fields: Pick<TrackingEntry, 'worktree' | 'branch' | 'base' | 'reused'>
): Promise<void> => {
  await track(
    workspace,
    JSON.stringify({
      entries: [
        { name: entry.name, stage: entry.stage, paths: entry.paths, ...fields },
      ],
    })
  );
};

/** Removes the worktree fields of a task once its work has joined the base */
const forget = async (workspace: string, slug: string): Promise<void> => {
  const map = await loadTrackingMap(workspace);
  const next = {
    ...map,
    entries: map.entries.map((entry) =>
      entry.name === slug
        ? { name: entry.name, stage: entry.stage, paths: entry.paths }
        : entry
    ),
  };

  if (serializeTrackingMap(map) === serializeTrackingMap(next)) return;

  await writeTrackingMap(workspace, next);
  await refreshIndex(workspace);
};

/** Creates (or adopts) the worktree of a task and records it in tracking.json */
export const openWorktree = async (
  dir: string,
  slug: string
): Promise<Result> => {
  const workspace = await resolveWorkspace(dir);
  const config = await readWorktreeConfig(workspace);

  if (!config.enabled) return { ok: true, enabled: false, slug };

  const entry = await findEntry(workspace, slug);

  if (!entry)
    return fail(
      slug,
      `Task "${slug}" is not in tracking.json — run track first`
    );

  const main = (await mainCheckoutRoot(workspace)) ?? workspace;
  const base = entry.base ?? config.base ?? (await currentBranch(main));

  if (entry.worktree && (await exists(entry.worktree)))
    return {
      ok: true,
      enabled: true,
      slug,
      worktree: entry.worktree,
      branch: entry.branch,
      base,
      created: false,
      reused: entry.reused === true,
    };

  if (!base)
    return fail(
      slug,
      'Cannot find the base branch: the main checkout is in detached HEAD — set worktrees.base in .deepspec/config.json'
    );

  if (await isLinkedWorktree(dir)) {
    const root = (await worktreeRoot(dir)) ?? dir;
    const branch = await currentBranch(root);

    if (!branch)
      return fail(slug, `The current worktree ${root} is in detached HEAD`);

    await record(workspace, entry, {
      worktree: root,
      branch,
      base,
      reused: true,
    });

    return {
      ok: true,
      enabled: true,
      slug,
      worktree: root,
      branch,
      base,
      created: false,
      reused: true,
    };
  }

  const path = worktreePathFor(main, slug, config.dir);
  const branch = branchFor(slug);
  let created = false;

  if (!(await exists(path))) {
    const branchExists = (
      await runGit(main, [
        'rev-parse',
        '--verify',
        '--quiet',
        `refs/heads/${branch}`,
      ])
    ).ok;
    const added = await runGit(
      main,
      branchExists
        ? ['worktree', 'add', path, branch]
        : ['worktree', 'add', '-b', branch, path, base]
    );

    if (!added.ok)
      return fail(slug, `git worktree add failed: ${added.stderr}`);

    created = true;
  } else if ((await currentBranch(path)) !== branch)
    return fail(
      slug,
      `${path} exists but is not on branch ${branch} — move it or set worktrees.dir`
    );

  await record(workspace, entry, { worktree: path, branch, base });

  return {
    ok: true,
    enabled: true,
    slug,
    worktree: path,
    branch,
    base,
    created,
    reused: false,
  };
};

const conflictedFiles = async (dir: string): Promise<string[]> => {
  const result = await runGit(dir, ['diff', '--name-only', '--diff-filter=U']);

  return result.stdout.split('\n').filter((line) => line.length > 0);
};

/** Joins the task branch into its base (merge or PR) and cleans up the worktree */
export const closeWorktree = async (
  dir: string,
  slug: string
): Promise<Result> => {
  const workspace = await resolveWorkspace(dir);
  const entry = await findEntry(workspace, slug);

  if (!entry) return fail(slug, `Task "${slug}" is not in tracking.json`);

  if (!entry.worktree || !entry.branch)
    return { ok: true, slug, skipped: true };

  const config = await readWorktreeConfig(workspace);
  const { worktree, branch } = entry;

  if (!(await exists(worktree)))
    return fail(
      slug,
      `Worktree ${worktree} does not exist — join ${branch} by hand or re-run open`
    );

  const status = await runGit(worktree, ['status', '--porcelain']);

  if (status.stdout.length > 0)
    return fail(
      slug,
      `Worktree ${worktree} has uncommitted changes — commit them before complete`,
      { files: status.stdout.split('\n').map((line) => line.slice(3)) }
    );

  const main = (await mainCheckoutRoot(workspace)) ?? workspace;
  const base = entry.base ?? config.base ?? (await currentBranch(main));

  if (config.join === 'pr')
    return {
      ok: true,
      slug,
      join: 'pr',
      merged: false,
      worktree,
      branch,
      base,
      next: [
        `git -C "${worktree}" push -u origin ${branch}`,
        `gh pr create --base ${base} --head ${branch} --fill`,
      ],
    };

  const checkedOut = await currentBranch(main);

  if (!base || checkedOut !== base)
    return fail(
      slug,
      `The main checkout ${main} is on ${checkedOut ?? 'detached HEAD'}, expected ${base} — switch it before complete`
    );

  const merge = await runGit(main, [
    'merge',
    '--no-ff',
    '--no-edit',
    '-m',
    `Merge branch '${branch}' (deepspec: ${slug})`,
    branch,
  ]);

  if (!merge.ok) {
    const conflicts = await conflictedFiles(main);

    await runGit(main, ['merge', '--abort']);

    return fail(
      slug,
      conflicts.length > 0
        ? `Merge of ${branch} into ${base} has conflicts — nothing was merged`
        : `Merge of ${branch} into ${base} failed: ${merge.stderr || merge.stdout}`,
      { conflicts, worktree, branch, base }
    );
  }

  let removed = false;

  if (!entry.reused) {
    const remove = await runGit(main, ['worktree', 'remove', worktree]);

    if (remove.ok) {
      await runGit(main, ['branch', '-d', branch]);
      removed = true;
    }
  }

  await forget(workspace, slug);

  return {
    ok: true,
    slug,
    join: 'merge',
    merged: true,
    removed,
    worktree,
    branch,
    base,
  };
};

/** Entry for the `worktree` hook: `{"action":"open"|"close","slug":"…"}` */
export const worktree = async (
  dir: string,
  payload: string
): Promise<string> => {
  const parsed: unknown = JSON.parse(payload);
  const { action, slug } = parsed as { action?: unknown; slug?: unknown };

  if (typeof slug !== 'string' || slug.length === 0)
    throw new Error('worktree input needs a non-empty `slug` string');

  if (action !== 'open' && action !== 'close')
    throw new Error('worktree input needs `action`: "open" or "close"');

  const result =
    action === 'open'
      ? await openWorktree(dir, slug)
      : await closeWorktree(dir, slug);

  return `${JSON.stringify(result, null, 2)}\n`;
};
