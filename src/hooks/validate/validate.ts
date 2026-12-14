import type { ValidationResult } from '../../types/core.js';
import { access, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { resolveSpecRoot } from '../../core/brand.js';
import { readMemoryEntries } from '../../core/memory-view.js';
import { parseStatus } from '../../core/status.js';
import { countOpenQuestions } from '../../core/task-index.js';
import { loadTrackingMap } from '../../core/tracking.js';

/** Lists `- [ ] AC-n` items under `## Acceptance Criteria Status`, ignoring explicitly deferred ones */
export const uncheckedAcceptance = (report: string): string[] => {
  const section = report.match(
    /(?:^|\n)## Acceptance Criteria Status\n([\s\S]*?)(?=\n## |$)/
  )?.[1];

  if (!section) return [];

  return section
    .split('\n')
    .map((line) => line.match(/^\s*-\s*\[ \]\s*(AC-\d+)(.*)$/))
    .filter((match): match is RegExpMatchArray => match !== null)
    .filter((match) => !/deferred/i.test(match[2]))
    .map((match) => match[1]);
};

const VALID_STATUSES = [
  '[PENDING]',
  '[IN PROGRESS]',
  '[IN REVIEW]',
  '[DONE]',
  '[DISCARDED]',
] as const;

const STAGE_FOLDERS = ['drafts', 'active', 'archive'] as const;

const taskDir = (
  targetDir: string,
  slug: string,
  stageFolder: string,
  rootDir: string
): string => join(targetDir, rootDir, 'specs', stageFolder, slug);

const findTaskFolder = async (
  targetDir: string,
  slug: string,
  rootDir: string
): Promise<string | undefined> => {
  for (const stageFolder of STAGE_FOLDERS) {
    try {
      await access(
        join(
          taskDir(targetDir, slug, stageFolder, rootDir),
          'COMPLETION_REPORT.md'
        )
      );

      return stageFolder;
    } catch {
      continue;
    }
  }

  return undefined;
};

export const validateTask = async (
  targetDir: string,
  slug: string,
  expectStatus?: string
): Promise<ValidationResult> => {
  const rootDir = await resolveSpecRoot(targetDir);
  const errors: string[] = [];
  const stageFolder = await findTaskFolder(targetDir, slug, rootDir);

  if (!stageFolder)
    return {
      valid: false,
      slug,
      status: 'missing',
      errors: [`Task "${slug}" not found in drafts, active, or archive`],
      warnings: [],
    };

  const warnings: string[] = [];
  const base = taskDir(targetDir, slug, stageFolder, rootDir);
  const [
    reportContents,
    approachContents,
    businessContents,
    questionsContents,
  ] = await Promise.all([
    readFile(join(base, 'COMPLETION_REPORT.md'), 'utf8'),
    readFile(join(base, 'APPROACH.md'), 'utf8'),
    readFile(join(base, 'BUSINESS_CONTEXT.md'), 'utf8'),
    readFile(join(base, 'OPEN_QUESTIONS.md'), 'utf8').catch(() => ''),
  ]);

  const status = parseStatus(reportContents);

  if (!VALID_STATUSES.includes(status as (typeof VALID_STATUSES)[number]))
    errors.push(`Invalid status: ${status}`);

  if (expectStatus && status !== expectStatus)
    errors.push(`Expected status ${expectStatus}, found ${status}`);

  if (!approachContents.includes('## Execution Plan'))
    errors.push('APPROACH.md missing ## Execution Plan');

  if (!approachContents.includes('# [A] APPROACH'))
    errors.push('APPROACH.md missing title marker');

  if (!businessContents.includes('# [B] BUSINESS CONTEXT'))
    errors.push('BUSINESS_CONTEXT.md missing title marker');

  if (!reportContents.includes('# [C] COMPLETION REPORT'))
    errors.push('COMPLETION_REPORT.md missing title marker');

  const openQuestions = countOpenQuestions(questionsContents);

  if (openQuestions > 0)
    warnings.push(
      `OPEN_QUESTIONS.md has ${openQuestions} open question(s) — resolve or confirm they are non-blocking`
    );

  const pendingAcs = uncheckedAcceptance(reportContents);

  if (pendingAcs.length > 0)
    warnings.push(
      `Acceptance Criteria not checked in COMPLETION_REPORT.md: ${pendingAcs.join(', ')}`
    );

  const tracked = (await loadTrackingMap(targetDir)).entries.find(
    (entry) => entry.name === slug
  );

  if (tracked?.worktree) {
    try {
      await access(tracked.worktree);
    } catch {
      warnings.push(
        `tracking.json points to worktree ${tracked.worktree} (${tracked.branch ?? 'no branch'}), but it does not exist — re-run the worktree hook or clear it with track`
      );
    }
  }

  if (stageFolder === 'archive') {
    const memory = await readMemoryEntries(targetDir);

    if (!memory.some((entry) => entry.slug === slug))
      warnings.push(
        `memory.md has no outcome line for archived task "${slug}" — record it with the memory hook`
      );
  }

  return {
    valid: errors.length === 0,
    slug,
    status,
    errors,
    warnings,
  };
};

export const formatValidation = (result: ValidationResult): string =>
  `${JSON.stringify(result, null, 2)}\n`;

/** Validates A-B-C structure and COMPLETION_REPORT status for a task slug */
export const validate = async (
  targetDir: string,
  payload: string
): Promise<string> => {
  const parsed: unknown = JSON.parse(payload);
  const slug = (parsed as { slug?: unknown }).slug;
  const expectStatus = (parsed as { expectStatus?: unknown }).expectStatus;

  if (typeof slug !== 'string' || slug.length === 0)
    throw new Error('validate input needs a non-empty `slug` string');

  const result = await validateTask(
    targetDir,
    slug,
    typeof expectStatus === 'string' ? expectStatus : undefined
  );

  return formatValidation(result);
};
