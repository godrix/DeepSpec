import type { TaskStage } from '../types/core.js';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { resolveSpecRoot, specsDir } from './brand.js';
import { ensureDir, writeFileOverwrite } from './fs-actions.js';
import { readMemoryEntries } from './memory-view.js';
import { parseStatus } from './status.js';
import { stageFolderName } from './task-locate.js';
import { loadTrackingMap } from './tracking.js';

export const INDEX_FILE = 'INDEX.md';

const SUMMARY_LIMIT = 140;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TEMPLATE_SUMMARY = 'One paragraph describing the technical solution';

export type IndexEntry = {
  slug: string;
  stage: TaskStage;
  status: string;
  title: string;
  summary: string;
  openQuestions: number;
  started?: string;
  completed?: string;
  /** Worktree branch (worktree mode); shown for active tasks */
  branch?: string;
};

const readOptional = async (path: string): Promise<string> =>
  readFile(path, 'utf8').catch(() => '');

const clip = (text: string): string => {
  const clean = text.replace(/\s+/g, ' ').replace(/\|/g, '\\|').trim();

  return clean.length > SUMMARY_LIMIT
    ? `${clean.slice(0, SUMMARY_LIMIT - 1).trimEnd()}…`
    : clean;
};

const titleOf = (approach: string, slug: string): string => {
  const match = approach.match(/^#\s*\[A\]\s*APPROACH\s*[—-]\s*(.+)$/m);
  const title = match?.[1]?.trim();

  return title && title !== '[name]' ? title : slug;
};

const summaryOf = (approach: string): string => {
  const section = approach.match(
    /(?:^|\n)## Summary\n([\s\S]*?)(?=\n## |$)/
  )?.[1];

  if (!section) return '';

  const paragraph = section
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('>'))
    .find((line) => !line.startsWith('<!--'));

  if (!paragraph || paragraph.startsWith(TEMPLATE_SUMMARY)) return '';

  return clip(paragraph);
};

const dateField = (report: string, field: string): string | undefined => {
  const value = report.match(
    new RegExp(`\\*\\*${field}:\\*\\*[ \\t]*(\\S*)`)
  )?.[1];

  return value && DATE_PATTERN.test(value) ? value : undefined;
};

/** Counts `**Status:** open` entries in OPEN_QUESTIONS.md, ignoring HTML comments */
export const countOpenQuestions = (contents: string): number =>
  contents.replace(/<!--[\s\S]*?-->/g, '').match(/\*\*Status:\*\*\s*open\b/gi)
    ?.length ?? 0;

const readStage = async (
  specsPath: string,
  stage: TaskStage
): Promise<IndexEntry[]> => {
  const stagePath = join(specsPath, stageFolderName(stage));
  const entries = await readdir(stagePath, { withFileTypes: true }).catch(
    () => []
  );

  return Promise.all(
    entries
      .filter((entry) => entry.isDirectory())
      .map(async (entry) => {
        const folder = join(stagePath, entry.name);
        const [approach, report, questions] = await Promise.all([
          readOptional(join(folder, 'APPROACH.md')),
          readOptional(join(folder, 'COMPLETION_REPORT.md')),
          readOptional(join(folder, 'OPEN_QUESTIONS.md')),
        ]);

        return {
          slug: entry.name,
          stage,
          status: parseStatus(report),
          title: titleOf(approach, entry.name),
          summary: summaryOf(approach),
          openQuestions: countOpenQuestions(questions),
          started: dateField(report, 'Started'),
          completed:
            dateField(report, 'Completed') ?? dateField(report, 'Discarded'),
        };
      })
  );
};

