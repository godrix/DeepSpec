import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { resolveSpecRoot } from './brand.js';
import { ensureDir } from './fs-actions.js';
import type { MemoryEntry } from './memory-view.js';
import { parseLessonLine, parseMemoryLine } from './memory-view.js';
import { loadTrackingMap } from './tracking.js';

const ARCHIVED_HEADING = '## Archived Tasks';
const LESSONS_HEADING = '## Lessons';
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const EMPTY_MEMORY = `# DeepSpec Memory\n\n${ARCHIVED_HEADING}\n\n${LESSONS_HEADING}\n`;

export type MemoryRecord = {
  slug: string;
  /** Required the first time a slug is recorded; omit to update only lessons */
  outcome?: string;
  date: string;
  discarded?: boolean;
  /** Replaces the slug's lessons when non-empty; omitted keeps them */
  lessons?: string[];
  /** Files/folders the task touched; omitted keeps the existing ones */
  paths?: string[];
  /** Lessons of this slug to remove (matched case-insensitively, prefix allowed) */
  forget?: string[];
};

export type MemoryUpsert = {
  contents: string;
  line: string;
  replaced: boolean;
  lessons: number;
  forgotten: number;
};

const today = (): string => new Date().toISOString().slice(0, 10);

/** Collapses whitespace and drops trailing periods (the line format adds its own) */
const cleanText = (text: string): string =>
  text.replace(/\s+/g, ' ').trim().replace(/\.+$/, '').trim();

const cleanLesson = (slug: string, lesson: string): string =>
  cleanText(
    lesson
      .trim()
      .replace(/^-\s*/, '')
      .replace(new RegExp(`^\\[${escapeRegExp(slug)}\\]\\s*`), '')
  );

const escapeRegExp = (text: string): string =>
  text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const isHeading = (line: string): boolean => /^##?\s/.test(line);

