#!/usr/bin/env node

// src/hooks/memory/index.ts
import { cwd } from "node:process";

// src/cli/run-hook.ts
import process, { argv, stderr, stdout } from "node:process";
import { pathToFileURL } from "node:url";
var runHook = async (moduleUrl, handler) => {
  if (moduleUrl === pathToFileURL(argv[1]).href)
    try {
      stdout.write(await handler(argv.slice(2)));
    } catch (error) {
      stderr.write(`${error instanceof Error ? error.message : String(error)}
`), process.exitCode = 1;
    }
};

// src/core/memory-write.ts
import { readFile as readFile2, writeFile as writeFile2 } from "node:fs/promises";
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
var specsDir = (workspacePath, rootDir) => join(workspacePath, rootDir, "specs");

// src/core/fs-actions.ts
import { mkdir, writeFile } from "node:fs/promises";
var ensureDir = async (dir) => {
  await mkdir(dir, { recursive: !0 });
};
var writeFileOverwrite = async (filePath, contents) => {
  await writeFile(filePath, contents, "utf8");
};

// src/core/memory-view.ts
import { readFile } from "node:fs/promises";
import { join as join2 } from "node:path";
var ENTRY_PATTERN = /^\[(\d{4}-\d{2}-\d{2})\]\s+\[([^\]]+)\]:\s+(.+?)(?:\.\s+Ref:.*)?$/, parseMemoryLine = (line) => {
  let match = line.trim().match(ENTRY_PATTERN);
  if (!match) return;
  let summaryRaw = match[3].trim(), discardedMatch = summaryRaw.match(/^\[discarded\]\s*(.*)$/i);
  return {
    date: match[1],
    slug: match[2],
    summary: discardedMatch ? discardedMatch[1].trim() || "Discarded draft" : summaryRaw,
    discarded: !!discardedMatch
  };
}, readMemoryEntries = async (targetDir) => {
  let rootDir = await resolveSpecRoot(targetDir), memoryPath = join2(targetDir, rootDir, "memory.md"), contents;
  try {
    contents = await readFile(memoryPath, "utf8");
  } catch {
    return [];
  }
  return contents.split(`
`).map(parseMemoryLine).filter((entry) => entry !== void 0);
};

// src/core/memory-write.ts
var ARCHIVED_HEADING = "## Archived Tasks", LESSONS_HEADING = "## Lessons", DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/, EMPTY_MEMORY = `# DeepSpec Memory

${ARCHIVED_HEADING}

${LESSONS_HEADING}
`, today = () => (/* @__PURE__ */ new Date()).toISOString().slice(0, 10), cleanText = (text) => text.replace(/\s+/g, " ").trim().replace(/\.+$/, "").trim(), cleanLesson = (slug, lesson) => cleanText(
  lesson.trim().replace(/^-\s*/, "").replace(new RegExp(`^\\[${escapeRegExp(slug)}\\]\\s*`), "")
), escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), isHeading = (line) => /^##?\s/.test(line), formatOutcomeLine = (record) => {
  let summary = cleanText(record.outcome), body = record.discarded ? `[discarded] ${summary}` : summary;
  return `[${record.date}] [${record.slug}]: ${body}. Ref: specs/archive/${record.slug}`;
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
  let lines = ensureSkeleton(contents), line = formatOutcomeLine(record), existing = lines.findIndex(
    (candidate) => parseMemoryLine(candidate)?.slug === record.slug
  );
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
  return {
    contents: `${lines.join(`
`).trimEnd()}
`,
    line,
    replaced: existing !== -1,
    lessons: lessons.length
  };
}, parseMemoryPayload = (payload) => {
  let parsed = JSON.parse(payload), { slug, outcome, date, discarded, lessons } = parsed;
  if (typeof slug != "string" || !/^[^\s[\]]+$/.test(slug))
    throw new Error("memory input needs a `slug` without spaces or brackets");
  if (typeof outcome != "string" || cleanText(outcome).length === 0)
    throw new Error("memory input needs a non-empty `outcome` string");
  if (date !== void 0 && (typeof date != "string" || !DATE_PATTERN.test(date)))
    throw new Error("memory `date` must be YYYY-MM-DD");
  if (lessons !== void 0 && (!Array.isArray(lessons) || lessons.some((item) => typeof item != "string")))
    throw new Error("memory `lessons` must be an array of strings");
  return {
    slug,
    outcome,
    date: date ?? today(),
    discarded: discarded === !0,
    lessons
  };
}, recordMemory = async (targetDir, record) => {
  let rootDir = await resolveSpecRoot(targetDir), memoryPath = join3(targetDir, rootDir, "memory.md"), existing = await readFile2(memoryPath, "utf8").catch(() => ""), result = upsertMemory(existing, record);
  return result.contents !== existing && (await ensureDir(join3(targetDir, rootDir)), await writeFile2(memoryPath, result.contents, "utf8")), result;
};

// src/core/task-index.ts
import { readdir, readFile as readFile3 } from "node:fs/promises";
import { join as join4 } from "node:path";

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
var INDEX_FILE = "INDEX.md", SUMMARY_LIMIT = 140, DATE_PATTERN2 = /^\d{4}-\d{2}-\d{2}$/, TEMPLATE_SUMMARY = "One paragraph describing the technical solution", readOptional = async (path) => readFile3(path, "utf8").catch(() => ""), clip = (text) => {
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
  let rootDir = await resolveSpecRoot(targetDir), specsPath = specsDir(targetDir, rootDir), [stages, memory2] = await Promise.all([
    Promise.all(
      ["draft", "active", "archive"].map(
        (stage) => readStage(specsPath, stage)
      )
    ),
    readMemoryEntries(targetDir)
  ]), outcomes = new Map(memory2.map((entry) => [entry.slug, entry]));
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
    "- [memory.md](memory.md) \u2014 archived outcomes and reusable lessons",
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

// src/hooks/memory/memory.ts
var memory = async (targetDir, payload) => {
  let result = await recordMemory(targetDir, parseMemoryPayload(payload));
  return await refreshIndex(targetDir), `${JSON.stringify(
    { line: result.line, replaced: result.replaced, lessons: result.lessons },
    null,
    2
  )}
`;
};

// src/hooks/memory/index.ts
await runHook(import.meta.url, (args) => memory(cwd(), args[0] ?? "{}"));
