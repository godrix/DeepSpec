#!/usr/bin/env node

// src/hooks/repair/index.ts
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
var specsDir = (workspacePath, rootDir) => join(workspacePath, rootDir, "specs");

// src/core/fs-actions.ts
import { mkdir, writeFile } from "node:fs/promises";
var ensureDir = async (dir) => {
  await mkdir(dir, { recursive: !0 });
};
var writeFileOverwrite = async (filePath, contents) => {
  await writeFile(filePath, contents, "utf8");
};

// src/core/tracking.ts
var STAGES = ["draft", "active", "archive"], isTaskStage = (value) => STAGES.includes(value), emptyTrackingMap = () => ({
  name: PACKAGE_NAME,
  entries: []
}), samePaths = (left, right) => {
  if (left.length !== right.length) return !1;
  let sortedRight = right.toSorted();
  return left.toSorted().every((path, index) => path === sortedRight[index]);
}, matchItem = (observed, map) => {
  let existing = map.entries.find((entry) => entry.name === observed.name);
  if (existing) {
    let pathsChanged = !samePaths(existing.paths, observed.paths), stageChanged = existing.stage !== observed.stage, classification = pathsChanged || stageChanged ? "moved" : "unchanged";
    return {
      entry: {
        name: existing.name,
        stage: observed.stage,
        paths: [...observed.paths]
      },
      classification: { name: existing.name, classification }
    };
  }
  return {
    entry: {
      name: observed.name,
      stage: observed.stage,
      paths: [...observed.paths]
    },
    classification: { name: observed.name, classification: "new" }
  };
}, upsert = (entries, next) => entries.some((entry) => entry.name === next.name) ? entries.map((entry) => entry.name === next.name ? next : entry) : [...entries, next], foldEntries = (map, observed) => observed.reduce(
  (state, item) => {
    let match = matchItem(item, state.map);
    return {
      map: {
        name: PACKAGE_NAME,
        entries: upsert(state.map.entries, match.entry)
      },
      classifications: [...state.classifications, match.classification]
    };
  },
  { map, classifications: [] }
), isObservedEntry = (value) => typeof value == "object" && value !== null && typeof value.name == "string" && isTaskStage(value.stage) && Array.isArray(value.paths) && value.paths.every((path) => typeof path == "string"), toObservedEntries = (value) => Array.isArray(value) ? value.filter(isObservedEntry).map((entry) => ({
  name: entry.name,
  stage: entry.stage,
  paths: [...entry.paths]
})) : [], parseObservedPayload = (raw) => {
  let parsed = JSON.parse(raw);
  return toObservedEntries(parsed.entries);
}, normalizeEntry = (value) => {
  if (typeof value != "object" || value === null) return;
  let candidate = value, { name } = candidate, stage = candidate.stage, paths = Array.isArray(candidate.paths) ? candidate.paths.filter((path) => typeof path == "string") : [];
  if (typeof name == "string" && !(typeof stage != "string" || !isTaskStage(stage)))
    return { name, stage, paths };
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
}, serializeTrackingMap = (map) => `${JSON.stringify(map, null, 2)}
`, writeTrackingMap = async (targetDir, map) => {
  let rootDir = await resolveSpecRoot(targetDir), trackingPath = join2(targetDir, rootDir, "tracking.json");
  await ensureDir(join2(targetDir, rootDir)), await writeFileOverwrite(trackingPath, serializeTrackingMap(map));
};

// src/core/task-index.ts
import { readdir, readFile as readFile3 } from "node:fs/promises";
import { join as join4 } from "node:path";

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

// src/core/task-locate.ts
var STAGE_FOLDERS = {
  draft: "drafts",
  active: "active",
  archive: "archive"
}, stageFolderName = (stage) => STAGE_FOLDERS[stage];

// src/core/task-index.ts
var INDEX_FILE = "INDEX.md", SUMMARY_LIMIT = 140, DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/, TEMPLATE_SUMMARY = "One paragraph describing the technical solution", readOptional = async (path) => readFile3(path, "utf8").catch(() => ""), clip = (text) => {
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
  return value && DATE_PATTERN.test(value) ? value : void 0;
}, countOpenQuestions = (contents) => contents.replace(/<!--[\s\S]*?-->/g, "").match(/\*\*Status:\*\*\s*open\b/gi)?.length ?? 0, readStage = async (specsPath, stage) => {
  let stagePath = join4(specsPath, stageFolderName(stage)), entries = await readdir(stagePath, { withFileTypes: !0 }).catch(
    () => []
  );
  return Promise.all(
    entries.filter((entry) => entry.isDirectory()).map(async (entry) => {
      let folder = join4(stagePath, entry.name), [approach, report, questions] = await Promise.all([
        readOptional(join4(folder, "APPROACH.md")),
        readOptional(join4(folder, "COMPLETION_REPORT.md")),
        readOptional(join4(folder, "OPEN_QUESTIONS.md"))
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
  let rootDir = await resolveSpecRoot(targetDir), specsPath = specsDir(targetDir, rootDir), [stages, memory] = await Promise.all([
    Promise.all(
      ["draft", "active", "archive"].map(
        (stage) => readStage(specsPath, stage)
      )
    ),
    readMemoryEntries(targetDir)
  ]), outcomes = new Map(memory.map((entry) => [entry.slug, entry]));
  return stages.flat().map((entry) => {
    let outcome = outcomes.get(entry.slug);
    return entry.stage !== "archive" || !outcome ? entry : {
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
  let link = `[${entry.slug}](specs/${stageFolderName(entry.stage)}/${entry.slug}/)`, questions = entry.openQuestions > 0 ? `${entry.openQuestions}` : "\u2014", summary = entry.summary || (entry.title !== entry.slug ? entry.title : "\u2014");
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
  return await ensureDir(join4(targetDir, rootDir)), await writeFileOverwrite(join4(targetDir, rootDir, INDEX_FILE), contents), contents;
};

// src/hooks/repair/repair.ts
var orphanReason = (entry, observed) => observed.some(
  (item) => item.name !== entry.name && (samePaths(item.paths, entry.paths) || item.stage !== entry.stage)
) ? "renamed-candidate" : "orphan", repairEntries = (map, observed) => {
  let folded = foldEntries(map, observed), observedNames = new Set(observed.map((item) => item.name)), unresolved = map.entries.filter((entry) => !observedNames.has(entry.name)).map((entry) => ({
    name: entry.name,
    paths: [...entry.paths],
    stage: entry.stage,
    reason: orphanReason(entry, observed)
  }));
  return {
    updatedMap: folded.map,
    classifications: folded.classifications,
    unresolved
  };
}, repair = async (targetDir, payload) => {
  let entries = parseObservedPayload(payload);
  if (entries.length === 0)
    throw new Error(
      "repair input needs `entries`, each with `name`, `stage`, and `paths`"
    );
  let map = await loadTrackingMap(targetDir), result = repairEntries(map, entries);
  return serializeTrackingMap(map) !== serializeTrackingMap(result.updatedMap) && await writeTrackingMap(targetDir, result.updatedMap), await refreshIndex(targetDir), `${JSON.stringify(
    {
      classifications: result.classifications,
      unresolved: result.unresolved
    },
    null,
    2
  )}
`;
};

// src/hooks/repair/index.ts
await runHook(import.meta.url, (args) => repair(cwd(), args[0] ?? "{}"));
