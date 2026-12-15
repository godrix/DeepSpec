import { parseMemory, type MemoryItem } from '../core/memory-view.js';

export type Bump = 'major' | 'minor' | 'patch';

export type ReleaseInput = {
  version: string;
  date: string;
  entries: MemoryItem[];
};

const UNRELEASED_HEADING = '## [Unreleased]';
const VERSION_HEADING = /^## \[/m;

const escapeRegExp = (text: string): string =>
  text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A slug is released once the changelog lists it as `**slug**` */
const isReleased = (changelog: string, slug: string): boolean =>
  new RegExp(`\\*\\*${escapeRegExp(slug)}\\*\\*`).test(changelog);

/** Completed memory entries whose slug the changelog does not list yet, in memory order */
export const pendingEntries = (
  memory: string,
  changelog: string
): MemoryItem[] =>
  parseMemory(memory).filter(
    (entry) => !entry.discarded && !isReleased(changelog, entry.slug)
  );

/** The memory parser drops the period before `Ref:`; put it back */
const sentence = (summary: string): string =>
  /[.!?]$/.test(summary) ? summary : `${summary}.`;

export const renderTasks = (entries: MemoryItem[]): string =>
  entries.length === 0
    ? ''
    : `### Tasks\n\n${entries
        .map((entry) => `- **${entry.slug}** — ${sentence(entry.summary)}`)
        .join('\n')}\n`;

/** Splits the changelog into the text before `[Unreleased]`, its body, and the older versions */
const splitUnreleased = (
  changelog: string
): { head: string; body: string; rest: string } => {
  const start = changelog.indexOf(UNRELEASED_HEADING);

  if (start === -1) {
    const next = changelog.search(VERSION_HEADING);
    const cut = next === -1 ? changelog.length : next;

    return {
      head: changelog.slice(0, cut),
      body: '',
      rest: changelog.slice(cut),
    };
  }

  const afterHeading = start + UNRELEASED_HEADING.length;
  const next = changelog.slice(afterHeading).search(VERSION_HEADING);
  const end = next === -1 ? changelog.length : afterHeading + next;

  return {
    head: changelog.slice(0, start),
    body: changelog.slice(afterHeading, end),
    rest: changelog.slice(end),
  };
};

/**
 * Promotes `[Unreleased]` to `[version] — date`, appends the task list from memory,
 * and leaves a fresh empty `[Unreleased]` on top. Hand-written notes are kept as they are.
 */
export const applyRelease = (
  changelog: string,
  { version, date, entries }: ReleaseInput
): string => {
  const { head, body, rest } = splitUnreleased(changelog);
  const blocks = [body.trim(), renderTasks(entries).trim()].filter(Boolean);
  const section = `## [${version}] — ${date}\n\n${blocks.join('\n\n')}\n`;
  const top = head.trimEnd();

  return [
    `${top}${top ? '\n\n' : ''}${UNRELEASED_HEADING}\n\n`,
    section,
    rest ? `\n${rest.trimStart()}` : '',
  ].join('');
};

export const bumpVersion = (version: string, bump: Bump): string => {
  const match = version.match(/^(\d+)\.(\d+)\.(\d+)$/);

  if (!match) throw new Error(`Not a x.y.z version: ${version}`);

  const [major, minor, patch] = match.slice(1).map(Number);

  if (bump === 'major') return `${major + 1}.0.0`;
  if (bump === 'minor') return `${major}.${minor + 1}.0`;

  return `${major}.${minor}.${patch + 1}`;
};
