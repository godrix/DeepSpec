import { describe, it, strict } from 'poku';
import { loadAssets } from '../../../src/core/assets.js';
import { readDistributionScripts } from '../../../src/distribution/scripts.js';
import { buildSkillFiles, SKILL_DIR } from '../../../src/skill/skill-build.js';
import { packageRoot } from '../spec/__utils__.js';

const [assets, scripts] = await Promise.all([
  loadAssets(packageRoot),
  readDistributionScripts(packageRoot),
]);
const files = buildSkillFiles(assets, scripts);
const paths = new Set(files.map((file) => file.relativePath));
/** Instructions the agent reads; templates are copied verbatim into `.deepspec/` */
const markdown = files.filter(
  (file) =>
    file.relativePath.endsWith('.md') &&
    !file.relativePath.startsWith(`${SKILL_DIR}/templates/`)
);
const templates = files.filter((file) =>
  file.relativePath.startsWith(`${SKILL_DIR}/templates/`)
);
const at = (path: string) =>
  files.find((file) => file.relativePath === `${SKILL_DIR}/${path}`)
    ?.contents ?? '';

describe('standalone skill build', () => {
  it('AC-1: ships the orchestrator, every command, template and script', () => {
    strict(paths.has(`${SKILL_DIR}/SKILL.md`));

    for (const key of Object.keys(assets.commands))
      strict(paths.has(`${SKILL_DIR}/commands/${key}.md`), key);

    for (const template of Object.values(assets.templates))
      strict(
        paths.has(`${SKILL_DIR}/templates/${template.fileName}`),
        template.fileName
      );

    for (const script of [
      'scaffold',
      'index',
      'list',
      'track',
      'repair',
      'validate',
    ])
      strict(paths.has(`${SKILL_DIR}/scripts/${script}.mjs`), script);
  });

  it('AC-2: mentions no other distribution format', () => {
    const foreign = [
      'npx deep-spec',
      './.deepspec/hooks/',
      '`.deepspec/hooks/',
      '${CLAUDE_PLUGIN_ROOT}',
      '/plugin ',
    ];
    const offenders = [...markdown, ...templates].flatMap((file) => [
      ...foreign
        .filter((text) => file.contents.includes(text))
        .map((text) => `${file.relativePath}: ${text}`),
      ...(/\/deepspec\.[a-z]/.test(file.contents)
        ? [`${file.relativePath}: /deepspec.<command>`]
        : []),
    ]);

    strict.deepStrictEqual(offenders, []);
  });

  it('AC-2: calls only scripts that ship with the skill', () => {
    const missing = markdown.flatMap((file) =>
      [...file.contents.matchAll(/<skill-dir>\/scripts\/([a-z-]+\.mjs)/g)]
        .map(([, script]) => script)
        .filter((script) => !paths.has(`${SKILL_DIR}/scripts/${script}`))
        .map((script) => `${file.relativePath} → ${script}`)
    );

    strict.deepStrictEqual(missing, []);
    strict(at('commands/init.md').includes('<skill-dir>/scripts/scaffold.mjs'));
    strict(at('SKILL.md').includes('<skill-dir>/scripts/scaffold.mjs'));
  });

  it('AC-2: links commands to the bundled command files', () => {
    const skill = at('SKILL.md');

    strict(skill.includes('(commands/create-task.md)'));
    strict(at('commands/init.md').includes('(create-task.md)'));
  });

  it('AC-4: marks every instruction file as generated', () => {
    const unmarked = markdown
      .filter((file) => !file.contents.includes('Generated from `spec/`'))
      .map((file) => file.relativePath);

    strict.deepStrictEqual(unmarked, []);
  });

  it('keeps the orchestrator frontmatter first', () => {
    strict(at('SKILL.md').startsWith('---\nname: deep-spec\n'));
  });
});
