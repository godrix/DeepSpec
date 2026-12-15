/**
 * Repo-only release tool (not shipped): builds the next changelog section and version from
 * .deepspec/memory.md. Run it with `npm run release`.
 *
 *   release              write changelog + version, build, commit and tag
 *   release --dry-run    print the next version and changelog, write nothing
 *   release --check      exit 1 while memory.md has tasks the changelog does not list
 *   --bump major|minor|patch   default: minor
 */
import { execFileSync } from 'node:child_process';
import type { Bump } from '../src/release/changelog.js';
import {
  CHANGELOG_PATH,
  pendingSlugs,
  planRelease,
  runRelease,
} from '../src/release/release.js';

const BUMPS: Bump[] = ['major', 'minor', 'patch'];

const parseArgs = (argv: string[]) => {
  const bumpIndex = argv.indexOf('--bump');
  const bump = (bumpIndex === -1 ? 'minor' : argv[bumpIndex + 1]) as Bump;

  if (!BUMPS.includes(bump))
    throw new Error(`--bump must be one of ${BUMPS.join(', ')}.`);

  return {
    bump,
    check: argv.includes('--check'),
    dryRun: argv.includes('--dry-run'),
  };
};

const main = async (): Promise<number> => {
  const root = process.cwd();
  const { bump, check, dryRun } = parseArgs(process.argv.slice(2));

  if (check) {
    const slugs = await pendingSlugs(root);

    if (slugs.length === 0) return 0;

    console.error(
      `Unreleased DeepSpec tasks: ${slugs.join(', ')}.\nRun \`npm run release\` (add \`-- --bump major|patch\` if needed), then push again with \`git push --follow-tags\`.`
    );
    return 1;
  }

  if (dryRun) {
    const plan = await planRelease(root, bump);

    console.log(
      `${plan.current} → ${plan.version} (${plan.slugs.length ? plan.slugs.join(', ') : 'no pending tasks'})\n\n--- ${CHANGELOG_PATH} ---\n${plan.changelog}`
    );
    return 0;
  }

  const plan = await runRelease({
    root,
    bump,
    build: () =>
      execFileSync('npm', ['run', 'build'], { cwd: root, stdio: 'inherit' }),
  });

  console.log(
    `Released ${plan.version} (${plan.slugs.join(', ')}): commit and tag v${plan.version} created.\nPush with \`git push --follow-tags\`.`
  );
  return 0;
};

main().then(
  (code) => process.exit(code),
  (error: Error) => {
    console.error(error.message);
    process.exit(1);
  }
);
