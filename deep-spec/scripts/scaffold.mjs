#!/usr/bin/env node

// src/distribution/scripts/scaffold.ts
import { readFile } from "node:fs/promises";
import { cwd, env } from "node:process";

// src/cli/run-hook.ts
import { realpathSync } from "node:fs";
import process, { argv, stderr, stdout } from "node:process";
import { fileURLToPath } from "node:url";
var realPath = (path) => {
  try {
    return realpathSync(path);
  } catch {
    return path;
  }
}, isEntry = (moduleUrl) => argv[1] !== void 0 && realPath(fileURLToPath(moduleUrl)) === realPath(argv[1]), runHook = async (moduleUrl, handler) => {
  if (isEntry(moduleUrl))
    try {
      stdout.write(await handler(argv.slice(2)));
    } catch (error) {
      stderr.write(`${error instanceof Error ? error.message : String(error)}
`), process.exitCode = 1;
    }
};

// src/core/assets.ts
var TEMPLATE_FILES = {
  approach: "spec/templates/APPROACH.template.md",
  "business-context": "spec/templates/BUSINESS_CONTEXT.template.md",
  "completion-report": "spec/templates/COMPLETION_REPORT.template.md",
  agents: "spec/templates/AGENTS.template.md",
  memory: "spec/templates/memory.template.md",
  "open-questions": "spec/templates/OPEN_QUESTIONS.template.md",
  architecture: "spec/templates/ARCHITECTURE.template.md"
};

// src/core/scaffold.ts
import { dirname, join } from "node:path";

// src/core/brand.ts
var ROOT_DIR = ".deepspec";
var PACKAGE_NAME = "deep-spec";

// src/core/fs-actions.ts
import { mkdir, writeFile } from "node:fs/promises";
var isFileExistsError = (error) => error instanceof Error && error.code === "EEXIST", ensureDir = async (dir) => {
  await mkdir(dir, { recursive: !0 });
}, writeFileIfAbsent = async (filePath, contents) => {
  try {
    return await writeFile(filePath, contents, { encoding: "utf8", flag: "wx" }), { path: filePath, status: "created" };
  } catch (error) {
    if (isFileExistsError(error)) return { path: filePath, status: "skipped" };
    throw error;
  }
};

// src/core/manifest.ts
var buildManifest = (input) => ({
  name: PACKAGE_NAME,
  version: input.version,
  agent: input.agent,
  createdAt: input.now.toISOString(),
  files: input.files
}), serializeManifest = (data) => `${JSON.stringify(data, null, 2)}
`;

// src/core/task-locate.ts
var STAGE_FOLDERS = {
  draft: "drafts",
  active: "active",
  archive: "archive"
}, stageFolderName = (stage) => STAGE_FOLDERS[stage];

// src/core/tracking.ts
var emptyTrackingMap = () => ({
  name: PACKAGE_NAME,
  entries: []
});
var serializeTrackingMap = (map) => `${JSON.stringify(map, null, 2)}
`;

// src/core/task-index.ts
var INDEX_FILE = "INDEX.md";
var SECTIONS = [
  {
    heading: "In review \u2014 awaiting user approval",
    match: (entry) => entry.stage === "active" && entry.status === "[IN REVIEW]",
    dateLabel: "Started",
    dateOf: (entry) => entry.started
  },
  {
    heading: "Active",
    match: (entry) => entry.stage === "active" && entry.status !== "[IN REVIEW]",
    dateLabel: "Started",
    dateOf: (entry) => entry.started
  },
  {
    heading: "Drafts",
    match: (entry) => entry.stage === "draft",
    dateLabel: "Created",
    dateOf: (entry) => entry.started
  },
  {
    heading: "Archive",
    match: (entry) => entry.stage === "archive",
    dateLabel: "Closed",
    dateOf: (entry) => entry.completed
  }
], row = (entry, section) => {
  let link = `[${entry.slug}](specs/${stageFolderName(entry.stage)}/${entry.slug}/)`, questions = entry.openQuestions > 0 ? `${entry.openQuestions}` : "\u2014", text = entry.summary || (entry.title !== entry.slug ? entry.title : ""), summary = [entry.branch ? `\`\u2387 ${entry.branch}\`` : "", text].filter((part) => part.length > 0).join(" \xB7 ") || "\u2014";
  return `| ${link} | \`${entry.status}\` | ${questions} | ${section.dateOf(entry) ?? "\u2014"} | ${summary} |`;
}, renderIndex = (entries) => {
  let lines = [
    "# DeepSpec Index",
    "",
    "> **Generated** by the DeepSpec `index` hook (run by `track`/`repair`) \u2014 do not edit by hand.",
    "> Agents: read this file first to find tasks; open a task folder only when it is relevant.",
    "",
    "## Project context",
    "",
    "- [AGENTS.md](AGENTS.md) \u2014 stack, standards, repository map",
    "- `memory.md` \u2014 archived outcomes and lessons. Do not read it whole: query it with the `recall` hook when the work touches past tasks",
    ""
  ];
  for (let section of SECTIONS) {
    let bucket = entries.filter(section.match);
    if (lines.push(`## ${section.heading} (${bucket.length})`, ""), bucket.length === 0) {
      lines.push("_None._", "");
      continue;
    }
    lines.push(
      `| Task | Status | Open Q | ${section.dateLabel} | Summary |`,
      "| ---- | ------ | ------ | ------- | ------- |",
      ...bucket.map((entry) => row(entry, section)),
      ""
    );
  }
  return `${lines.join(`
`).trimEnd()}
`;
};