/** Collects every task across stages; archived summaries prefer the memory.md outcome line */
export const collectIndexEntries = async (
  targetDir: string
): Promise<IndexEntry[]> => {
  const rootDir = await resolveSpecRoot(targetDir);
  const specsPath = specsDir(targetDir, rootDir);
  const [stages, memory, tracking] = await Promise.all([
    Promise.all(
      (['draft', 'active', 'archive'] as TaskStage[]).map((stage) =>
        readStage(specsPath, stage)
      )
    ),
    readMemoryEntries(targetDir),
    loadTrackingMap(targetDir),
  ]);
  const outcomes = new Map(memory.map((entry) => [entry.slug, entry]));
  const branches = new Map(
    tracking.entries.map((entry) => [entry.name, entry.branch])
  );

  return stages
    .flat()
    .map((entry) => {
      const outcome = outcomes.get(entry.slug);
      const branch = branches.get(entry.slug);

      if (entry.stage === 'active' && branch) return { ...entry, branch };
      if (entry.stage !== 'archive' || !outcome) return entry;

      return {
        ...entry,
        summary: clip(outcome.summary) || entry.summary,
        completed: entry.completed ?? outcome.date,
      };
    })
    .toSorted((left, right) => left.slug.localeCompare(right.slug));
};

type Section = {
  heading: string;
  match: (entry: IndexEntry) => boolean;
  dateLabel: string;
  dateOf: (entry: IndexEntry) => string | undefined;
};

const SECTIONS: Section[] = [
  {
    heading: 'In review — awaiting user approval',
    match: (entry) =>
      entry.stage === 'active' && entry.status === '[IN REVIEW]',
    dateLabel: 'Started',
    dateOf: (entry) => entry.started,
  },
  {
    heading: 'Active',
    match: (entry) =>
      entry.stage === 'active' && entry.status !== '[IN REVIEW]',
    dateLabel: 'Started',
    dateOf: (entry) => entry.started,
  },
  {
    heading: 'Drafts',
    match: (entry) => entry.stage === 'draft',
    dateLabel: 'Created',
    dateOf: (entry) => entry.started,
  },
  {
    heading: 'Archive',
    match: (entry) => entry.stage === 'archive',
    dateLabel: 'Closed',
    dateOf: (entry) => entry.completed,
  },
];

const row = (entry: IndexEntry, section: Section): string => {
  const link = `[${entry.slug}](specs/${stageFolderName(entry.stage)}/${entry.slug}/)`;
  const questions = entry.openQuestions > 0 ? `${entry.openQuestions}` : '—';
  const text = entry.summary || (entry.title !== entry.slug ? entry.title : '');
  const branch = entry.branch ? `\`⎇ ${entry.branch}\`` : '';
  const summary =
    [branch, text].filter((part) => part.length > 0).join(' · ') || '—';

  return `| ${link} | \`${entry.status}\` | ${questions} | ${section.dateOf(entry) ?? '—'} | ${summary} |`;
};

/** Renders INDEX.md deterministically (no timestamps) so regeneration is idempotent */
export const renderIndex = (entries: IndexEntry[]): string => {
  const lines = [
    '# DeepSpec Index',
    '',
    '> **Generated** by the DeepSpec `index` hook (run by `track`/`repair`) — do not edit by hand.',
    '> Agents: read this file first to find tasks; open a task folder only when it is relevant.',
    '',
    '## Project context',
    '',
    '- [AGENTS.md](AGENTS.md) — stack, standards, repository map',
    '- `memory.md` — archived outcomes and lessons. Do not read it whole: query it with the `recall` hook when the work touches past tasks',
    '',
  ];

  for (const section of SECTIONS) {
    const bucket = entries.filter(section.match);

    lines.push(`## ${section.heading} (${bucket.length})`, '');

    if (bucket.length === 0) {
      lines.push('_None._', '');
      continue;
    }

    lines.push(
      `| Task | Status | Open Q | ${section.dateLabel} | Summary |`,
      '| ---- | ------ | ------ | ------- | ------- |',
      ...bucket.map((entry) => row(entry, section)),
      ''
    );
  }

  return `${lines.join('\n').trimEnd()}\n`;
};

/** Regenerates `.deepspec/INDEX.md` from the filesystem and returns its contents */
export const refreshIndex = async (targetDir: string): Promise<string> => {
  const rootDir = await resolveSpecRoot(targetDir);
  const contents = renderIndex(await collectIndexEntries(targetDir));

  await ensureDir(join(targetDir, rootDir));
  await writeFileOverwrite(join(targetDir, rootDir, INDEX_FILE), contents);

  return contents;
};
