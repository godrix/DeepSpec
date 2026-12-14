#!/usr/bin/env node

// src/hooks/memory/index.ts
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
var specsDir = (workspacePath, rootDir) => join(workspacePath, rootDir, "specs");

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

// src/core/memory-write.ts
import { readFile as readFile4, writeFile as writeFile2 } from "node:fs/promises";
import { join as join5 } from "node:path";

// src/core/fs-actions.ts
import { mkdir, writeFile } from "node:fs/promises";
var ensureDir = async (dir) => {
  await mkdir(dir, { recursive: !0 });
};
var writeFileOverwrite = async (filePath, contents) => {
  await writeFile(filePath, contents, "utf8");
};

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

// src/core/memory-write.ts
var ARCHIVED_HEADING = "## Archived Tasks", LESSONS_HEADING = "## Lessons", DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/, EMPTY_MEMORY = `# DeepSpec Memory

${ARCHIVED_HEADING}

${LESSONS_HEADING}
`, today = () => (/* @__PURE__ */ new Date()).toISOString().slice(0, 10), cleanText = (text) => text.replace(/\s+/g, " ").trim().replace(/\.+$/, "").trim(), cleanLesson = (slug, lesson) => cleanText(
  lesson.trim().replace(/^-\s*/, "").replace(new RegExp(`^\\[${escapeRegExp(slug)}\\]\\s*`), "")
), escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), isHeading = (line) => /^##?\s/.test(line), cleanPaths = (paths) => [
  ...new Set(
    paths.map((path) => path.trim().replace(/^\.\//, "").replace(/\/+$/, "")).filter((path) => path.length > 0 && !path.includes(","))
  )
], formatOutcomeLine = (record) => {
  let summary = cleanText(record.outcome), body = record.discarded ? `[discarded] ${summary}` : summary, paths = cleanPaths(record.paths ?? []), scope = paths.length > 0 ? ` \xB7 Paths: ${paths.join(", ")}` : "";
  return `[${record.date}] [${record.slug}]: ${body}. Ref: specs/archive/${record.slug}${scope}`;
}, resolveRecord = (record, current) => {
  if (record.outcome !== void 0)
    return {
      ...record,
      outcome: record.outcome,
      paths: record.paths ?? current?.paths
    };
  if (!current)
    throw new Error(
      `memory has no entry for "${record.slug}" \u2014 pass an \`outcome\` to create it`
    );
  return {
    ...record,
    outcome: current.summary,
    date: current.date,
    discarded: current.discarded,
    paths: record.paths ?? current.paths
  };
}, sameLesson = (lesson, target) => {
  let left = cleanText(lesson).toLowerCase(), right = cleanText(target).toLowerCase();
  return right.length > 0 && left.startsWith(right);
}, sectionEnd = (lines, start) => {
  let next = lines.findIndex(
    (line, index) => index > start && isHeading(line)
  );
  return next === -1 ? lines.length : next;
}, lastContentLine = (lines, start) => {
  for (let index = sectionEnd(lines, start) - 1; index > start; index--)
    if (lines[index].trim().length > 0) return index;
  return start;
}, insertAfter = (lines, anchor, items, isSibling) => {
  let glue = isSibling(lines[anchor]) ? [] : [""], after = lines[anchor + 1], tail = after === void 0 || after.trim().length > 0 ? [""] : [];
  lines.splice(anchor + 1, 0, ...glue, ...items, ...tail);
}, ensureSkeleton = (contents) => {
  let lines = (contents.trim().length > 0 ? contents : EMPTY_MEMORY).replace(/\r\n/g, `
`).split(`
`);
  if (!lines.includes(LESSONS_HEADING)) {
    for (; lines.length > 0 && lines[lines.length - 1].trim() === ""; )
      lines.pop();
    lines.push("", LESSONS_HEADING, "");
  }
  return lines.includes(ARCHIVED_HEADING) || lines.splice(lines.indexOf(LESSONS_HEADING), 0, ARCHIVED_HEADING, ""), lines;
}, upsertMemory = (contents, record) => {
  let lines = ensureSkeleton(contents), existing = lines.findIndex(
    (candidate) => parseMemoryLine(candidate)?.slug === record.slug
  ), resolved = resolveRecord(
    record,
    existing === -1 ? void 0 : parseMemoryLine(lines[existing])
  ), line = formatOutcomeLine(resolved);
  if (existing !== -1) lines[existing] = line;
  else {
    let archived = lines.indexOf(ARCHIVED_HEADING);
    insertAfter(
      lines,
      lastContentLine(lines, archived),
      [line],
      (candidate) => parseMemoryLine(candidate) !== void 0
    );
  }
  let lessons = (record.lessons ?? []).map((lesson) => cleanLesson(record.slug, lesson)).filter((lesson) => lesson.length > 0).map((lesson) => `- [${record.slug}] ${lesson}`);
  if (lessons.length > 0) {
    let prefix = `- [${record.slug}] `;
    for (let index = lines.length - 1; index >= 0; index--)
      lines[index].startsWith(prefix) && lines.splice(index, 1);
    let heading = lines.indexOf(LESSONS_HEADING);
    insertAfter(
      lines,
      lastContentLine(lines, heading),
      lessons,
      (candidate) => candidate.startsWith("- [")
    );
  }
  let forgotten = 0;
  for (let index = lines.length - 1; index >= 0; index--) {
    let lesson = parseLessonLine(lines[index]);
    lesson?.slug === record.slug && (record.forget ?? []).some((target) => sameLesson(lesson.text, target)) && (lines.splice(index, 1), forgotten++);
  }
  return {
    contents: `${lines.join(`
`).trimEnd()}
`,
    line,
    replaced: existing !== -1,
    lessons: lessons.length,
    forgotten
  };
}, parseMemoryPayload = (payload) => {
  let parsed = JSON.parse(payload), { slug, outcome, date, discarded, lessons, paths, forget } = parsed, stringList = (value) => Array.isArray(value) && value.every((item) => typeof item == "string");
  if (typeof slug != "string" || !/^[^\s[\]]+$/.test(slug))
    throw new Error("memory input needs a `slug` without spaces or brackets");
  if (outcome !== void 0 && (typeof outcome != "string" || cleanText(outcome).length === 0))
    throw new Error("memory `outcome` must be a non-empty string");
  if (date !== void 0 && (typeof date != "string" || !DATE_PATTERN.test(date)))
    throw new Error("memory `date` must be YYYY-MM-DD");
  for (let [name, value] of Object.entries({ lessons, paths, forget }))
    if (value !== void 0 && !stringList(value))
      throw new Error(`memory \`${name}\` must be an array of strings`);
  if (outcome === void 0 && lessons === void 0 && forget === void 0)
    throw new Error("memory input needs an `outcome`, `lessons`, or `forget`");
  return {
    slug,
    outcome,
    date: date ?? today(),
    discarded: discarded === !0,
    lessons,
    paths,
    forget
  };
}, trackedPaths = async (targetDir, slug) => (await loadTrackingMap(targetDir).catch(() => {
}))?.entries.find((entry) => entry.name === slug)?.paths ?? [], recordMemory = async (targetDir, record) => {
  let rootDir = await resolveSpecRoot(targetDir), memoryPath = join5(targetDir, rootDir, "memory.md"), existing = await readFile4(memoryPath, "utf8").catch(() => ""), tracked = record.paths === void 0 && record.outcome !== void 0 ? await trackedPaths(targetDir, record.slug) : [], result = upsertMemory(
    existing,
    tracked.length > 0 ? { ...record, paths: tracked } : record
  );
  return result.contents !== existing && (await ensureDir(join5(targetDir, rootDir)), await writeFile2(memoryPath, result.contents, "utf8")), result;
};

// src/core/task-index.ts
import { readdir, readFile as readFile5 } from "node:fs/promises";
import { join as join6 } from "node:path";

// src/core/status.ts
var STATUS_PATTERN = /\*\*Status:\*\*\s*`(\[PENDING\]|\[IN PROGRESS\]|\[IN REVIEW\]|\[DONE\]|\[DISCARDED\])`/, parseStatus = (contents) => {
  let match = contents.match(STATUS_PATTERN);
  return match ? match[1] : "unknown";
};

// src/core/task-locate.ts
var STAGE_FOLDERS = {
  draft: "drafts",
  active: "active",
  archive: "archive"
}, stageFolderName = (stage) => STAGE_FOLDERS[stage];

// src/core/task-index.ts
var INDEX_FILE = "INDEX.md", SUMMARY_LIMIT = 140, DATE_PATTERN2 = /^\d{4}-\d{2}-\d{2}$/, TEMPLATE_SUMMARY = "One paragraph describing the technical solution", readOptional = async (path) => readFile5(path, "utf8").catch(() => ""), clip = (text) => {
  let clean = text.replace(/\s+/g, " ").replace(/\|/g, "\\|").trim();
  return clean.length > SUMMARY_LIMIT ? `${clean.slice(0, SUMMARY_LIMIT - 1).trimEnd()}\u2026` : clean;
}, titleOf = (approach, slug) => {
  let title = approach.match(/^#\s*\[A\]\s*APPROACH\s*[—-]\s*(.+)$/m)?.[1]?.trim();
  return title && title !== "[name]" ? title : slug;
}, summaryOf = (approach) => {
  let section = approach.match(
    /(?:^|\n)## Summary\n([\s\S]*?)(?=\n## |$)/
  )?.[1];
  if (!section) return "";
  let paragraph = section.split(`
`).map((line) => line.trim()).filter((line) => line.length > 0 && !line.startsWith(">")).find((line) => !line.startsWith("<!--"));
  return !paragraph || paragraph.startsWith(TEMPLATE_SUMMARY) ? "" : clip(paragraph);
}, dateField = (report, field) => {
  let value = report.match(
    new RegExp(`\\*\\*${field}:\\*\\*[ \\t]*(\\S*)`)
  )?.[1];
  return value && DATE_PATTERN2.test(value) ? value : void 0;
}, countOpenQuestions = (contents) => contents.replace(/<!--[\s\S]*?-->/g, "").match(/\*\*Status:\*\*\s*open\b/gi)?.length ?? 0, readStage = async (specsPath, stage) => {
  let stagePath = join6(specsPath, stageFolderName(stage)), entries = await readdir(stagePath, { withFileTypes: !0 }).catch(
    () => []
  );
  return Promise.all(
    entries.filter((entry) => entry.isDirectory()).map(async (entry) => {
      let folder = join6(stagePath, entry.name), [approach, report, questions] = await Promise.all([
        readOptional(join6(folder, "APPROACH.md")),
        readOptional(join6(folder, "COMPLETION_REPORT.md")),
        readOptional(join6(folder, "OPEN_QUESTIONS.md"))
      ]);
      return {
        slug: entry.name,
        stage,
        status: parseStatus(report),
        title: titleOf(approach, entry.name),
        summary: summaryOf(approach),
        openQuestions: countOpenQuestions(questions),
        started: dateField(report, "Started"),
        completed: dateField(report, "Completed") ?? dateField(report, "Discarded")
      };
    })
  );
}, collectIndexEntries = async (targetDir) => {
  let rootDir = await resolveSpecRoot(targetDir), specsPath = specsDir(targetDir, rootDir), [stages, memory2, tracking] = await Promise.all([
    Promise.all(
      ["draft", "active", "archive"].map(
        (stage) => readStage(specsPath, stage)
      )
    ),
    readMemoryEntries(targetDir),
    loadTrackingMap(targetDir)
  ]), outcomes = new Map(memory2.map((entry) => [entry.slug, entry])), branches = new Map(
    tracking.entries.map((entry) => [entry.name, entry.branch])
  );
  return stages.flat().map((entry) => {
    let outcome = outcomes.get(entry.slug), branch = branches.get(entry.slug);
    return entry.stage === "active" && branch ? { ...entry, branch } : entry.stage !== "archive" || !outcome ? entry : {
      ...entry,
      summary: clip(outcome.summary) || entry.summary,
      completed: entry.completed ?? outcome.date
    };
  }).toSorted((left, right) => left.slug.localeCompare(right.slug));
}, SECTIONS = [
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
}, refreshIndex = async (targetDir) => {
  let rootDir = await resolveSpecRoot(targetDir), contents = renderIndex(await collectIndexEntries(targetDir));
  return await ensureDir(join6(targetDir, rootDir)), await writeFileOverwrite(join6(targetDir, rootDir, INDEX_FILE), contents), contents;
};

// src/hooks/memory/memory.ts
var memory = async (targetDir, payload) => {
  let result = await recordMemory(targetDir, parseMemoryPayload(payload));
  return await refreshIndex(targetDir), `${JSON.stringify(
    {
      line: result.line,
      replaced: result.replaced,
      lessons: result.lessons,
      forgotten: result.forgotten
    },
    null,
    2
  )}
`;
};

// src/hooks/memory/index.ts
await runHook(
  import.meta.url,
  async (args) => memory(await resolveWorkspace(cwd()), args[0] ?? "{}")
);