// src/core/scaffold.ts
var MANIFEST_PATH = `${ROOT_DIR}/manifest.json`, TRACKING_PATH = `${ROOT_DIR}/tracking.json`, SPECS_DIRS = [
  `${ROOT_DIR}/specs/drafts/.gitkeep`,
  `${ROOT_DIR}/specs/active/.gitkeep`,
  `${ROOT_DIR}/specs/archive/.gitkeep`
], templateJobs = (templates) => Object.keys(templates).map((key) => ({
  relativePath: `${ROOT_DIR}/templates/${templates[key].fileName}`,
  contents: templates[key].contents
})), hookJobs = (hooks) => hooks.map((hook) => ({
  relativePath: `${ROOT_DIR}/hooks/${hook.fileName}`,
  contents: hook.contents
})), bootstrapJobs = (templates) => [
  {
    relativePath: `${ROOT_DIR}/AGENTS.md`,
    contents: templates.agents.contents
  },
  {
    relativePath: `${ROOT_DIR}/memory.md`,
    contents: templates.memory.contents
  },
  {
    relativePath: `${ROOT_DIR}/${INDEX_FILE}`,
    contents: renderIndex([])
  },
  ...SPECS_DIRS.map((relativePath) => ({
    relativePath,
    contents: ""
  }))
], orchestratorJob = (provider, assets) => {
  let relativePath = provider.orchestratorPath?.(assets);
  return relativePath ? [
    {
      relativePath,
      contents: assets.orchestrator.contents
    }
  ] : [];
}, toAbsolute = (targetDir, relativePath) => join(targetDir, relativePath), scaffold = async (options) => {
  let { targetDir, provider, assets, version, now } = options, jobs = [
    ...bootstrapJobs(assets.templates),
    ...templateJobs(assets.templates),
    ...hookJobs(assets.hooks),
    ...provider.buildCommands(assets),
    ...orchestratorJob(provider, assets),
    {
      relativePath: TRACKING_PATH,
      contents: serializeTrackingMap(emptyTrackingMap())
    }
  ];
  await Promise.all(
    jobs.map(
      (job) => ensureDir(dirname(toAbsolute(targetDir, job.relativePath)))
    )
  );
  let outcomes = await Promise.all(
    jobs.map(async (job) => {
      let outcome = await writeFileIfAbsent(
        toAbsolute(targetDir, job.relativePath),
        job.contents
      );
      return { path: job.relativePath, status: outcome.status };
    })
  ), created = outcomes.filter((outcome) => outcome.status === "created").map((outcome) => outcome.path), skipped = outcomes.filter((outcome) => outcome.status === "skipped").map((outcome) => outcome.path), manifest = buildManifest({
    version,
    agent: provider.key,
    now,
    files: created
  });
  return await writeFileIfAbsent(
    toAbsolute(targetDir, MANIFEST_PATH),
    serializeManifest(manifest)
  ), { created, skipped, manifestPath: MANIFEST_PATH };
};

// src/distribution/scripts/scaffold.ts
var bundleRoot = new URL("../", import.meta.url), readOptional = async (path) => {
  try {
    return await readFile(new URL(path, bundleRoot), "utf8");
  } catch {
    return;
  }
}, detectBundle = async () => {
  let plugin = await readOptional(".claude-plugin/plugin.json");
  return plugin ? { key: "claude-plugin", version: JSON.parse(plugin).version ?? "0.0.0" } : { key: "skill", version: (await readOptional("SKILL.md"))?.match(/^version:\s*(\S+)\s*$/m)?.[1] ?? "0.0.0" };
}, bundleProvider = (key) => ({
  key,
  displayName: key === "skill" ? "Standalone skill" : "Claude Code plugin",
  buildCommands: () => []
}), readTemplate = async (relativePath) => {
  let fileName = relativePath.slice(relativePath.lastIndexOf("/") + 1);
  return {
    fileName,
    contents: await readFile(
      new URL(`templates/${fileName}`, bundleRoot),
      "utf8"
    )
  };
};
await runHook(import.meta.url, async () => {
  let keys = Object.keys(TEMPLATE_FILES), templates = Object.fromEntries(
    await Promise.all(
      keys.map(async (key) => [key, await readTemplate(TEMPLATE_FILES[key])])
    )
  ), bundle = await detectBundle(), assets = {
    commands: {},
    templates,
    hooks: [],
    orchestrator: { fileName: "SKILL.md", contents: "" }
  }, result = await scaffold({
    targetDir: env.CLAUDE_PROJECT_DIR ?? cwd(),
    provider: bundleProvider(bundle.key),
    assets,
    version: bundle.version,
    now: /* @__PURE__ */ new Date()
  });
  return `${JSON.stringify(
    { created: result.created, skipped: result.skipped },
    null,
    2
  )}
`;
});
