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

// src/hooks/validate/validate.ts
import { access as access2, readFile as readFile2 } from "node:fs/promises";
import { join as join3 } from "node:path";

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

// src/core/memory-view.ts
import { readFile } from "node:fs/promises";
import { join as join2 } from "node:path";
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
  return readFile(join2(targetDir, rootDir, "memory.md"), "utf8").catch(
    () => ""
  );
}, readMemoryEntries = async (targetDir) => parseMemory(await readMemoryContents(targetDir));

// src/core/status.ts
var STATUS_PATTERN = /\*\*Status:\*\*\s*`(\[PENDING\]|\[IN PROGRESS\]|\[IN REVIEW\]|\[DONE\]|\[DISCARDED\])`/, parseStatus = (contents) => {
  let match = contents.match(STATUS_PATTERN);
  return match ? match[1] : "unknown";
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
], STAGE_FOLDERS = ["drafts", "active", "archive"], taskDir = (targetDir, slug, stageFolder, rootDir) => join3(targetDir, rootDir, "specs", stageFolder, slug), findTaskFolder = async (targetDir, slug, rootDir) => {
  for (let stageFolder of STAGE_FOLDERS)
    try {
      return await access2(
        join3(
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
    readFile2(join3(base, "COMPLETION_REPORT.md"), "utf8"),
    readFile2(join3(base, "APPROACH.md"), "utf8"),
    readFile2(join3(base, "BUSINESS_CONTEXT.md"), "utf8"),
    readFile2(join3(base, "OPEN_QUESTIONS.md"), "utf8").catch(() => "")
  ]), status = parseStatus(reportContents);
  VALID_STATUSES.includes(status) || errors.push(`Invalid status: ${status}`), expectStatus && status !== expectStatus && errors.push(`Expected status ${expectStatus}, found ${status}`), approachContents.includes("## Execution Plan") || errors.push("APPROACH.md missing ## Execution Plan"), approachContents.includes("# [A] APPROACH") || errors.push("APPROACH.md missing title marker"), businessContents.includes("# [B] BUSINESS CONTEXT") || errors.push("BUSINESS_CONTEXT.md missing title marker"), reportContents.includes("# [C] COMPLETION REPORT") || errors.push("COMPLETION_REPORT.md missing title marker");
  let openQuestions = countOpenQuestions(questionsContents);
  openQuestions > 0 && warnings.push(
    `OPEN_QUESTIONS.md has ${openQuestions} open question(s) \u2014 resolve or confirm they are non-blocking`
  );
  let pendingAcs = uncheckedAcceptance(reportContents);
  return pendingAcs.length > 0 && warnings.push(
    `Acceptance Criteria not checked in COMPLETION_REPORT.md: ${pendingAcs.join(", ")}`
  ), stageFolder === "archive" && ((await readMemoryEntries(targetDir)).some((entry) => entry.slug === slug) || warnings.push(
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
await runHook(import.meta.url, (args) => validate(cwd(), args[0] ?? "{}"));
