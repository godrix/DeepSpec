import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { resolveSpecRoot } from './brand.js';
import { ensureDir } from './fs-actions.js';
import { parseMemoryLine } from './memory-view.js';

const ARCHIVED_HEADING = '## Archived Tasks';
const LESSONS_HEADING = '## Lessons';
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const EMPTY_MEMORY = `# DeepSpec Memory\n\n${ARCHIVED_HEADING}\n\n${LESSONS_HEADING}\n`;

export type MemoryRecord = {
  slug: string;
  outcome: string;
  date: string;
  discarded?: boolean;
  lessons?: string[];
};

export type MemoryUpsert = {
  contents: string;
  line: string;
  replaced: boolean;
  lessons: number;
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

export const formatOutcomeLine = (record: MemoryRecord): string => {
  const summary = cleanText(record.outcome);
  const body = record.discarded ? `[discarded] ${summary}` : summary;

  return `[${record.date}] [${record.slug}]: ${body}. Ref: specs/archive/${record.slug}`;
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
  const line = formatOutcomeLine(record);
  const existing = lines.findIndex(
    (candidate) => parseMemoryLine(candidate)?.slug === record.slug
  );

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

  return {
    contents: `${lines.join('\n').trimEnd()}\n`,
    line,
    replaced: existing !== -1,
    lessons: lessons.length,
  };
};

/** Validates a raw hook payload into a MemoryRecord */
export const parseMemoryPayload = (payload: string): MemoryRecord => {
  const parsed = JSON.parse(payload) as Record<string, unknown>;
  const { slug, outcome, date, discarded, lessons } = parsed;

  if (typeof slug !== 'string' || !/^[^\s[\]]+$/.test(slug))
    throw new Error('memory input needs a `slug` without spaces or brackets');

  if (typeof outcome !== 'string' || cleanText(outcome).length === 0)
    throw new Error('memory input needs a non-empty `outcome` string');

  if (
    date !== undefined &&
    (typeof date !== 'string' || !DATE_PATTERN.test(date))
  )
    throw new Error('memory `date` must be YYYY-MM-DD');

  if (
    lessons !== undefined &&
    (!Array.isArray(lessons) ||
      lessons.some((item) => typeof item !== 'string'))
  )
    throw new Error('memory `lessons` must be an array of strings');

  return {
    slug,
    outcome,
    date: (date as string | undefined) ?? today(),
    discarded: discarded === true,
    lessons: lessons as string[] | undefined,
  };
};

/** Reads, upserts and writes `.deepspec/memory.md` */
export const recordMemory = async (
  targetDir: string,
  record: MemoryRecord
): Promise<MemoryUpsert> => {
  const rootDir = await resolveSpecRoot(targetDir);
  const memoryPath = join(targetDir, rootDir, 'memory.md');
  const existing = await readFile(memoryPath, 'utf8').catch(() => '');
  const result = upsertMemory(existing, record);

  if (result.contents !== existing) {
    await ensureDir(join(targetDir, rootDir));
    await writeFile(memoryPath, result.contents, 'utf8');
  }

  return result;
};
