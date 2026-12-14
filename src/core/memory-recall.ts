import type { MemoryItem } from './memory-view.js';

export const DEFAULT_RECALL_LIMIT = 5;
export const MAX_RECALL_LIMIT = 20;

const DAY_MS = 24 * 60 * 60 * 1000;

export const NOTE_EMPTY =
  'Memory has nothing on this. Do not guess: read the code or ask the user.';
export const NOTE_FOUND =
  'Hints, not facts: verify each item against the current code before relying on it. If the code disagrees, the code wins — offer to forget the lesson. If you cannot verify an item that matters, ask the user.';

export type RecallQuery = {
  paths?: string[];
  terms?: string[];
  limit?: number;
  now?: Date;
};

export type RecalledEntry = {
  slug: string;
  date: string;
  ageDays: number;
  status: 'done' | 'discarded';
  outcome: string;
  lessons: string[];
  paths: string[];
  ref: string;
};

export type RecallResult = {
  entries: RecalledEntry[];
  /** Matches before applying the limit */
  total: number;
  note: string;
};

const normalizePath = (path: string): string =>
  path.trim().replace(/^\.\//, '').replace(/\/+$/, '');

/** Same path, or one is a folder that contains the other */
const overlaps = (left: string, right: string): boolean =>
  left === right ||
  left.startsWith(`${right}/`) ||
  right.startsWith(`${left}/`);

const pathScore = (item: MemoryItem, query: string[]): number =>
  query.filter((path) =>
    item.paths.some((own) => overlaps(normalizePath(own), path))
  ).length;

const termScore = (item: MemoryItem, terms: string[]): number => {
  const haystack = [item.slug, item.summary, ...item.lessons]
    .join('\n')
    .toLowerCase();

  return terms.filter((term) => haystack.includes(term)).length;
};

const ageInDays = (date: string, now: Date): number =>
  Math.max(
    0,
    Math.floor((now.getTime() - Date.parse(`${date}T00:00:00Z`)) / DAY_MS)
  );

/**
 * Ranks memory items for a query: path overlap first, then keyword hits, then recency.
 * Items matching neither paths nor terms are never returned.
 */
export const recallFrom = (
  items: MemoryItem[],
  query: RecallQuery
): RecallResult => {
  const paths = (query.paths ?? []).map(normalizePath).filter(Boolean);
  const terms = (query.terms ?? [])
    .map((term) => term.trim().toLowerCase())
    .filter(Boolean);
  const limit = Math.min(query.limit ?? DEFAULT_RECALL_LIMIT, MAX_RECALL_LIMIT);
  const now = query.now ?? new Date();

  const ranked = items
    .map((item) => ({
      item,
      byPath: pathScore(item, paths),
      byTerm: termScore(item, terms),
    }))
    .filter(({ byPath, byTerm }) => byPath > 0 || byTerm > 0)
    .toSorted(
      (left, right) =>
        right.byPath - left.byPath ||
        right.byTerm - left.byTerm ||
        right.item.date.localeCompare(left.item.date) ||
        left.item.slug.localeCompare(right.item.slug)
    );

  const entries = ranked.slice(0, limit).map(({ item }) => ({
    slug: item.slug,
    date: item.date,
    ageDays: ageInDays(item.date, now),
    status: item.discarded ? ('discarded' as const) : ('done' as const),
    outcome: item.summary,
    lessons: item.lessons,
    paths: item.paths,
    ref: `specs/archive/${item.slug}`,
  }));

  return {
    entries,
    total: ranked.length,
    note: entries.length > 0 ? NOTE_FOUND : NOTE_EMPTY,
  };
};

/** Validates a raw hook payload into a RecallQuery */
export const parseRecallPayload = (payload: string): RecallQuery => {
  const parsed = JSON.parse(payload) as Record<string, unknown>;
  const { paths, terms, limit } = parsed;
  const stringList = (value: unknown): boolean =>
    Array.isArray(value) && value.every((item) => typeof item === 'string');

  for (const [name, value] of Object.entries({ paths, terms }))
    if (value !== undefined && !stringList(value))
      throw new Error(`recall \`${name}\` must be an array of strings`);

  if (
    limit !== undefined &&
    (typeof limit !== 'number' || !Number.isInteger(limit) || limit < 1)
  )
    throw new Error('recall `limit` must be a positive integer');

  return {
    paths: paths as string[] | undefined,
    terms: terms as string[] | undefined,
    limit: limit as number | undefined,
  };
};
