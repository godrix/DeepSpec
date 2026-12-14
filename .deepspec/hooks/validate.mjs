#!/usr/bin/env node

// src/hooks/validate/index.ts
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

// src/core/worktree.ts
import { execFile } from "node:child_process";
import { access as access2, readFile } from "node:fs/promises";
import { basename, dirname, isAbsolute, join as join2, resolve } from "node:path";
import { promisify } from "node:util";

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

// src/core/worktree.ts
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
), hasSpecRoot = async (dir) => await exists(join2(dir, ROOT_DIR)) || await exists(join2(dir, LEGACY_ROOT_DIR)), readWorktreeConfig = async (workspace) => {
  let rootDir = await resolveSpecRoot(workspace), raw = await readFile(
    join2(workspace, rootDir, CONFIG_FILE),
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

// src/hooks/validate/validate.ts
import { access as access3, readFile as readFile4 } from "node:fs/promises";
import { join as join5 } from "node:path";

// src/core/memory-view.ts
import { readFile as readFile2 } from "node:fs/promises";
import { join as join3 } from "node:path";
var ENTRY_PATTERN = /^\[(\d{4}-\d{2}-\d{2})\]\s+\[([^\]]+)\]:\s+(.+?)(?:\.\s+Ref:.*)?$/, PATHS_PATTERN = /\sRef:\s*\S+\s+·\s+Paths:\s*(.*)$/, LESSON_PATTERN = /^- \[([^\]]+)\]\s+(.+)$/, splitPaths = (raw) => raw.split(",").map((path) => path.trim()).filter((path) => path.length > 0), parseMemoryLine = (line) => {
  let trimmed = line.trim(), match = trimmed.match(ENTRY_PATTERN);
  if (!match) return;
  let summaryRaw = match[3].trim(), discardedMatch = summaryRaw.match(/^\[discarded\]\s*(.*)$/i), pathsRaw = trimmed.match(PATHS_PATTERN)?.[1];
  return {
    date: match[1],
    slug: match[2],
    summary: discardedMatch ? discardedMatch[1].trim() || "Discarded draft" : summaryRaw,
    discarded: !!discardedMatch,
    paths: pathsRaw ? splitPaths(pathsRaw) : []
  };
}, parseLessonLine = (line) => {
  let match = line.match(LESSON_PATTERN);
  return match ? { slug: match[1], text: match[2].trim() } : void 0;
}, parseMemory = (contents) => {
  let lines = contents.split(`
`), lessons = /* @__PURE__ */ new Map();
  for (let line of lines) {
    let lesson = parseLessonLine(line);
    lesson && lessons.set(lesson.slug, [
      ...lessons.get(lesson.slug) ?? [],
      lesson.text
    ]);
  }
  return lines.map(parseMemoryLine).filter((entry) => entry !== void 0).map((entry) => ({ ...entry, lessons: lessons.get(entry.slug) ?? [] }));
}, readMemoryContents = async (targetDir) => {
  let rootDir = await resolveSpecRoot(targetDir);
  return readFile2(join3(targetDir, rootDir, "memory.md"), "utf8").catch(
    () => ""
  );
}, readMemoryEntries = async (targetDir) => parseMemory(await readMemoryContents(targetDir));

// src/core/status.ts
var STATUS_PATTERN = /\*\*Status:\*\*\s*`(\[PENDING\]|\[IN PROGRESS\]|\[IN REVIEW\]|\[DONE\]|\[DISCARDED\])`/, parseStatus = (contents) => {
  let match = contents.match(STATUS_PATTERN);
  return match ? match[1] : "unknown";
};

