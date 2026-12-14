import { COMMAND_PREFIX } from '../core/brand.js';

export type Replacement = {
  from: string | RegExp;
  to: string;
  /** Fail the build when the pattern is missing, so source drift is caught */
  required?: boolean;
};

/**
 * Rewrites that move hook and template calls from the CLI layout
 * (`./.deepspec/hooks/`, `.deepspec/templates/`) to a bundled `root`
 * (`${CLAUDE_PLUGIN_ROOT}`, `<skill-dir>`, …).
 */
export const bundledPathRewrites = (root: string): Replacement[] => [
  { from: /\.\/\.deepspec\/hooks\//g, to: `${root}/scripts/` },
  { from: /`\.deepspec\/hooks\//g, to: `\`${root}/scripts/` },
  { from: /`\.deepspec\/templates\//g, to: `\`${root}/templates/` },
];

/** Matches `/deepspec.<command>`; group 1 is the command key */
export const COMMAND_REFERENCE = new RegExp(
  `/${COMMAND_PREFIX}\\.([a-z-]+)`,
  'g'
);

export const apply = (
  contents: string,
  replacements: Replacement[],
  label: string
): string =>
  replacements.reduce((text, { from, to, required }) => {
    const found =
      typeof from === 'string' ? text.includes(from) : from.test(text);

    if (typeof from !== 'string') from.lastIndex = 0;

    if (required && !found)
      throw new Error(
        `Distribution build: expected text not found in ${label}: ${String(from)}`
      );

    return typeof from === 'string'
      ? text.replaceAll(from, to)
      : text.replace(from, to);
  }, contents);
