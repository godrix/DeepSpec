#!/usr/bin/env node

// src/hooks/list/index.ts
import { cwd } from "node:process";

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

// src/core/brand.ts
import { access } from "node:fs/promises";
import { join } from "node:path";
var ROOT_DIR = ".deepspec", LEGACY_ROOT_DIR = ".spec.md";
var resolveSpecRoot = async (workspacePath) => {
  try {
    return await access(join(workspacePath, ROOT_DIR)), ROOT_DIR;
  } catch {
    try {
      return await access(join(workspacePath, LEGACY_ROOT_DIR)), LEGACY_ROOT_DIR;
    } catch {
      return ROOT_DIR;
    }
  }
};

// src/core/tracking.ts
var STAGES = ["draft", "active", "archive"], isTaskStage = (value) => STAGES.includes(value);

// src/hooks/list/list.ts
import { readdir, readFile } from "node:fs/promises";
import { join as join2 } from "node:path";

// src/core/status.ts
var STATUS_PATTERN = /\*\*Status:\*\*\s*`(\[PENDING\]|\[IN PROGRESS\]|\[IN REVIEW\]|\[DONE\]|\[DISCARDED\])`/, parseStatus = (contents) => {
  let match = contents.match(STATUS_PATTERN);
  return match ? match[1] : "unknown";
};

// src/hooks/list/list.ts
var stageDirs = (rootDir) => ({
  draft: `${rootDir}/specs/drafts`,
  active: `${rootDir}/specs/active`,
  archive: `${rootDir}/specs/archive`
}), listStageTasks = async (targetDir, stage, rootDir) => {
  let stagePath = join2(targetDir, stageDirs(rootDir)[stage]);
  try {
    let entries = await readdir(stagePath, { withFileTypes: !0 });
    return (await Promise.all(
      entries.filter((entry) => entry.isDirectory()).map(async (entry) => {
        let reportPath = join2(
          stagePath,
          entry.name,
          "COMPLETION_REPORT.md"
        );
        try {
          let contents = await readFile(reportPath, "utf8");
          return {
            slug: entry.name,
            stage,
            status: parseStatus(contents)
          };
        } catch {
          return {
            slug: entry.name,
            stage,
            status: "unknown"
          };
        }
      })
    )).toSorted((left, right) => left.slug.localeCompare(right.slug));
  } catch {
    return [];
  }
}, listTasks = async (targetDir, stageFilter) => {
  let rootDir = await resolveSpecRoot(targetDir), stages = stageFilter ? [stageFilter] : ["draft", "active", "archive"];
  return (await Promise.all(
    stages.map((stage) => listStageTasks(targetDir, stage, rootDir))
  )).flat();
}, formatTaskList = (tasks) => {
  if (tasks.length === 0) return `No tasks tracked yet.
`;
  let grouped = /* @__PURE__ */ new Map();
  for (let task of tasks) {
    let view = task.stage === "active" && task.status === "[IN REVIEW]" ? "review" : task.stage, bucket = grouped.get(view) ?? [];
    bucket.push(task), grouped.set(view, bucket);
  }
  let lines = ["Tasks:"], order = ["draft", "active", "review", "archive"];
  for (let stage of order) {
    let bucket = grouped.get(stage);
    if (!(!bucket || bucket.length === 0)) {
      lines.push(`
${stage}:`);
      for (let task of bucket) lines.push(`- ${task.slug} ${task.status}`);
    }
  }
  return `${lines.join(`
`)}
`;
};

// src/hooks/list/index.ts
await runHook(import.meta.url, async (args) => {
  let raw = args[0] ?? "{}", stageValue = JSON.parse(raw).stage, stage = typeof stageValue == "string" && isTaskStage(stageValue) ? stageValue : void 0;
  return formatTaskList(await listTasks(cwd(), stage));
});
