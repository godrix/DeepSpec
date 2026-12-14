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

// src/core/tracking.ts
import { readFile } from "node:fs/promises";
import { join as join2 } from "node:path";

// src/core/brand.ts
import { access } from "node:fs/promises";
import { join } from "node:path";
var ROOT_DIR = ".deepspec", LEGACY_ROOT_DIR = ".spec.md", PACKAGE_NAME = "deep-spec";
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
var STAGES = ["draft", "active", "archive"], isTaskStage = (value) => STAGES.includes(value), emptyTrackingMap = () => ({
  name: PACKAGE_NAME,
  entries: []
});
var parseWorktree = (candidate) => {
  let fields = {};
  return typeof candidate.worktree == "string" && candidate.worktree.length > 0 && (fields.worktree = candidate.worktree), typeof candidate.branch == "string" && candidate.branch.length > 0 && (fields.branch = candidate.branch), typeof candidate.base == "string" && candidate.base.length > 0 && (fields.base = candidate.base), candidate.reused === !0 && (fields.reused = !0), fields;
};
var normalizeEntry = (value) => {
  if (typeof value != "object" || value === null) return;
  let candidate = value, { name } = candidate, stage = candidate.stage, paths = Array.isArray(candidate.paths) ? candidate.paths.filter((path) => typeof path == "string") : [];
  if (typeof name == "string" && !(typeof stage != "string" || !isTaskStage(stage)))
    return { name, stage, paths, ...parseWorktree(candidate) };
}, parseTrackingMap = (raw) => {
  let parsed = JSON.parse(raw);
  if (typeof parsed != "object" || parsed === null || !Array.isArray(parsed.entries))
    return emptyTrackingMap();
  let entries = parsed.entries.map(normalizeEntry).filter((entry) => entry !== void 0);
  return { name: PACKAGE_NAME, entries };
}, readTrackingFile = async (targetDir, rootDir) => {
  try {
    let raw = await readFile(
      join2(targetDir, rootDir, "tracking.json"),
      "utf8"
    );
    return parseTrackingMap(raw);
  } catch {
    return;
  }
}, loadTrackingMap = async (targetDir) => {
  let primary = await readTrackingFile(targetDir, ROOT_DIR);
  if (primary) return primary;
  let legacy = await readTrackingFile(targetDir, LEGACY_ROOT_DIR);
  return legacy || emptyTrackingMap();
};

// src/core/worktree.ts
import { execFile } from "node:child_process";
import { access as access2, readFile as readFile2 } from "node:fs/promises";
import { basename, dirname, isAbsolute, join as join3, resolve } from "node:path";
import { promisify } from "node:util";
var execFileAsync = promisify(execFile), CONFIG_FILE = "config.json";
var DEFAULT_WORKTREE_CONFIG = {
  enabled: !1,
  dir: "../{repo}-worktrees/{slug}",
  join: "merge"
}, runGit = async (cwd2, args) => {
  try {
    let { stdout: stdout2, stderr: stderr2 } = await execFileAsync("git", args, {
      cwd: cwd2,
      encoding: "utf8"
    });
    return { ok: !0, stdout: stdout2.trim(), stderr: stderr2.trim() };
  } catch (error) {
    let failure = error;
    return {
      ok: !1,
      stdout: String(failure.stdout ?? "").trim(),
      stderr: String(failure.stderr ?? "").trim()
    };
  }
}, gitPath = async (cwd2, flag) => {
  let result = await runGit(cwd2, ["rev-parse", flag]);
  if (!(!result.ok || result.stdout.length === 0))
    return isAbsolute(result.stdout) ? result.stdout : resolve(cwd2, result.stdout);
};
var mainCheckoutRoot = async (dir) => {
  let commonDir = await gitPath(dir, "--git-common-dir");
  if (!(!commonDir || basename(commonDir) !== ".git"))
    return dirname(commonDir);
}, isLinkedWorktree = async (dir) => {
  let [gitDir, commonDir] = await Promise.all([
    gitPath(dir, "--git-dir"),
    gitPath(dir, "--git-common-dir")
  ]);
  return gitDir !== void 0 && commonDir !== void 0 && gitDir !== commonDir;
};
var exists = async (path) => access2(path).then(
  () => !0,
  () => !1
), hasSpecRoot = async (dir) => await exists(join3(dir, ROOT_DIR)) || await exists(join3(dir, LEGACY_ROOT_DIR)), readWorktreeConfig = async (workspace) => {
  let rootDir = await resolveSpecRoot(workspace), raw = await readFile2(
    join3(workspace, rootDir, CONFIG_FILE),
    "utf8"
  ).catch(() => "");
  if (raw.length === 0) return { ...DEFAULT_WORKTREE_CONFIG };
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ...DEFAULT_WORKTREE_CONFIG };
  }
  let section = parsed.worktrees;
  if (typeof section != "object" || section === null)
    return { ...DEFAULT_WORKTREE_CONFIG };
  let value = section;
  return {
    enabled: value.enabled === !0,
    dir: typeof value.dir == "string" && value.dir.length > 0 ? value.dir : DEFAULT_WORKTREE_CONFIG.dir,
    base: typeof value.base == "string" && value.base.length > 0 ? value.base : void 0,
    join: value.join === "pr" ? "pr" : "merge"
  };
}, resolveWorkspace = async (dir) => {
  if (!await isLinkedWorktree(dir)) return dir;
  let main = await mainCheckoutRoot(dir);
  return !main || !await hasSpecRoot(main) ? dir : await hasSpecRoot(dir) ? (await readWorktreeConfig(main)).enabled ? main : dir : main;
};

// src/hooks/list/list.ts
import { readdir, readFile as readFile3 } from "node:fs/promises";
import { join as join4 } from "node:path";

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
  let stagePath = join4(targetDir, stageDirs(rootDir)[stage]);
  try {
    let entries = await readdir(stagePath, { withFileTypes: !0 });
    return (await Promise.all(
      entries.filter((entry) => entry.isDirectory()).map(async (entry) => {
        let reportPath = join4(
          stagePath,
          entry.name,
          "COMPLETION_REPORT.md"
        );
        try {
          let contents = await readFile3(reportPath, "utf8");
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
  let rootDir = await resolveSpecRoot(targetDir), stages = stageFilter ? [stageFilter] : ["draft", "active", "archive"], [nested, tracking] = await Promise.all([
    Promise.all(
      stages.map((stage) => listStageTasks(targetDir, stage, rootDir))
    ),
    loadTrackingMap(targetDir)
  ]), branches = new Map(
    tracking.entries.filter((entry) => entry.branch !== void 0).map((entry) => [entry.name, entry.branch])
  );
  return nested.flat().map((task) => {
    let branch = task.stage === "archive" ? void 0 : branches.get(task.slug);
    return branch ? { ...task, branch } : task;
  });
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
      for (let task of bucket)
        lines.push(
          `- ${task.slug} ${task.status}${task.branch ? ` \u2387 ${task.branch}` : ""}`
        );
    }
  }
  return `${lines.join(`
`)}
`;
};

// src/hooks/list/index.ts
await runHook(import.meta.url, async (args) => {
  let raw = args[0] ?? "{}", stageValue = JSON.parse(raw).stage, stage = typeof stageValue == "string" && isTaskStage(stageValue) ? stageValue : void 0;
  return formatTaskList(await listTasks(await resolveWorkspace(cwd()), stage));
});
