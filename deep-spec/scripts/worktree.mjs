#!/usr/bin/env node

// src/hooks/worktree/index.ts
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

// src/hooks/worktree/worktree.ts
import { access as access3 } from "node:fs/promises";

// src/core/task-index.ts
import { readdir, readFile as readFile3 } from "node:fs/promises";
import { join as join4 } from "node:path";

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

// src/core/task-locate.ts
var STAGE_FOLDERS = {
  draft: "drafts",
  active: "active",
  archive: "archive"
}, stageFolderName = (stage) => STAGE_FOLDERS[stage];

// src/core/tracking.ts
import { readFile as readFile2 } from "node:fs/promises";
import { join as join3 } from "node:path";
var STAGES = ["draft", "active", "archive"], isTaskStage = (value) => STAGES.includes(value), emptyTrackingMap = () => ({
  name: PACKAGE_NAME,
  entries: []
}), samePaths = (left, right) => {
  if (left.length !== right.length) return !1;
  let sortedRight = right.toSorted();
  return left.toSorted().every((path, index) => path === sortedRight[index]);
}, WORKTREE_KEYS = ["worktree", "branch", "base", "reused"], worktreeOf = (value) => Object.fromEntries(
  WORKTREE_KEYS.filter((key) => value[key] !== void 0).map((key) => [
    key,
    value[key]
  ])
), sameWorktree = (left, right) => WORKTREE_KEYS.every((key) => left[key] === right[key]), mergeWorktree = (observed, existing) => observed.stage === "archive" ? {} : { ...worktreeOf(existing ?? {}), ...worktreeOf(observed) }, matchItem = (observed, map) => {
  let existing = map.entries.find((entry) => entry.name === observed.name);
  if (existing) {
    let worktree2 = mergeWorktree(observed, existing), pathsChanged = !samePaths(existing.paths, observed.paths), stageChanged = existing.stage !== observed.stage, worktreeChanged = !sameWorktree(worktreeOf(existing), worktree2), classification = pathsChanged || stageChanged || worktreeChanged ? "moved" : "unchanged";
    return {
      entry: {
        name: existing.name,
        stage: observed.stage,
        paths: [...observed.paths],
        ...worktree2
      },
      classification: { name: existing.name, classification }
    };
  }
  return {
    entry: {
      name: observed.name,
      stage: observed.stage,
      paths: [...observed.paths],
      ...mergeWorktree(observed)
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
), isObservedEntry = (value) => typeof value == "object" && value !== null && typeof value.name == "string" && isTaskStage(value.stage) && Array.isArray(value.paths) && value.paths.every((path) => typeof path == "string"), parseWorktree = (candidate) => {
  let fields = {};
  return typeof candidate.worktree == "string" && candidate.worktree.length > 0 && (fields.worktree = candidate.worktree), typeof candidate.branch == "string" && candidate.branch.length > 0 && (fields.branch = candidate.branch), typeof candidate.base == "string" && candidate.base.length > 0 && (fields.base = candidate.base), candidate.reused === !0 && (fields.reused = !0), fields;
}, toObservedEntries = (value) => Array.isArray(value) ? value.filter(isObservedEntry).map((entry) => ({
  name: entry.name,
  stage: entry.stage,
  paths: [...entry.paths],
  ...parseWorktree(entry)
})) : [], parseObservedPayload = (raw) => {
  let parsed = JSON.parse(raw);
  return toObservedEntries(parsed.entries);
}, normalizeEntry = (value) => {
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
    let raw = await readFile2(
      join3(targetDir, rootDir, "tracking.json"),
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
  let rootDir = await resolveSpecRoot(targetDir), trackingPath = join3(targetDir, rootDir, "tracking.json");
  await ensureDir(join3(targetDir, rootDir)), await writeFileOverwrite(trackingPath, serializeTrackingMap(map));
};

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
  let rootDir = await resolveSpecRoot(targetDir), specsPath = specsDir(targetDir, rootDir), [stages, memory, tracking] = await Promise.all([
    Promise.all(
      ["draft", "active", "archive"].map(
        (stage) => readStage(specsPath, stage)
      )
    ),
    readMemoryEntries(targetDir),
    loadTrackingMap(targetDir)
  ]), outcomes = new Map(memory.map((entry) => [entry.slug, entry])), branches = new Map(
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
  return await ensureDir(join4(targetDir, rootDir)), await writeFileOverwrite(join4(targetDir, rootDir, INDEX_FILE), contents), contents;
};

// src/core/worktree.ts
import { execFile } from "node:child_process";
import { access as access2, readFile as readFile4 } from "node:fs/promises";
import { basename, dirname, isAbsolute, join as join5, resolve } from "node:path";
import { promisify } from "node:util";
var execFileAsync = promisify(execFile), CONFIG_FILE = "config.json", BRANCH_PREFIX = "deepspec/", DEFAULT_WORKTREE_CONFIG = {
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
}, worktreeRoot = (dir) => gitPath(dir, "--show-toplevel"), mainCheckoutRoot = async (dir) => {
  let commonDir = await gitPath(dir, "--git-common-dir");
  if (!(!commonDir || basename(commonDir) !== ".git"))
    return dirname(commonDir);
}, isLinkedWorktree = async (dir) => {
  let [gitDir, commonDir] = await Promise.all([
    gitPath(dir, "--git-dir"),
    gitPath(dir, "--git-common-dir")
  ]);
  return gitDir !== void 0 && commonDir !== void 0 && gitDir !== commonDir;
}, currentBranch = async (dir) => {
  let result = await runGit(dir, ["branch", "--show-current"]);
  return result.ok && result.stdout.length > 0 ? result.stdout : void 0;
}, exists = async (path) => access2(path).then(
  () => !0,
  () => !1
), hasSpecRoot = async (dir) => await exists(join5(dir, ROOT_DIR)) || await exists(join5(dir, LEGACY_ROOT_DIR)), readWorktreeConfig = async (workspace) => {
  let rootDir = await resolveSpecRoot(workspace), raw = await readFile4(
    join5(workspace, rootDir, CONFIG_FILE),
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
}, worktreePathFor = (mainRoot, slug, pattern) => resolve(
  mainRoot,
  pattern.replaceAll("{repo}", basename(mainRoot)).replaceAll("{slug}", slug)
), branchFor = (slug) => `${BRANCH_PREFIX}${slug}`;

// src/hooks/track/track.ts
var trackEntries = (map, observed) => {
  let folded = foldEntries(map, observed);
  return {
    updatedMap: folded.map,
    classifications: folded.classifications
  };
}, track = async (targetDir, payload) => {
  let entries = parseObservedPayload(payload);
  if (entries.length === 0)
    return `${JSON.stringify({ classifications: [] }, null, 2)}
`;
  let map = await loadTrackingMap(targetDir), result = trackEntries(map, entries);
  return serializeTrackingMap(map) !== serializeTrackingMap(result.updatedMap) && await writeTrackingMap(targetDir, result.updatedMap), await refreshIndex(targetDir), `${JSON.stringify({ classifications: result.classifications }, null, 2)}
`;
};

// src/hooks/worktree/worktree.ts
var exists2 = async (path) => access3(path).then(
  () => !0,
  () => !1
), fail = (slug, error, extra = {}) => ({
  ok: !1,
  slug,
  error,
  ...extra
}), findEntry = async (workspace, slug) => (await loadTrackingMap(workspace)).entries.find(
  (entry) => entry.name === slug
), record = async (workspace, entry, fields) => {
  await track(
    workspace,
    JSON.stringify({
      entries: [
        { name: entry.name, stage: entry.stage, paths: entry.paths, ...fields }
      ]
    })
  );
}, forget = async (workspace, slug) => {
  let map = await loadTrackingMap(workspace), next = {
    ...map,
    entries: map.entries.map(
      (entry) => entry.name === slug ? { name: entry.name, stage: entry.stage, paths: entry.paths } : entry
    )
  };
  serializeTrackingMap(map) !== serializeTrackingMap(next) && (await writeTrackingMap(workspace, next), await refreshIndex(workspace));
}, openWorktree = async (dir, slug) => {
  let workspace = await resolveWorkspace(dir), config = await readWorktreeConfig(workspace);
  if (!config.enabled) return { ok: !0, enabled: !1, slug };
  let entry = await findEntry(workspace, slug);
  if (!entry)
    return fail(
      slug,
      `Task "${slug}" is not in tracking.json \u2014 run track first`
    );
  let main = await mainCheckoutRoot(workspace) ?? workspace, base = entry.base ?? config.base ?? await currentBranch(main);
  if (entry.worktree && await exists2(entry.worktree))
    return {
      ok: !0,
      enabled: !0,
      slug,
      worktree: entry.worktree,
      branch: entry.branch,
      base,
      created: !1,
      reused: entry.reused === !0
    };
  if (!base)
    return fail(
      slug,
      "Cannot find the base branch: the main checkout is in detached HEAD \u2014 set worktrees.base in .deepspec/config.json"
    );
  if (await isLinkedWorktree(dir)) {
    let root = await worktreeRoot(dir) ?? dir, branch2 = await currentBranch(root);
    return branch2 ? (await record(workspace, entry, {
      worktree: root,
      branch: branch2,
      base,
      reused: !0
    }), {
      ok: !0,
      enabled: !0,
      slug,
      worktree: root,
      branch: branch2,
      base,
      created: !1,
      reused: !0
    }) : fail(slug, `The current worktree ${root} is in detached HEAD`);
  }
  let path = worktreePathFor(main, slug, config.dir), branch = branchFor(slug), created = !1;
  if (await exists2(path)) {
    if (await currentBranch(path) !== branch)
      return fail(
        slug,
        `${path} exists but is not on branch ${branch} \u2014 move it or set worktrees.dir`
      );
  } else {
    let branchExists = (await runGit(main, [
      "rev-parse",
      "--verify",
      "--quiet",
      `refs/heads/${branch}`
    ])).ok, added = await runGit(
      main,
      branchExists ? ["worktree", "add", path, branch] : ["worktree", "add", "-b", branch, path, base]
    );
    if (!added.ok)
      return fail(slug, `git worktree add failed: ${added.stderr}`);
    created = !0;
  }
  return await record(workspace, entry, { worktree: path, branch, base }), {
    ok: !0,
    enabled: !0,
    slug,
    worktree: path,
    branch,
    base,
    created,
    reused: !1
  };
}, conflictedFiles = async (dir) => (await runGit(dir, ["diff", "--name-only", "--diff-filter=U"])).stdout.split(`
`).filter((line) => line.length > 0), closeWorktree = async (dir, slug) => {
  let workspace = await resolveWorkspace(dir), entry = await findEntry(workspace, slug);
  if (!entry) return fail(slug, `Task "${slug}" is not in tracking.json`);
  if (!entry.worktree || !entry.branch)
    return { ok: !0, slug, skipped: !0 };
  let config = await readWorktreeConfig(workspace), { worktree: worktree2, branch } = entry;
  if (!await exists2(worktree2))
    return fail(
      slug,
      `Worktree ${worktree2} does not exist \u2014 join ${branch} by hand or re-run open`
    );
  let status = await runGit(worktree2, ["status", "--porcelain"]);
  if (status.stdout.length > 0)
    return fail(
      slug,
      `Worktree ${worktree2} has uncommitted changes \u2014 commit them before complete`,
      { files: status.stdout.split(`
`).map((line) => line.slice(3)) }
    );
  let main = await mainCheckoutRoot(workspace) ?? workspace, base = entry.base ?? config.base ?? await currentBranch(main);
  if (config.join === "pr")
    return {
      ok: !0,
      slug,
      join: "pr",
      merged: !1,
      worktree: worktree2,
      branch,
      base,
      next: [
        `git -C "${worktree2}" push -u origin ${branch}`,
        `gh pr create --base ${base} --head ${branch} --fill`
      ]
    };
  let checkedOut = await currentBranch(main);
  if (!base || checkedOut !== base)
    return fail(
      slug,
      `The main checkout ${main} is on ${checkedOut ?? "detached HEAD"}, expected ${base} \u2014 switch it before complete`
    );
  let merge = await runGit(main, [
    "merge",
    "--no-ff",
    "--no-edit",
    "-m",
    `Merge branch '${branch}' (deepspec: ${slug})`,
    branch
  ]);
  if (!merge.ok) {
    let conflicts = await conflictedFiles(main);
    return await runGit(main, ["merge", "--abort"]), fail(
      slug,
      conflicts.length > 0 ? `Merge of ${branch} into ${base} has conflicts \u2014 nothing was merged` : `Merge of ${branch} into ${base} failed: ${merge.stderr || merge.stdout}`,
      { conflicts, worktree: worktree2, branch, base }
    );
  }
  let removed = !1;
  return entry.reused || (await runGit(main, ["worktree", "remove", worktree2])).ok && (await runGit(main, ["branch", "-d", branch]), removed = !0), await forget(workspace, slug), {
    ok: !0,
    slug,
    join: "merge",
    merged: !0,
    removed,
    worktree: worktree2,
    branch,
    base
  };
}, worktree = async (dir, payload) => {
  let parsed = JSON.parse(payload), { action, slug } = parsed;
  if (typeof slug != "string" || slug.length === 0)
    throw new Error("worktree input needs a non-empty `slug` string");
  if (action !== "open" && action !== "close")
    throw new Error('worktree input needs `action`: "open" or "close"');
  let result = action === "open" ? await openWorktree(dir, slug) : await closeWorktree(dir, slug);
  return `${JSON.stringify(result, null, 2)}
`;
};

// src/hooks/worktree/index.ts
await runHook(import.meta.url, (args) => worktree(cwd(), args[0] ?? "{}"));
