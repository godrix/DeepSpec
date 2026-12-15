import { describe, it, strict } from 'poku';
import {
  applyRelease,
  bumpVersion,
  pendingEntries,
} from '../../../src/release/changelog.js';

const MEMORY = `# DeepSpec Memory

## Archived Tasks

<!--
  [YYYY-MM-DD] [slug]: one-line outcome summary. Ref: specs/archive/[slug] · Paths: src/a.ts
-->

[2026-12-01] [old-task]: Old work already released. Ref: specs/archive/old-task · Paths: src/a.ts
[2026-12-10] [new-task]: Adds the \`thing\` hook. Ref: specs/archive/new-task · Paths: src/b.ts
[2026-12-11] [dropped-task]: [discarded] Not needed. Ref: specs/archive/dropped-task
[2026-12-12] [other-task]: Fixes the other thing. Ref: specs/archive/other-task

## Lessons

- [new-task] a lesson that must not become a changelog entry
`;

const CHANGELOG = `# Changelog

Intro text.

## [Unreleased]

### Added

- Hand-written note.

### Fixed

- A fix.

## [1.2.0] — 2026-12-01

### Tasks

- **old-task** — Old work already released.
`;

describe('AC-1: unreleased entries come from memory', () => {
  it('selects completed slugs not yet in the changelog, in memory order', () => {
    strict.deepStrictEqual(
      pendingEntries(MEMORY, CHANGELOG).map((entry) => entry.slug),
      ['new-task', 'other-task']
    );
  });

  it('returns nothing when every completed slug is released', () => {
    const released = `${CHANGELOG}\n- **new-task** — x\n- **other-task** — y\n`;

    strict.deepStrictEqual(pendingEntries(MEMORY, released), []);
  });

  it('treats an empty or missing changelog as nothing released', () => {
    strict.strictEqual(pendingEntries(MEMORY, '').length, 3);
  });
});

describe('AC-2 / AC-3: release section', () => {
  const entries = pendingEntries(MEMORY, CHANGELOG);
  const result = applyRelease(CHANGELOG, {
    version: '1.3.0',
    date: '2026-12-14',
    entries,
  });

  it('opens a fresh empty [Unreleased] above the new version', () => {
    strict.ok(
      result.includes('## [Unreleased]\n\n## [1.3.0] — 2026-12-14\n\n'),
      result
    );
  });

  it('lists the tasks with slug and summary', () => {
    strict.ok(
      result.includes(
        '### Tasks\n\n- **new-task** — Adds the `thing` hook.\n- **other-task** — Fixes the other thing.\n'
      ),
      result
    );
  });

  it('moves the hand-written notes into the new version unchanged', () => {
    const section = result.slice(
      result.indexOf('## [1.3.0]'),
      result.indexOf('## [1.2.0]')
    );

    strict.ok(section.includes('### Added\n\n- Hand-written note.'));
    strict.ok(section.includes('### Fixed\n\n- A fix.'));
    strict.ok(section.indexOf('### Fixed') < section.indexOf('### Tasks'));
  });

  it('keeps the header and older versions', () => {
    strict.ok(result.startsWith('# Changelog\n\nIntro text.\n\n'));
    strict.ok(result.endsWith('- **old-task** — Old work already released.\n'));
  });

  it('marks the new slugs as released', () => {
    strict.deepStrictEqual(pendingEntries(MEMORY, result), []);
  });

  it('creates the sections when the changelog has no [Unreleased]', () => {
    const created = applyRelease('# Changelog\n', {
      version: '0.1.0',
      date: '2026-12-14',
      entries,
    });

    strict.ok(
      created.startsWith(
        '# Changelog\n\n## [Unreleased]\n\n## [0.1.0] — 2026-12-14\n\n### Tasks\n\n- **new-task**'
      ),
      created
    );
  });
});

describe('AC-4: semver bump', () => {
  it('bumps major, minor and patch', () => {
    strict.strictEqual(bumpVersion('5.2.0', 'minor'), '5.3.0');
    strict.strictEqual(bumpVersion('5.2.7', 'major'), '6.0.0');
    strict.strictEqual(bumpVersion('5.2.0', 'patch'), '5.2.1');
  });

  it('rejects a version that is not x.y.z', () => {
    strict.throws(() => bumpVersion('5.2', 'minor'));
  });
});
