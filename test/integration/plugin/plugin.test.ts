import { readFile } from 'node:fs/promises';
import { describe, it, strict } from 'poku';
import { loadAssets } from '../../../src/core/assets.js';
import { renderDigest } from '../../../src/core/session-digest.js';
import { readPluginMeta, readPluginScripts } from '../../../src/plugin/build.js';
import {
  buildPluginFiles,
  PLUGIN_NAME,
} from '../../../src/plugin/plugin-build.js';
import { packageRoot } from '../spec/__utils__.js';

const [assets, scripts, meta] = await Promise.all([
  loadAssets(packageRoot),
  readPluginScripts(packageRoot),
  readPluginMeta(packageRoot),
]);
const files = buildPluginFiles(assets, scripts, meta);
const byPath = new Map(files.map((file) => [file.relativePath, file.contents]));
const skills = files.filter((file) => file.relativePath.endsWith('SKILL.md'));

describe('Claude Code plugin build', () => {
  it('emits one skill per command plus the orchestrator', () => {
    strict.strictEqual(
      skills.length,
      Object.keys(assets.commands).length + 1
    );
  });

  it('leaves no npm-install paths or dotted command names in skills', () => {
    for (const skill of skills) {
      strict(
        !skill.contents.includes('./.deepspec/hooks/'),
        `${skill.relativePath} still points at project hooks`
      );
      strict(
        !/\/deepspec\.[a-z]/.test(skill.contents),
        `${skill.relativePath} still uses /deepspec.<command>`
      );
    }
  });

  it('references only scripts that ship with the plugin', () => {
    const shipped = new Set(
      files
        .filter((file) => file.relativePath.startsWith('plugin/scripts/'))
        .map((file) => file.relativePath.slice('plugin/scripts/'.length))
    );

    for (const skill of skills) {
      const referenced = skill.contents.matchAll(
        /\$\{CLAUDE_PLUGIN_ROOT\}\/scripts\/([a-z-]+\.mjs)/g
      );

      for (const [, script] of referenced)
        strict(shipped.has(script), `${skill.relativePath} → ${script}`);
    }

    strict(shipped.has('scaffold.mjs'));
    strict(shipped.has('session-start.mjs'));
  });

  it('names skills without the dotted prefix', () => {
    const createTask = byPath.get('plugin/skills/create-task/SKILL.md') ?? '';

    strict(createTask.includes('\nname: create-task\n'));
  });

  it('keeps plugin and marketplace in sync with package.json', async () => {
    const pkg: { version: string } = JSON.parse(
      await readFile(new URL('package.json', packageRoot), 'utf8')
    );
    const plugin = JSON.parse(
      byPath.get('plugin/.claude-plugin/plugin.json') ?? '{}'
    );
    const marketplace = JSON.parse(
      byPath.get('.claude-plugin/marketplace.json') ?? '{}'
    );

    strict.strictEqual(plugin.name, PLUGIN_NAME);
    strict.strictEqual(plugin.version, pkg.version);
    strict.strictEqual(marketplace.plugins[0].name, PLUGIN_NAME);
    strict.strictEqual(marketplace.plugins[0].source, './plugin');
  });

  it('wires the SessionStart hook to a shipped script', () => {
    const hooks = byPath.get('plugin/hooks/hooks.json') ?? '';

    strict(hooks.includes('scripts/session-start.mjs'));
  });

  it('runs the SessionStart hook in exec form, without a shell (AC-2)', () => {
    const hooks = JSON.parse(byPath.get('plugin/hooks/hooks.json') ?? '{}');
    const hook = hooks.hooks.SessionStart[0].hooks[0];

    strict.strictEqual(hook.type, 'command');
    strict.strictEqual(hook.command, 'node');
    strict.deepStrictEqual(hook.args, [
      '${CLAUDE_PLUGIN_ROOT}/scripts/session-start.mjs',
    ]);
  });

  it('discloses everything it runs in the README (directory submission)', () => {
    const readme = byPath.get('plugin/README.md') ?? '';

    for (const fact of [
      '## What it runs',
      'SessionStart',
      '.deepspec/',
      'git worktree',
      'gh pr create',
      'no network',
      'telemetry',
    ])
      strict(readme.includes(fact), `README must mention ${fact}`);

    strict(readme.split(/\s+/).filter(Boolean).length >= 40);
  });
});

describe('session digest', () => {
  it('highlights what waits for the user', () => {
    const digest = renderDigest([
      {
        slug: 'ship-it',
        stage: 'active',
        status: '[IN REVIEW]',
        title: 'Ship it',
        summary: '',
        openQuestions: 2,
      },
      {
        slug: 'idea',
        stage: 'draft',
        status: '[PENDING]',
        title: 'Idea',
        summary: '',
        openQuestions: 0,
      },
    ]);

    strict(digest.includes('1 in review, 0 active, 1 drafts'));
    strict(digest.includes("waiting for the user's OK to archive: ship-it"));
    strict(digest.includes('ship-it (2)'));
  });
});
