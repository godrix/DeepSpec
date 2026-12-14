import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { resolveSpecRoot } from './brand.js';

const ENTRY_PATTERN =
  /^\[(\d{4}-\d{2}-\d{2})\]\s+\[([^\]]+)\]:\s+(.+?)(?:\.\s+Ref:.*)?$/;
const PATHS_PATTERN = /\sRef:\s*\S+\s+·\s+Paths:\s*(.*)$/;
const LESSON_PATTERN = /^- \[([^\]]+)\]\s+(.+)$/;

export type MemoryEntry = {
  date: string;
  slug: string;
  summary: string;
  discarded: boolean;
  /** Paths the task touched (`· Paths:` suffix); empty for lines written before scoping */
  paths: string[];
};

export type MemoryItem = MemoryEntry & { lessons: string[] };

const splitPaths = (raw: string): string[] =>
  raw
    .split(',')
    .map((path) => path.trim())
    .filter((path) => path.length > 0);

/** Parses one `[YYYY-MM-DD] [slug]: summary. Ref: … · Paths: a, b` line; undefined when it does not match */
export const parseMemoryLine = (line: string): MemoryEntry | undefined => {
  const trimmed = line.trim();
  const match = trimmed.match(ENTRY_PATTERN);

  if (!match) return undefined;

  const summaryRaw = match[3].trim();
  const discardedMatch = summaryRaw.match(/^\[discarded\]\s*(.*)$/i);
  const pathsRaw = trimmed.match(PATHS_PATTERN)?.[1];

  return {
    date: match[1],
    slug: match[2],
    summary: discardedMatch
      ? discardedMatch[1].trim() || 'Discarded draft'
      : summaryRaw,
    discarded: Boolean(discardedMatch),
    paths: pathsRaw ? splitPaths(pathsRaw) : [],
  };
};

/** Parses one `- [slug] lesson` line (column 0 only, so template comments are skipped) */
export const parseLessonLine = (
  line: string
): { slug: string; text: string } | undefined => {
  const match = line.match(LESSON_PATTERN);

  return match ? { slug: match[1], text: match[2].trim() } : undefined;
};

/** Every outcome entry with the lessons promoted from the same task */
export const parseMemory = (contents: string): MemoryItem[] => {
  const lines = contents.split('\n');
  const lessons = new Map<string, string[]>();

  for (const line of lines) {
    const lesson = parseLessonLine(line);

    if (lesson)
      lessons.set(lesson.slug, [
        ...(lessons.get(lesson.slug) ?? []),
        lesson.text,
      ]);
  }

  return lines
    .map(parseMemoryLine)
    .filter((entry): entry is MemoryEntry => entry !== undefined)
    .map((entry) => ({ ...entry, lessons: lessons.get(entry.slug) ?? [] }));
};

export const readMemoryContents = async (
  targetDir: string
): Promise<string> => {
  const rootDir = await resolveSpecRoot(targetDir);

  return readFile(join(targetDir, rootDir, 'memory.md'), 'utf8').catch(
    () => ''
  );
};

export const readMemoryEntries = async (
  targetDir: string
): Promise<MemoryItem[]> => parseMemory(await readMemoryContents(targetDir));

export const formatMemory = (entries: MemoryEntry[]): string => {
  if (entries.length === 0) return 'Memory is empty.\n';

  const lines = ['Memory:', ''];

  for (const entry of entries) {
    const mark = entry.discarded ? 'discarded' : 'done';

    lines.push(`- [${entry.date}] ${entry.slug} (${mark}): ${entry.summary}`);
  }

  return `${lines.join('\n')}\n`;
};
