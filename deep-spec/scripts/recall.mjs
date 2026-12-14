#!/usr/bin/env node

// src/hooks/recall/index.ts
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

// src/core/memory-recall.ts
var NOTE_EMPTY = "Memory has nothing on this. Do not guess: read the code or ask the user.", NOTE_FOUND = "Hints, not facts: verify each item against the current code before relying on it. If the code disagrees, the code wins \u2014 offer to forget the lesson. If you cannot verify an item that matters, ask the user.", normalizePath = (path) => path.trim().replace(/^\.\//, "").replace(/\/+$/, ""), overlaps = (left, right) => left === right || left.startsWith(`${right}/`) || right.startsWith(`${left}/`), pathScore = (item, query) => query.filter(
  (path) => item.paths.some((own) => overlaps(normalizePath(own), path))
).length, termScore = (item, terms) => {
  let haystack = [item.slug, item.summary, ...item.lessons].join(`
`).toLowerCase();
  return terms.filter((term) => haystack.includes(term)).length;
}, ageInDays = (date, now) => Math.max(
  0,
  Math.floor((now.getTime() - Date.parse(`${date}T00:00:00Z`)) / 864e5)
), recallFrom = (items, query) => {
  let paths = (query.paths ?? []).map(normalizePath).filter(Boolean), terms = (query.terms ?? []).map((term) => term.trim().toLowerCase()).filter(Boolean), limit = Math.min(query.limit ?? 5, 20), now = query.now ?? /* @__PURE__ */ new Date(), ranked = items.map((item) => ({
    item,
    byPath: pathScore(item, paths),
    byTerm: termScore(item, terms)
  })).filter(({ byPath, byTerm }) => byPath > 0 || byTerm > 0).toSorted(
    (left, right) => right.byPath - left.byPath || right.byTerm - left.byTerm || right.item.date.localeCompare(left.item.date) || left.item.slug.localeCompare(right.item.slug)
  ), entries = ranked.slice(0, limit).map(({ item }) => ({
    slug: item.slug,
    date: item.date,
    ageDays: ageInDays(item.date, now),
    status: item.discarded ? "discarded" : "done",
    outcome: item.summary,
    lessons: item.lessons,
    paths: item.paths,
    ref: `specs/archive/${item.slug}`
  }));
  return {
    entries,
    total: ranked.length,
    note: entries.length > 0 ? NOTE_FOUND : NOTE_EMPTY
  };
}, parseRecallPayload = (payload) => {
  let parsed = JSON.parse(payload), { paths, terms, limit } = parsed, stringList = (value) => Array.isArray(value) && value.every((item) => typeof item == "string");
  for (let [name, value] of Object.entries({ paths, terms }))
    if (value !== void 0 && !stringList(value))
      throw new Error(`recall \`${name}\` must be an array of strings`);
  if (limit !== void 0 && (typeof limit != "number" || !Number.isInteger(limit) || limit < 1))
    throw new Error("recall `limit` must be a positive integer");
  return {
    paths,
    terms,
    limit
  };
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

// src/hooks/recall/recall.ts
var recall = async (targetDir, payload) => {
  let query = parseRecallPayload(payload), result = recallFrom(await readMemoryEntries(targetDir), query);
  return `${JSON.stringify(result, null, 2)}
`;
};

// src/hooks/recall/index.ts
await runHook(
  import.meta.url,
  async (args) => recall(await resolveWorkspace(cwd()), args[0] ?? "{}")
);