// src/core/tracking.ts
import { readFile as readFile3 } from "node:fs/promises";
import { join as join4 } from "node:path";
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
    let raw = await readFile3(
      join4(targetDir, rootDir, "tracking.json"),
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

// src/core/task-index.ts
var countOpenQuestions = (contents) => contents.replace(/<!--[\s\S]*?-->/g, "").match(/\*\*Status:\*\*\s*open\b/gi)?.length ?? 0;

// src/hooks/validate/validate.ts
var uncheckedAcceptance = (report) => {
  let section = report.match(
    /(?:^|\n)## Acceptance Criteria Status\n([\s\S]*?)(?=\n## |$)/
  )?.[1];
  return section ? section.split(`
`).map((line) => line.match(/^\s*-\s*\[ \]\s*(AC-\d+)(.*)$/)).filter((match) => match !== null).filter((match) => !/deferred/i.test(match[2])).map((match) => match[1]) : [];
}, VALID_STATUSES = [
  "[PENDING]",
  "[IN PROGRESS]",
  "[IN REVIEW]",
  "[DONE]",
  "[DISCARDED]"
], STAGE_FOLDERS = ["drafts", "active", "archive"], taskDir = (targetDir, slug, stageFolder, rootDir) => join5(targetDir, rootDir, "specs", stageFolder, slug), findTaskFolder = async (targetDir, slug, rootDir) => {
  for (let stageFolder of STAGE_FOLDERS)
    try {
      return await access3(
        join5(
          taskDir(targetDir, slug, stageFolder, rootDir),
          "COMPLETION_REPORT.md"
        )
      ), stageFolder;
    } catch {
      continue;
    }
}, validateTask = async (targetDir, slug, expectStatus) => {
  let rootDir = await resolveSpecRoot(targetDir), errors = [], stageFolder = await findTaskFolder(targetDir, slug, rootDir);
  if (!stageFolder)
    return {
      valid: !1,
      slug,
      status: "missing",
      errors: [`Task "${slug}" not found in drafts, active, or archive`],
      warnings: []
    };
  let warnings = [], base = taskDir(targetDir, slug, stageFolder, rootDir), [
    reportContents,
    approachContents,
    businessContents,
    questionsContents
  ] = await Promise.all([
    readFile4(join5(base, "COMPLETION_REPORT.md"), "utf8"),
    readFile4(join5(base, "APPROACH.md"), "utf8"),
    readFile4(join5(base, "BUSINESS_CONTEXT.md"), "utf8"),
    readFile4(join5(base, "OPEN_QUESTIONS.md"), "utf8").catch(() => "")
  ]), status = parseStatus(reportContents);
  VALID_STATUSES.includes(status) || errors.push(`Invalid status: ${status}`), expectStatus && status !== expectStatus && errors.push(`Expected status ${expectStatus}, found ${status}`), approachContents.includes("## Execution Plan") || errors.push("APPROACH.md missing ## Execution Plan"), approachContents.includes("# [A] APPROACH") || errors.push("APPROACH.md missing title marker"), businessContents.includes("# [B] BUSINESS CONTEXT") || errors.push("BUSINESS_CONTEXT.md missing title marker"), reportContents.includes("# [C] COMPLETION REPORT") || errors.push("COMPLETION_REPORT.md missing title marker");
  let openQuestions = countOpenQuestions(questionsContents);
  openQuestions > 0 && warnings.push(
    `OPEN_QUESTIONS.md has ${openQuestions} open question(s) \u2014 resolve or confirm they are non-blocking`
  );
  let pendingAcs = uncheckedAcceptance(reportContents);
  pendingAcs.length > 0 && warnings.push(
    `Acceptance Criteria not checked in COMPLETION_REPORT.md: ${pendingAcs.join(", ")}`
  );
  let tracked = (await loadTrackingMap(targetDir)).entries.find(
    (entry) => entry.name === slug
  );
  if (tracked?.worktree)
    try {
      await access3(tracked.worktree);
    } catch {
      warnings.push(
        `tracking.json points to worktree ${tracked.worktree} (${tracked.branch ?? "no branch"}), but it does not exist \u2014 re-run the worktree hook or clear it with track`
      );
    }
  return stageFolder === "archive" && ((await readMemoryEntries(targetDir)).some((entry) => entry.slug === slug) || warnings.push(
    `memory.md has no outcome line for archived task "${slug}" \u2014 record it with the memory hook`
  )), {
    valid: errors.length === 0,
    slug,
    status,
    errors,
    warnings
  };
}, formatValidation = (result) => `${JSON.stringify(result, null, 2)}
`, validate = async (targetDir, payload) => {
  let parsed = JSON.parse(payload), slug = parsed.slug, expectStatus = parsed.expectStatus;
  if (typeof slug != "string" || slug.length === 0)
    throw new Error("validate input needs a non-empty `slug` string");
  let result = await validateTask(
    targetDir,
    slug,
    typeof expectStatus == "string" ? expectStatus : void 0
  );
  return formatValidation(result);
};

// src/hooks/validate/index.ts
await runHook(
  import.meta.url,
  async (args) => validate(await resolveWorkspace(cwd()), args[0] ?? "{}")
);
