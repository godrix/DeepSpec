import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  applyRelease,
  bumpVersion,
  pendingEntries,
  type Bump,
} from './changelog.js';
import { readVersion, writeVersion } from './version.js';

export const MEMORY_PATH = '.deepspec/memory.md';
export const CHANGELOG_PATH = 'deep-spec/CHANGELOG.md';
export const RELEASE_BRANCH = 'main';

export type ReleasePlan = {
  current: string;
  version: string;
  slugs: string[];
  changelog: string;
};

export type ReleaseOptions = {
  root: string;
  bump: Bump;
  /** YYYY-MM-DD; defaults to today */
  date?: string;
  /** Regenerates the derived files (plugin, skill, manifest) after the version changes */
  build: () => void;
};

const readOrEmpty = (path: string): Promise<string> =>
  readFile(path, 'utf8').catch(() => '');

const today = (): string => new Date().toISOString().slice(0, 10);

const git = (root: string, ...args: string[]): string =>
  execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    stdio: 'pipe',
  }).trim();

/** Slugs completed in memory.md that the changelog does not list yet */
export const pendingSlugs = async (root: string): Promise<string[]> =>
  pendingEntries(
    await readOrEmpty(join(root, MEMORY_PATH)),
    await readOrEmpty(join(root, CHANGELOG_PATH))
  ).map((entry) => entry.slug);

/** Computes the next version and changelog text without writing anything */
export const planRelease = async (
  root: string,
  bump: Bump,
  date = today()
): Promise<ReleasePlan> => {
  const changelog = await readOrEmpty(join(root, CHANGELOG_PATH));
  const entries = pendingEntries(
    await readOrEmpty(join(root, MEMORY_PATH)),
    changelog
  );
  const current = await readVersion(root);
  const version = bumpVersion(current, bump);

  return {
    current,
    version,
    slugs: entries.map((entry) => entry.slug),
    changelog: applyRelease(changelog, { version, date, entries }),
  };
};

/** Writes changelog and versions, rebuilds, then commits `chore(release): X.Y.Z` and tags `vX.Y.Z` */
export const runRelease = async ({
  root,
  bump,
  date,
  build,
}: ReleaseOptions): Promise<ReleasePlan> => {
  const branch = git(root, 'branch', '--show-current');

  if (branch !== RELEASE_BRANCH)
    throw new Error(
      `Release runs on ${RELEASE_BRANCH} only (current branch: ${branch || 'detached'}).`
    );

  if (git(root, 'status', '--porcelain') !== '')
    throw new Error(
      'The working tree has uncommitted changes: commit or stash them first.'
    );

  const plan = await planRelease(root, bump, date);

  if (plan.slugs.length === 0)
    throw new Error(
      `Nothing to release: every task in ${MEMORY_PATH} is already in ${CHANGELOG_PATH}.`
    );

  await writeFile(join(root, CHANGELOG_PATH), plan.changelog);
  await writeVersion(root, plan.version);
  build();

  git(root, 'add', '-A');
  git(root, 'commit', '-q', '-m', `chore(release): ${plan.version}`);
  git(root, 'tag', '-a', `v${plan.version}`, '-m', `v${plan.version}`);

  return plan;
};