const cleanPaths = (paths: string[]): string[] => [
  ...new Set(
    paths
      .map((path) => path.trim().replace(/^\.\//, '').replace(/\/+$/, ''))
      .filter((path) => path.length > 0 && !path.includes(','))
  ),
];

export const formatOutcomeLine = (
  record: MemoryRecord & { outcome: string }
): string => {
  const summary = cleanText(record.outcome);
  const body = record.discarded ? `[discarded] ${summary}` : summary;
  const paths = cleanPaths(record.paths ?? []);
  const scope = paths.length > 0 ? ` · Paths: ${paths.join(', ')}` : '';

  return `[${record.date}] [${record.slug}]: ${body}. Ref: specs/archive/${record.slug}${scope}`;
};

/** Merges the record with the slug's current entry: missing fields keep their stored value */
const resolveRecord = (
  record: MemoryRecord,
  current: MemoryEntry | undefined
): MemoryRecord & { outcome: string } => {
  if (record.outcome !== undefined)
    return {
      ...record,
      outcome: record.outcome,
      paths: record.paths ?? current?.paths,
    };

  if (!current)
    throw new Error(
      `memory has no entry for "${record.slug}" — pass an \`outcome\` to create it`
    );

  return {
    ...record,
    outcome: current.summary,
    date: current.date,
    discarded: current.discarded,
    paths: record.paths ?? current.paths,
  };
};

const sameLesson = (lesson: string, target: string): boolean => {
  const left = cleanText(lesson).toLowerCase();
  const right = cleanText(target).toLowerCase();

  return right.length > 0 && left.startsWith(right);
};

/** Index of the first line after `start` that opens another section */
const sectionEnd = (lines: string[], start: number): number => {
  const next = lines.findIndex(
    (line, index) => index > start && isHeading(line)
  );

  return next === -1 ? lines.length : next;
};

/** Last non-blank line index inside a section, or the heading itself */
const lastContentLine = (lines: string[], start: number): number => {
  for (let index = sectionEnd(lines, start) - 1; index > start; index--)
    if (lines[index].trim().length > 0) return index;

  return start;
};

/** Inserts `items` after `anchor`, separated by a blank line unless the anchor is a sibling item */
const insertAfter = (
  lines: string[],
  anchor: number,
  items: string[],
  isSibling: (line: string) => boolean
): void => {
  const glue = isSibling(lines[anchor]) ? [] : [''];
  const after = lines[anchor + 1];
  const tail = after === undefined || after.trim().length > 0 ? [''] : [];

  lines.splice(anchor + 1, 0, ...glue, ...items, ...tail);
};

const ensureSkeleton = (contents: string): string[] => {
  const lines = (contents.trim().length > 0 ? contents : EMPTY_MEMORY)
    .replace(/\r\n/g, '\n')
    .split('\n');

  if (!lines.includes(LESSONS_HEADING)) {
    while (lines.length > 0 && lines[lines.length - 1].trim() === '')
      lines.pop();
    lines.push('', LESSONS_HEADING, '');
  }

  if (!lines.includes(ARCHIVED_HEADING))
    lines.splice(lines.indexOf(LESSONS_HEADING), 0, ARCHIVED_HEADING, '');

  return lines;
};

/**
 * Writes the outcome line under `## Archived Tasks` (replacing an existing line for the same slug)
 * and, when lessons are given, replaces the slug's lessons under `## Lessons`. Pure and idempotent.
 */
export const upsertMemory = (
  contents: string,
  record: MemoryRecord
): MemoryUpsert => {
  const lines = ensureSkeleton(contents);
  const existing = lines.findIndex(
    (candidate) => parseMemoryLine(candidate)?.slug === record.slug
  );
  const resolved = resolveRecord(
    record,
    existing === -1 ? undefined : parseMemoryLine(lines[existing])
  );
  const line = formatOutcomeLine(resolved);

  if (existing !== -1) lines[existing] = line;
  else {
    const archived = lines.indexOf(ARCHIVED_HEADING);

    insertAfter(
      lines,
      lastContentLine(lines, archived),
      [line],
      (candidate) => parseMemoryLine(candidate) !== undefined
    );
  }

  const lessons = (record.lessons ?? [])
    .map((lesson) => cleanLesson(record.slug, lesson))
    .filter((lesson) => lesson.length > 0)
    .map((lesson) => `- [${record.slug}] ${lesson}`);

  if (lessons.length > 0) {
    const prefix = `- [${record.slug}] `;

    for (let index = lines.length - 1; index >= 0; index--)
      if (lines[index].startsWith(prefix)) lines.splice(index, 1);

    const heading = lines.indexOf(LESSONS_HEADING);

    insertAfter(lines, lastContentLine(lines, heading), lessons, (candidate) =>
      candidate.startsWith('- [')
    );
  }

  let forgotten = 0;

  for (let index = lines.length - 1; index >= 0; index--) {
    const lesson = parseLessonLine(lines[index]);

    if (
      lesson?.slug === record.slug &&
      (record.forget ?? []).some((target) => sameLesson(lesson.text, target))
    ) {
      lines.splice(index, 1);
      forgotten++;
    }
  }

  return {
    contents: `${lines.join('\n').trimEnd()}\n`,
    line,
    replaced: existing !== -1,
    lessons: lessons.length,
    forgotten,
  };
};

/** Validates a raw hook payload into a MemoryRecord */
export const parseMemoryPayload = (payload: string): MemoryRecord => {
  const parsed = JSON.parse(payload) as Record<string, unknown>;
  const { slug, outcome, date, discarded, lessons, paths, forget } = parsed;
  const stringList = (value: unknown): value is string[] =>
    Array.isArray(value) && value.every((item) => typeof item === 'string');

  if (typeof slug !== 'string' || !/^[^\s[\]]+$/.test(slug))
    throw new Error('memory input needs a `slug` without spaces or brackets');

  if (
    outcome !== undefined &&
    (typeof outcome !== 'string' || cleanText(outcome).length === 0)
  )
    throw new Error('memory `outcome` must be a non-empty string');

  if (
    date !== undefined &&
    (typeof date !== 'string' || !DATE_PATTERN.test(date))
  )
    throw new Error('memory `date` must be YYYY-MM-DD');

  for (const [name, value] of Object.entries({ lessons, paths, forget }))
    if (value !== undefined && !stringList(value))
      throw new Error(`memory \`${name}\` must be an array of strings`);

  if (outcome === undefined && lessons === undefined && forget === undefined)
    throw new Error('memory input needs an `outcome`, `lessons`, or `forget`');

  return {
    slug,
    outcome: outcome as string | undefined,
    date: (date as string | undefined) ?? today(),
    discarded: discarded === true,
    lessons: lessons as string[] | undefined,
    paths: paths as string[] | undefined,
    forget: forget as string[] | undefined,
  };
};

/** Paths registered for the slug in tracking.json (empty when unknown) */
const trackedPaths = async (
  targetDir: string,
  slug: string
): Promise<string[]> => {
  const map = await loadTrackingMap(targetDir).catch(() => undefined);

  return map?.entries.find((entry) => entry.name === slug)?.paths ?? [];
};

/** Reads, upserts and writes `.deepspec/memory.md`; paths default to tracking.json */
export const recordMemory = async (
  targetDir: string,
  record: MemoryRecord
): Promise<MemoryUpsert> => {
  const rootDir = await resolveSpecRoot(targetDir);
  const memoryPath = join(targetDir, rootDir, 'memory.md');
  const existing = await readFile(memoryPath, 'utf8').catch(() => '');
  const tracked =
    record.paths === undefined && record.outcome !== undefined
      ? await trackedPaths(targetDir, record.slug)
      : [];
  const result = upsertMemory(
    existing,
    tracked.length > 0 ? { ...record, paths: tracked } : record
  );

  if (result.contents !== existing) {
    await ensureDir(join(targetDir, rootDir));
    await writeFile(memoryPath, result.contents, 'utf8');
  }

  return result;
};
