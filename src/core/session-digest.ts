import type { IndexEntry } from './task-index.js';

const MAX_LISTED = 5;

const list = (entries: IndexEntry[]): string => {
  const shown = entries
    .slice(0, MAX_LISTED)
    .map((entry) => entry.slug)
    .join(', ');
  const more =
    entries.length > MAX_LISTED ? ` (+${entries.length - MAX_LISTED})` : '';

  return `${shown}${more}`;
};

/** Compact, deterministic summary of the pipeline for session context */
export const renderDigest = (entries: IndexEntry[]): string => {
  const review = entries.filter(
    (entry) => entry.stage === 'active' && entry.status === '[IN REVIEW]'
  );
  const active = entries.filter(
    (entry) => entry.stage === 'active' && entry.status !== '[IN REVIEW]'
  );
  const drafts = entries.filter((entry) => entry.stage === 'draft');
  const archived = entries.filter((entry) => entry.stage === 'archive');
  const waiting = entries.filter(
    (entry) => entry.stage !== 'archive' && entry.openQuestions > 0
  );

  const lines = [
    `DeepSpec is set up in this project (.deepspec/). Pipeline: ${review.length} in review, ${active.length} active, ${drafts.length} drafts, ${archived.length} archived.`,
  ];

  if (review.length > 0)
    lines.push(
      `- In review, waiting for the user's OK to archive: ${list(review)}`
    );

  if (active.length > 0) lines.push(`- Active: ${list(active)}`);

  if (drafts.length > 0) lines.push(`- Drafts: ${list(drafts)}`);

  if (waiting.length > 0)
    lines.push(
      `- Open questions waiting for the user: ${waiting
        .slice(0, MAX_LISTED)
        .map((entry) => `${entry.slug} (${entry.openQuestions})`)
        .join(', ')}`
    );

  lines.push(
    'Before planning or changing code here, read .deepspec/INDEX.md and follow the deep-spec skill.'
  );

  return `${lines.join('\n')}\n`;
};
