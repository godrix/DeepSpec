import { describe, it, strict } from 'poku';
import { loadAssets } from '../../../src/core/assets.js';
import {
  readPluginMeta,
  readPluginScripts,
} from '../../../src/plugin/build.js';
import { buildPluginFiles } from '../../../src/plugin/plugin-build.js';
import { createProvider } from '../../../src/providers/create-provider.js';
import { AGENT_SPECS } from '../../../src/providers/registry.js';
import { packageRoot } from '../spec/__utils__.js';

const [assets, pluginScripts, meta] = await Promise.all([
  loadAssets(packageRoot),
  readPluginScripts(packageRoot),
  readPluginMeta(packageRoot),
]);

const offenders = (
  files: { relativePath: string; contents: string }[],
  foreign: string[]
): string[] =>
  files.flatMap((file) =>
    foreign
      .filter((text) => file.contents.includes(text))
      .map((text) => `${file.relativePath}: ${text}`)
  );

describe('AC-5: distributions stay independent', () => {
  it('plugin skills never send the user to the CLI or skill paths', () => {
    const skills = buildPluginFiles(assets, pluginScripts, meta).filter(
      (file) => file.relativePath.endsWith('SKILL.md')
    );

    strict.deepStrictEqual(
      offenders(skills, ['npx deep-spec', './.deepspec/hooks/', '<skill-dir>']),
      []
    );
  });

  it('CLI commands never mention plugin or standalone-skill paths', () => {
    const commands = AGENT_SPECS.flatMap((spec) =>
      createProvider(spec).buildCommands(assets)
    );

    strict.deepStrictEqual(
      offenders(commands, ['${CLAUDE_PLUGIN_ROOT}', '<skill-dir>']),
      []
    );
  });
});
