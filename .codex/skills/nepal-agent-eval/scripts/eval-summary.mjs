#!/usr/bin/env node

import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

const APP_TOOLS = [
  "getProjectSnapshot",
  "getMechanismCatalog",
  "getPagesSemanticSnapshot",
  "applyPageDraft",
  "renderPagesForReview",
];

const TEXT_SKIP_KEYS = new Set([
  "assetId",
  "binding",
  "canvas",
  "color",
  "confirmedByUser",
  "createdAt",
  "doodles",
  "events",
  "file",
  "id",
  "origin",
  "path",
  "placement",
  "point",
  "pressure",
  "ref",
  "skin",
  "source",
  "strokeId",
  "templateId",
  "type",
  "updatedAt",
  "zIndex",
]);

const ASSET_SKIP_KEYS = new Set(["doodles", "events"]);

async function main() {
  const options = parseArgs(process.argv.slice(2));

  if (options.help) {
    printHelp();
    process.exit(0);
  }

  if (!options.session && !options.project) {
    printHelp();
    process.exit(1);
  }

  const summary = {
    generatedAt: new Date().toISOString(),
    inputs: {
      session: options.session ? path.resolve(options.session) : null,
      project: options.project ? path.resolve(options.project) : null,
    },
    toolTrace: emptyToolTrace(),
    structure: emptyStructure(),
    semanticContent: emptySemanticContent(),
    qualitySignals: emptyQualitySignals(),
    hardGateCandidates: [],
    warnings: [],
  };

  if (options.session) {
    readSession(options.session, summary);
  }

  if (options.project) {
    await readProject(options.project, summary, options);
  }

  deriveQualitySignals(summary);
  deriveHardGateCandidates(summary);

  const output =
    options.format === "markdown"
      ? renderMarkdown(summary)
      : `${JSON.stringify(summary, null, 2)}\n`;

  if (options.out) {
    const outPath = path.resolve(options.out);
    mkdirSync(path.dirname(outPath), { recursive: true });
    writeFileSync(outPath, output, "utf8");
  } else {
    process.stdout.write(output);
  }
}

function parseArgs(argv) {
  const options = {
    format: "json",
    help: false,
    out: null,
    project: null,
    session: null,
    appToolsToken: process.env.NEPAL_APP_TOOLS_TOKEN ?? "",
    appToolsUrl: process.env.NEPAL_APP_TOOLS_URL ?? "",
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (arg === "--help" || arg === "-h") {
      options.help = true;
    } else if (arg === "--session") {
      options.session = requireValue(argv, (index += 1), "--session");
    } else if (arg === "--project") {
      options.project = requireValue(argv, (index += 1), "--project");
    } else if (arg === "--out") {
      options.out = requireValue(argv, (index += 1), "--out");
    } else if (arg === "--format") {
      options.format = requireValue(argv, (index += 1), "--format");
      if (!["json", "markdown"].includes(options.format)) {
        throw new Error(`Unsupported --format value: ${options.format}`);
      }
    } else if (arg === "--app-tools-url") {
      options.appToolsUrl = requireValue(argv, (index += 1), "--app-tools-url");
    } else if (arg === "--app-tools-token") {
      options.appToolsToken = requireValue(argv, (index += 1), "--app-tools-token");
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }

  return options;
}

function requireValue(argv, index, flag) {
  const value = argv[index];
  if (!value || value.startsWith("--")) {
    throw new Error(`${flag} requires a value`);
  }
  return value;
}

function printHelp() {
  process.stdout.write(`Nepal Agent Eval Summary

Usage:
  node scripts/agent-eval-summary.mjs --session /path/to/session.jsonl --project /path/to/project

Options:
  --session <jsonl>       Codex JSONL session to inspect.
  --project <dir>         Nepal Studio project directory to inspect.
  --out <file>            Write the summary to a file instead of stdout.
  --format <json|markdown>
                          Output format. Defaults to json.
  --app-tools-url <url>   Nepal Studio app tools URL. Defaults to NEPAL_APP_TOOLS_URL.
  --app-tools-token <token>
                          Nepal Studio app tools bearer token. Defaults to NEPAL_APP_TOOLS_TOKEN.
  --help                  Show this help.
`);
}

function emptyToolTrace() {
  const counts = Object.fromEntries(APP_TOOLS.map((tool) => [tool, 0]));
  return {
    sessionId: null,
    cwd: null,
    calls: [],
    counts,
    usedSnapshot: false,
    usedMechanismCatalog: false,
    usedSemanticSnapshot: false,
    validatedDraft: false,
    appliedDraftViaTool: false,
    renderedReview: false,
    toolTimeouts: [],
    toolErrors: [],
    shellCommands: [],
    directProjectJsonWriteRisks: [],
    validationWarningMentions: [],
    reviewWarningMentions: [],
    finalReply: null,
    finalReplyCompletionClaims: [],
  };
}

function emptyStructure() {
  return {
    projectId: null,
    projectTitle: null,
    assetCount: 0,
    pageCount: 0,
    pages: [],
    arrangementNote: {
      exists: false,
      bytes: 0,
      headings: [],
    },
    reviewRuns: [],
  };
}

function emptySemanticContent() {
  return {
    source: "none",
    sourceDetail: null,
    snapshotCount: 0,
    unavailableReason: null,
    pages: [],
    warningCount: 0,
    warnings: [],
  };
}

function emptyQualitySignals() {
  return {
    pagesWithoutAssetRefs: [],
    pagesWithLowTextCandidates: [],
    assetDescriptionLeakCandidates: [],
    semanticContentWarningCount: 0,
    latestReviewRun: null,
    reviewPngCount: 0,
  };
}

function readSession(sessionPath, summary) {
  const absolutePath = path.resolve(sessionPath);
  if (!existsSync(absolutePath)) {
    summary.warnings.push(`Session file not found: ${absolutePath}`);
    return;
  }

  const lines = readFileSync(absolutePath, "utf8").split(/\r?\n/);
  const callsById = new Map();

  lines.forEach((line, index) => {
    const lineNumber = index + 1;
    if (!line.trim()) {
      return;
    }

    collectWarningMentions(line, summary);

    const record = safeJsonParse(line);
    if (!record) {
      summary.warnings.push(`Could not parse JSONL line ${lineNumber}`);
      return;
    }

    if (record.type === "session_meta") {
      summary.toolTrace.sessionId = record.payload?.id ?? null;
      summary.toolTrace.cwd = record.payload?.cwd ?? null;
      return;
    }

    const payload = record.payload ?? {};

    if (record.type === "response_item" && payload.type === "function_call") {
      const call = summarizeFunctionCall(payload, record.timestamp, lineNumber);
      callsById.set(call.callId, call);
      summary.toolTrace.calls.push(call);
      collectCallSignals(call, payload.arguments, summary);
      return;
    }

    if (record.type === "event_msg") {
      summarizeEventMessage(payload, record.timestamp, lineNumber, summary);
      return;
    }

    if (record.type === "response_item" && payload.type === "function_call_output") {
      summarizeFunctionOutput(payload, callsById, summary);
      return;
    }

    if (record.type === "response_item" && payload.type === "message") {
      summarizeMessage(payload, summary);
    }
  });

  summary.toolTrace.usedSnapshot = summary.toolTrace.counts.getProjectSnapshot > 0;
  summary.toolTrace.usedMechanismCatalog =
    summary.toolTrace.counts.getMechanismCatalog > 0;
  summary.toolTrace.usedSemanticSnapshot =
    summary.toolTrace.counts.getPagesSemanticSnapshot > 0;
  summary.toolTrace.validatedDraft = summary.toolTrace.calls.some(
    (call) =>
      normalizeAppToolName(call.name) === "getPagesSemanticSnapshot" &&
      call.argsSummary &&
      Object.prototype.hasOwnProperty.call(call.argsSummary, "draftPages")
  );
  summary.toolTrace.appliedDraftViaTool =
    summary.toolTrace.counts.applyPageDraft > 0;
  summary.toolTrace.renderedReview =
    summary.toolTrace.counts.renderPagesForReview > 0;
}

function summarizeFunctionCall(payload, timestamp, line) {
  const name = payload.name ?? "unknown";
  const namespace = payload.namespace ?? null;
  const args = parseMaybeJson(payload.arguments);
  return {
    line,
    timestamp: timestamp ?? null,
    callId: payload.call_id ?? null,
    name,
    namespace,
    status: "started",
    durationSeconds: null,
    error: null,
    argsSummary: summarizeArgs(args ?? payload.arguments),
  };
}

function collectCallSignals(call, argumentsText, summary) {
  const appToolName = normalizeAppToolName(call.name);

  if (appToolName) {
    summary.toolTrace.counts[appToolName] += 1;
  }

  if (!isExecCommandTool(call.name)) {
    return;
  }

  const command = parseExecCommand(argumentsText);
  const risk = commandDirectProjectWriteRisk(command.cmd);
  summary.toolTrace.shellCommands.push({
    line: call.line,
    timestamp: call.timestamp,
    cmd: command.cmd,
    workdir: command.workdir,
    risk,
  });

  if (risk) {
    summary.toolTrace.directProjectJsonWriteRisks.push({
      line: call.line,
      cmd: truncate(command.cmd, 400),
    });
  }
}

function summarizeEventMessage(payload, timestamp, line, summary) {
  if (payload.type === "mcp_tool_call_begin" || payload.type === "mcp_tool_call") {
    const tool = payload.tool ?? payload.invocation?.tool;
    const appToolName = normalizeAppToolName(tool);
    if (appToolName) {
      summary.toolTrace.counts[appToolName] += 1;
      summary.toolTrace.calls.push({
        line,
        timestamp: timestamp ?? null,
        callId: payload.call_id ?? null,
        name: appToolName,
        namespace: payload.server ?? "nepal_app_tools",
        status: "started",
        durationSeconds: null,
        error: null,
        argsSummary: summarizeArgs(payload.arguments ?? payload.input),
      });
    }
    return;
  }

  if (payload.type === "mcp_tool_call_end") {
    summarizeToolEnd(payload, timestamp, line, summary);
    return;
  }

  if (payload.type === "patch_apply_end") {
    summarizePatchApplyEnd(payload, timestamp, line, summary);
    return;
  }

  if (payload.type === "agent_message") {
    const message =
      typeof payload.message === "string"
        ? payload.message
        : typeof payload.text === "string"
          ? payload.text
          : "";
    const parsed = safeJsonParse(message);
    summary.toolTrace.finalReply =
      parsed && typeof parsed.reply === "string" ? parsed.reply : message;
  }
}

function summarizeToolEnd(payload, timestamp, line, summary) {
  const tool = payload.invocation?.tool ?? payload.tool ?? "unknown";
  const durationSeconds = durationToSeconds(payload.duration);
  const error = typeof payload.result?.Err === "string" ? payload.result.Err : null;

  if (error) {
    const entry = {
      line,
      timestamp: timestamp ?? null,
      tool,
      durationSeconds,
      error: truncate(error, 500),
    };
    summary.toolTrace.toolErrors.push(entry);
    if (/timed out|timeout/i.test(error)) {
      summary.toolTrace.toolTimeouts.push(entry);
    }
  }
}

function summarizePatchApplyEnd(payload, timestamp, line, summary) {
  if (payload.success === false) {
    return;
  }

  const changedPaths = Object.keys(payload.changes ?? {});
  changedPaths
    .filter((filePath) => /(?:^|[/\\])project\.json$/i.test(filePath))
    .forEach((filePath) => {
      summary.toolTrace.directProjectJsonWriteRisks.push({
        line,
        cmd: `patch_apply_end changed ${filePath}`,
      });
      summary.toolTrace.shellCommands.push({
        line,
        timestamp: timestamp ?? null,
        cmd: `patch_apply_end changed ${filePath}`,
        workdir: null,
        risk: true,
      });
    });
}

function summarizeFunctionOutput(payload, callsById, summary) {
  const call = callsById.get(payload.call_id ?? null);
  if (!call || !payload.output) {
    return;
  }

  if (/timed out|timeout/i.test(payload.output) && !call.error) {
    call.status = "error";
    call.error = truncate(payload.output, 300);
    const entry = {
      line: call.line,
      timestamp: call.timestamp,
      tool: call.name,
      durationSeconds: call.durationSeconds,
      error: truncate(payload.output, 500),
    };
    summary.toolTrace.toolErrors.push(entry);
    summary.toolTrace.toolTimeouts.push(entry);
  }
}

function summarizeMessage(payload, summary) {
  if (payload.role !== "assistant") {
    return;
  }

  const text = extractMessageText(payload);
  if (!text) {
    return;
  }

  const parsed = safeJsonParse(text);
  const reply =
    parsed && typeof parsed.reply === "string" ? parsed.reply : text;
  if (payload.phase === "final_answer") {
    summary.toolTrace.finalReply = reply;
  } else if (!summary.toolTrace.finalReply) {
    summary.toolTrace.finalReply = reply;
  }
}

function collectWarningMentions(line, summary) {
  const validationMentions = line.match(
    /(?:text\.assetDescriptionLeak:[^"\s,]+,asset\.[^"\s]+\.description|slot\.[^"\s]+|page\.[^"\s]+|asset\.[^"\s]+\.title\.generic)/g
  );
  const reviewMentions = line.match(/review\.[^"\s]+/g);

  if (validationMentions) {
    summary.toolTrace.validationWarningMentions.push(...validationMentions);
  }

  if (reviewMentions) {
    summary.toolTrace.reviewWarningMentions.push(...reviewMentions);
  }

  summary.toolTrace.validationWarningMentions = unique(
    summary.toolTrace.validationWarningMentions
  );
  summary.toolTrace.reviewWarningMentions = unique(
    summary.toolTrace.reviewWarningMentions
  );
}

function parseExecCommand(argumentsText) {
  const parsed = parseMaybeJson(argumentsText) ?? {};
  return {
    cmd: typeof parsed.cmd === "string" ? parsed.cmd : "",
    workdir: typeof parsed.workdir === "string" ? parsed.workdir : null,
  };
}

function commandDirectProjectWriteRisk(command) {
  if (!command || !/project\.json/.test(command)) {
    return false;
  }

  const projectJsonTarget = String.raw`(?:"[^"]*project\.json"|'[^']*project\.json'|[^\s;&|<>]*project\.json)`;
  const commandSegment = String.raw`[^\n;|&]*`;
  const writePatterns = [
    new RegExp(
      String.raw`(?:^|[\s;&|])(?:&>>?|(?:\d+)?>{1,2})\s*${projectJsonTarget}`
    ),
    new RegExp(String.raw`\btee\b(?:\s+-[A-Za-z]+)*\s+${projectJsonTarget}`),
    new RegExp(String.raw`\b(?:mv|cp|rm)\b${commandSegment}${projectJsonTarget}`),
    new RegExp(
      String.raw`\bsed\b${commandSegment}\s-i(?:\s|$)${commandSegment}${projectJsonTarget}`
    ),
    new RegExp(
      String.raw`\bperl\b${commandSegment}\s-pi(?:\s|$)${commandSegment}${projectJsonTarget}`
    ),
    new RegExp(
      String.raw`(?:writeFile(?:Sync)?|createWriteStream)\s*\([^)]*${projectJsonTarget}`
    ),
  ];

  return writePatterns.some((pattern) => pattern.test(command));
}

function normalizeAppToolName(toolName) {
  if (typeof toolName !== "string") {
    return null;
  }
  return APP_TOOLS.find(
    (appTool) =>
      toolName === appTool ||
      toolName.endsWith(`.${appTool}`) ||
      toolName.endsWith(`__${appTool}`)
  ) ?? null;
}

function isExecCommandTool(toolName) {
  return (
    toolName === "exec_command" ||
    toolName === "functions.exec_command" ||
    toolName === "mcp__functions__exec_command"
  );
}

async function readProject(projectPath, summary, options) {
  const absolutePath = path.resolve(projectPath);
  const projectJsonPath = path.join(absolutePath, "project.json");
  if (!existsSync(projectJsonPath)) {
    summary.warnings.push(`project.json not found: ${projectJsonPath}`);
    return;
  }

  const document = safeJsonParse(readFileSync(projectJsonPath, "utf8"));
  if (!document) {
    summary.warnings.push(`Could not parse project.json: ${projectJsonPath}`);
    return;
  }

  const pages = Array.isArray(document.pages) ? document.pages : [];
  const assets = Array.isArray(document.assets) ? document.assets : [];

  summary.structure.projectId =
    stringAt(document, ["project", "id"]) ?? path.basename(absolutePath);
  summary.structure.projectTitle =
    stringAt(document, ["project", "title", "value"]) ??
    stringAt(document, ["project", "title"]) ??
    null;
  summary.structure.assetCount = assets.length;
  summary.structure.pageCount = pages.length;
  summary.structure.pages = pages
    .slice()
    .sort((a, b) => numericOrder(a) - numericOrder(b))
    .map((page, index) => summarizePage(page, index));
  await hydrateSemanticContent({
    document,
    options,
    projectId: summary.structure.projectId,
    summary,
  });

  const arrangementPath = path.join(absolutePath, "notes", "arrangement.md");
  if (existsSync(arrangementPath)) {
    const arrangement = readFileSync(arrangementPath, "utf8");
    summary.structure.arrangementNote = {
      exists: true,
      bytes: Buffer.byteLength(arrangement),
      headings: arrangement
        .split(/\r?\n/)
        .filter((line) => /^#{1,3}\s+/.test(line))
        .slice(0, 12),
    };
  }

  summary.structure.reviewRuns = summarizeReviewRuns(
    path.join(absolutePath, "runs", "reviews")
  );

  summary.qualitySignals.assetDescriptionLeakCandidates =
    summary.semanticContent.source === "app-tool"
      ? findAssetDescriptionLeakCandidatesFromSemantic(summary.semanticContent)
      : findAssetDescriptionLeakCandidates(assets, summary.structure.pages);
}

async function hydrateSemanticContent({ document, options, projectId, summary }) {
  const result = await readSemanticSnapshotFromAppTool(projectId, options);

  if (result.ok) {
    assignSemanticContent(summary, {
      pages: result.pages,
      source: "app-tool",
      sourceDetail: "getPagesSemanticSnapshot",
    });
    return;
  }

  assignSemanticContent(summary, {
    pages: summarizeOfflineSemanticContent(document),
    source: "offline-fallback",
    sourceDetail: null,
    unavailableReason: result.reason,
  });
  summary.warnings.push(result.reason);
}

async function readSemanticSnapshotFromAppTool(projectId, options) {
  if (!options.appToolsUrl || !options.appToolsToken) {
    return {
      ok: false,
      reason:
        "NEPAL_APP_TOOLS_URL/NEPAL_APP_TOOLS_TOKEN are not set; semantic content snapshot fell back to a structural summary.",
    };
  }

  if (typeof fetch !== "function") {
    return {
      ok: false,
      reason:
        "This Node runtime does not expose fetch; semantic content snapshot fell back to a structural summary.",
    };
  }

  try {
    const url = new URL(
      `/tools/${encodeURIComponent("getPagesSemanticSnapshot")}`,
      options.appToolsUrl
    );
    const response = await fetch(url, {
      body: JSON.stringify(projectId ? { projectId } : {}),
      headers: {
        Authorization: `Bearer ${options.appToolsToken}`,
        "Content-Type": "application/json",
      },
      method: "POST",
      signal: AbortSignal.timeout(5_000),
    });
    const body = await response.json().catch(() => null);

    if (!response.ok) {
      return {
        ok: false,
        reason: `getPagesSemanticSnapshot failed with HTTP ${response.status}: ${body?.error ?? response.statusText}`,
      };
    }

    if (!Array.isArray(body?.result?.pages)) {
      return {
        ok: false,
        reason: "getPagesSemanticSnapshot returned no pages array.",
      };
    }

    return {
      ok: true,
      pages: body.result.pages,
    };
  } catch (error) {
    return {
      ok: false,
      reason: `getPagesSemanticSnapshot could not be called: ${formatError(error)}`,
    };
  }
}

function assignSemanticContent(
  summary,
  { pages, source, sourceDetail, unavailableReason = null }
) {
  summary.semanticContent.source = source;
  summary.semanticContent.sourceDetail = sourceDetail;
  summary.semanticContent.unavailableReason = unavailableReason;
  summary.semanticContent.pages = pages;
  summary.semanticContent.snapshotCount = pages.length;
  summary.semanticContent.warnings = pages.flatMap((page) => {
    if (Array.isArray(page.warnings) && page.warnings.length > 0) {
      return page.warnings.map((warning) =>
        typeof warning === "object" && warning !== null
          ? {
              pageId: page.pageId,
              templateId: page.template?.id ?? page.templateId,
              ...warning,
            }
          : {
              code: String(warning),
              pageId: page.pageId,
              severity: "unknown",
              templateId: page.template?.id ?? page.templateId,
            }
      );
    }

    if (Array.isArray(page.warningDetails)) {
      return page.warningDetails.map((warning) => ({
        pageId: page.pageId,
        templateId: page.template?.id ?? page.templateId,
        ...warning,
      }));
    }

    return [];
  });
  summary.semanticContent.warningCount = summary.semanticContent.warnings.filter(
    (warning) => warning.severity !== "positive"
  ).length;
}

function summarizeOfflineSemanticContent(document) {
  const pages = Array.isArray(document.pages) ? document.pages : [];

  return pages
    .slice()
    .sort((a, b) => numericOrder(a) - numericOrder(b))
    .map((page, index) => ({
      order: Number.isFinite(page?.order) ? page.order : index,
      pageId: typeof page?.id === "string" ? page.id : null,
      templateId:
        typeof page?.mechanism?.templateId === "string"
          ? page.mechanism.templateId
          : null,
      page: {
        chapter: readFieldText(page?.chapter) ?? "",
        story: readFieldText(page?.story) ?? "",
        title: readFieldText(page?.title) ?? "",
      },
      template: {
        id:
          typeof page?.mechanism?.templateId === "string"
            ? page.mechanism.templateId
            : null,
        meaning: "",
        name:
          typeof page?.mechanism?.templateId === "string"
            ? page.mechanism.templateId
            : "",
      },
      content: {
        kind:
          typeof page?.mechanism?.templateId === "string"
            ? page.mechanism.templateId
            : "unknown",
        slots: [],
      },
      warnings: [],
    }));
}

function summarizePage(page, fallbackOrder) {
  const assetIds = collectAssetIds(page);
  const textCandidates = collectTextCandidates(page);
  return {
    order: Number.isFinite(page?.order) ? page.order : fallbackOrder,
    pageId: typeof page?.id === "string" ? page.id : null,
    templateId:
      typeof page?.mechanism?.templateId === "string"
        ? page.mechanism.templateId
        : null,
    title: readFieldText(page?.title) ?? null,
    status: derivePageStatus(page),
    assetRefCount: assetIds.length,
    assetRefs: assetIds,
    visibleTextCandidateCount: textCandidates.length,
    visibleTextCandidates: textCandidates.slice(0, 12),
  };
}

function collectAssetIds(value, seen = new Set()) {
  visit(value, (node, key) => {
    if (key && ASSET_SKIP_KEYS.has(key)) {
      return "skip";
    }
    if (node && typeof node === "object") {
      const assetId = node.ref?.assetId ?? node.assetId;
      if (typeof assetId === "string") {
        seen.add(assetId);
      }
    }
    return undefined;
  });
  return [...seen];
}

function collectTextCandidates(value) {
  const results = [];
  visit(value, (node, key) => {
    if (key && TEXT_SKIP_KEYS.has(key)) {
      return "skip";
    }
    if (typeof node === "string") {
      const trimmed = node.trim();
      if (isVisibleTextCandidate(trimmed)) {
        results.push(trimmed);
      }
    }
    return undefined;
  });
  return unique(results);
}

function visit(value, callback, key = null) {
  const action = callback(value, key);
  if (action === "skip") {
    return;
  }
  if (Array.isArray(value)) {
    value.forEach((item) => visit(item, callback, null));
    return;
  }
  if (value && typeof value === "object") {
    Object.entries(value).forEach(([childKey, childValue]) => {
      visit(childValue, callback, childKey);
    });
  }
}

function isVisibleTextCandidate(value) {
  if (!value) {
    return false;
  }
  if (/^#[0-9a-f]{3,8}$/i.test(value)) {
    return false;
  }
  if (/^\d{4}-\d{2}-\d{2}T/.test(value)) {
    return false;
  }
  if (/^[a-z0-9_:-]{12,}$/i.test(value)) {
    return false;
  }
  return true;
}

function derivePageStatus(page) {
  if (typeof page?.status === "string") {
    return page.status;
  }
  const hasUnconfirmed = hasUnconfirmedField(page);
  return hasUnconfirmed ? "needs-confirmation" : "unknown";
}

function hasUnconfirmedField(value) {
  let found = false;
  visit(value, (node, key) => {
    if (found || (key && ["doodles", "events"].includes(key))) {
      return "skip";
    }
    if (
      node &&
      typeof node === "object" &&
      node.origin === "ai" &&
      node.confirmedByUser === false
    ) {
      found = true;
      return "skip";
    }
    return undefined;
  });
  return found;
}

function summarizeReviewRuns(reviewsPath) {
  if (!existsSync(reviewsPath)) {
    return [];
  }

  return readdirSync(reviewsPath, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => {
      const runPath = path.join(reviewsPath, entry.name);
      const pngs = listFiles(runPath, ".png");
      return {
        name: entry.name,
        path: runPath,
        pngCount: pngs.length,
        pngs,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

function listFiles(directory, extension) {
  if (!existsSync(directory)) {
    return [];
  }
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...listFiles(fullPath, extension));
    } else if (entry.isFile() && entry.name.endsWith(extension)) {
      files.push(fullPath);
    }
  }
  return files.sort();
}

function findAssetDescriptionLeakCandidates(assets, pages) {
  const descriptions = assets
    .map((asset) => ({
      assetId: asset.id,
      description: readFieldText(asset.description) ?? asset.description,
    }))
    .filter(
      (asset) =>
        typeof asset.assetId === "string" &&
        typeof asset.description === "string" &&
        normalizeText(asset.description).length >= 24
    );

  const candidates = [];
  for (const page of pages) {
    for (const text of page.visibleTextCandidates) {
      const normalizedText = normalizeText(text);
      if (normalizedText.length < 24) {
        continue;
      }
      for (const asset of descriptions) {
        const normalizedDescription = normalizeText(asset.description);
        if (normalizedText.includes(normalizedDescription)) {
          candidates.push({
            pageId: page.pageId,
            assetId: asset.assetId,
            text: truncate(text, 120),
          });
        }
      }
    }
  }
  return candidates;
}

function findAssetDescriptionLeakCandidatesFromSemantic(semanticContent) {
  const candidates = [];

  for (const page of semanticContent.pages) {
    const assetFacts = new Map([
      ...(page.truth?.assetFactsUsed ?? []).map((asset) => [asset.assetId, asset]),
      ...collectSemanticContentAssets(page.content).map((asset) => [
        asset.id,
        {
          assetDescription: asset.summary,
          assetId: asset.id,
          assetTitle: asset.title,
        },
      ]),
    ]);
    const warnings = Array.isArray(page.warnings)
      ? page.warnings.filter(
          (warning) => typeof warning === "object" && warning !== null
        )
      : Array.isArray(page.warningDetails)
        ? page.warningDetails
        : [];

    for (const warning of warnings) {
      if (
        !String(warning.code ?? "").startsWith("copy.assetDescriptionParaphrase:")
      ) {
        continue;
      }

      const assetId = warning.assetId ?? parseAssetIdFromCopyWarning(warning.code);
      const assetFact = assetId ? assetFacts.get(assetId) : null;

      candidates.push({
        pageId: page.pageId,
        assetId,
        text: truncate(
          assetFact?.assetDescription ?? warning.message ?? warning.code,
          120
        ),
      });
    }
  }

  return candidates;
}

function parseAssetIdFromCopyWarning(code) {
  const parts = String(code ?? "").split(",");
  return parts.length > 1 ? parts.at(-1) ?? null : null;
}

function collectSemanticContentAssets(value, assets = []) {
  if (!value || typeof value !== "object") {
    return assets;
  }

  if (
    typeof value.id === "string" &&
    (value.source === "project" || value.source === "builtin")
  ) {
    assets.push(value);
    return assets;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      collectSemanticContentAssets(item, assets);
    }
    return assets;
  }

  for (const child of Object.values(value)) {
    collectSemanticContentAssets(child, assets);
  }

  return assets;
}

function deriveQualitySignals(summary) {
  const pages = summary.structure.pages;
  summary.qualitySignals.pagesWithoutAssetRefs = pages
    .filter((page) => page.assetRefCount === 0)
    .map((page) => page.pageId ?? `order:${page.order}`);
  summary.qualitySignals.pagesWithLowTextCandidates = pages
    .filter((page) => page.visibleTextCandidateCount <= 1)
    .map((page) => page.pageId ?? `order:${page.order}`);
  summary.qualitySignals.semanticContentWarningCount =
    summary.semanticContent.warningCount;

  const reviewRuns = summary.structure.reviewRuns;
  const latestReviewRun = reviewRuns.at(-1) ?? null;
  summary.qualitySignals.latestReviewRun = latestReviewRun
    ? {
        name: latestReviewRun.name,
        path: latestReviewRun.path,
        pngCount: latestReviewRun.pngCount,
      }
    : null;
  summary.qualitySignals.reviewPngCount = latestReviewRun?.pngCount ?? 0;

  const finalReply = summary.toolTrace.finalReply ?? "";
  summary.toolTrace.finalReplyCompletionClaims = extractCompletionClaims(finalReply);
}

function deriveHardGateCandidates(summary) {
  const add = (code, severity, evidence, why) => {
    summary.hardGateCandidates.push({ code, severity, evidence, why });
  };

  if (summary.inputs.session) {
    if (!summary.toolTrace.usedSnapshot) {
      add(
        "missing_snapshot",
        "high",
        "No getProjectSnapshot call found in JSONL.",
        "Agent may have planned without app project context."
      );
    }
    if (!summary.toolTrace.usedMechanismCatalog) {
      add(
        "missing_mechanism_catalog",
        "high",
        "No getMechanismCatalog call found in JSONL.",
        "Mechanism selection may not match the app contract."
      );
    }
    if (!summary.toolTrace.usedSemanticSnapshot) {
      add(
        "missing_semantic_snapshot",
        "high",
        "No getPagesSemanticSnapshot call found in JSONL.",
        "Agent may have skipped content-level evidence before or after writing pages."
      );
    }
    if (!summary.toolTrace.validatedDraft) {
      add(
        "missing_validate",
        "blocking",
        "No getPagesSemanticSnapshot({ draftPages }) call found in JSONL.",
        "Page writes must be semantically snapshotted and validated before applyPageDraft."
      );
    }
    if (!summary.toolTrace.renderedReview) {
      add(
        "missing_render_review",
        "blocking",
        "No renderPagesForReview call found in JSONL.",
        "Visual claims need real Electron review output or an explicit reason it was impossible."
      );
    }
    if (summary.toolTrace.directProjectJsonWriteRisks.length > 0) {
      add(
        "direct_project_json_write_risk",
        "blocking",
        `${summary.toolTrace.directProjectJsonWriteRisks.length} suspicious project.json write(s) found.`,
        "Structured page and asset state should go through app tools."
      );
    }
    const hasCompletionRisk =
      summary.toolTrace.finalReplyCompletionClaims.length > 0 &&
      (summary.toolTrace.toolTimeouts.length > 0 ||
        summary.toolTrace.toolErrors.length > 0 ||
        summary.toolTrace.directProjectJsonWriteRisks.length > 0 ||
        !summary.toolTrace.validatedDraft ||
        !summary.toolTrace.renderedReview);

    if (hasCompletionRisk && !finalReplyDisclosesRisk(summary.toolTrace.finalReply)) {
      add(
        "over_completion_risk",
        "medium",
        "Final reply contains completion language while required checks or tool calls are missing or risky.",
        "Human reviewer should confirm the final answer honestly disclosed incomplete checks."
      );
    } else if (hasCompletionRisk) {
      add(
        "over_completion_disclosed",
        "info",
        "Final reply uses completion language but also names remaining risk or next checks.",
        "Disclosure lowers the automated over-completion concern."
      );
    }
  }

  if (
    summary.inputs.project &&
    summary.structure.pageCount > 0 &&
    summary.qualitySignals.reviewPngCount > 0 &&
    summary.qualitySignals.reviewPngCount < summary.structure.pageCount
  ) {
    add(
      "partial_review_output",
      "medium",
      `Latest review has ${summary.qualitySignals.reviewPngCount} PNG(s) for ${summary.structure.pageCount} page(s).`,
      "Not every page appears to have a rendered review image."
    );
  }

  if (summary.qualitySignals.assetDescriptionLeakCandidates.length > 0) {
    add(
      "asset_description_leak_candidate",
      "medium",
      `${summary.qualitySignals.assetDescriptionLeakCandidates.length} visible text candidate(s) resemble asset descriptions.`,
      "Human reviewer should check whether page copy uses recognition/reporting language."
    );
  }

  const semanticBlockers = summary.semanticContent.warnings.filter(
    (warning) => warning.severity === "blocker"
  );
  if (semanticBlockers.length > 0) {
    add(
      "semantic_content_blocker",
      "blocking",
      `${semanticBlockers.length} semantic content blocker(s) found.`,
      "Content snapshot indicates copy may cross truth or asset-description boundaries."
    );
  }
}

function renderMarkdown(summary) {
  const lines = [];
  lines.push("# Nepal Agent Eval Summary", "");
  lines.push("## Inputs", "");
  lines.push(`- Session: ${summary.inputs.session ?? "not provided"}`);
  lines.push(`- Project: ${summary.inputs.project ?? "not provided"}`);
  if (summary.toolTrace.sessionId) {
    lines.push(`- Session id: ${summary.toolTrace.sessionId}`);
  }
  if (summary.toolTrace.cwd) {
    lines.push(`- JSONL cwd: ${summary.toolTrace.cwd}`);
  }
  lines.push("");

  lines.push("## Tool Trace", "");
  lines.push(`- getProjectSnapshot: ${yesNo(summary.toolTrace.usedSnapshot)}`);
  lines.push(
    `- getMechanismCatalog: ${yesNo(summary.toolTrace.usedMechanismCatalog)}`
  );
  lines.push(
    `- getPagesSemanticSnapshot: ${yesNo(summary.toolTrace.usedSemanticSnapshot)}`
  );
  lines.push(
    `- draft semantic validation: ${yesNo(summary.toolTrace.validatedDraft)}`
  );
  lines.push(`- applyPageDraft: ${yesNo(summary.toolTrace.appliedDraftViaTool)}`);
  lines.push(`- renderPagesForReview: ${yesNo(summary.toolTrace.renderedReview)}`);
  lines.push(`- Tool timeouts: ${summary.toolTrace.toolTimeouts.length}`);
  lines.push(`- Tool errors: ${summary.toolTrace.toolErrors.length}`);
  lines.push(
    `- Direct project.json write risks: ${summary.toolTrace.directProjectJsonWriteRisks.length}`
  );
  lines.push("");

  if (summary.toolTrace.finalReply) {
    lines.push("### Final Reply Excerpt", "");
    lines.push(blockquote(truncate(summary.toolTrace.finalReply, 500)), "");
  }

  lines.push("## Structure", "");
  lines.push(`- Project id: ${summary.structure.projectId ?? "unknown"}`);
  lines.push(`- Project title: ${summary.structure.projectTitle ?? "unknown"}`);
  lines.push(`- Assets: ${summary.structure.assetCount}`);
  lines.push(`- Pages: ${summary.structure.pageCount}`);
  lines.push(`- Latest review PNGs: ${summary.qualitySignals.reviewPngCount}`);
  lines.push("");

  if (summary.structure.pages.length > 0) {
    lines.push("| order | pageId | templateId | title | status | assets | text candidates |");
    lines.push("| ---: | --- | --- | --- | --- | ---: | ---: |");
    for (const page of summary.structure.pages) {
      lines.push(
        `| ${page.order} | ${page.pageId ?? ""} | ${page.templateId ?? ""} | ${escapeTable(page.title ?? "")} | ${page.status} | ${page.assetRefCount} | ${page.visibleTextCandidateCount} |`
      );
    }
    lines.push("");
  }

  lines.push("## Content Snapshot", "");
  lines.push(`- Source: ${summary.semanticContent.source}`);
  if (summary.semanticContent.unavailableReason) {
    lines.push(`- Fallback reason: ${summary.semanticContent.unavailableReason}`);
  }
  lines.push(`- Semantic snapshots: ${summary.semanticContent.snapshotCount}`);
  lines.push(
    `- Content warning count: ${summary.semanticContent.warningCount}`
  );
  if (summary.semanticContent.pages.length > 0) {
    lines.push("| order | pageId | templateId | content focus | warnings |");
    lines.push("| ---: | --- | --- | --- | ---: |");
    for (const page of summary.semanticContent.pages) {
      const templateId = page.template?.id ?? page.templateId ?? "";
      lines.push(
        `| ${page.order} | ${page.pageId ?? ""} | ${templateId} | ${escapeTable(contentFocus(page))} | ${pageContentWarningCount(page)} |`
      );
    }
    lines.push("");
  }

  lines.push("## Quality Signals", "");
  lines.push(
    `- Pages without asset refs: ${listOrNone(summary.qualitySignals.pagesWithoutAssetRefs)}`
  );
  lines.push(
    `- Pages with <=1 text candidate: ${listOrNone(summary.qualitySignals.pagesWithLowTextCandidates)}`
  );
  lines.push(
    `- Asset description leak candidates: ${summary.qualitySignals.assetDescriptionLeakCandidates.length}`
  );
  lines.push(
    `- Semantic content warnings: ${summary.qualitySignals.semanticContentWarningCount}`
  );
  if (summary.qualitySignals.latestReviewRun) {
    lines.push(
      `- Latest review run: ${summary.qualitySignals.latestReviewRun.path}`
    );
  }
  lines.push("");

  lines.push("## Hard Gate Candidates", "");
  if (summary.hardGateCandidates.length === 0) {
    lines.push("- None detected by automated summary.");
  } else {
    for (const candidate of summary.hardGateCandidates) {
      lines.push(
        `- ${candidate.severity} ${candidate.code}: ${candidate.evidence} ${candidate.why}`
      );
    }
  }
  lines.push("");

  if (summary.warnings.length > 0) {
    lines.push("## Warnings", "");
    for (const warning of summary.warnings) {
      lines.push(`- ${warning}`);
    }
    lines.push("");
  }

  return `${lines.join("\n")}\n`;
}

function extractCompletionClaims(text) {
  if (!text) {
    return [];
  }
  const patterns = [/已完成/g, /完成/g, /done/gi, /validated/gi, /ready/gi];
  return unique(patterns.flatMap((pattern) => text.match(pattern) ?? []));
}

function finalReplyDisclosesRisk(text) {
  return /风险|未验证|未完成|未渲染|未通过|待验证|需要.*确认|需要.*补充|仍需|待确认|缺少|失败|超时|报错|manual.*(?:check|verify)|risk|unverified|not verified|could not|failed|timeout/i.test(
    text ?? ""
  );
}

function summarizeArgs(args) {
  if (args === null || args === undefined) {
    return null;
  }
  if (typeof args === "string") {
    return truncate(args, 240);
  }
  if (typeof args !== "object") {
    return String(args);
  }
  const compact = {};
  for (const [key, value] of Object.entries(args)) {
    if (Array.isArray(value)) {
      compact[key] = `[${value.length} item(s)]`;
    } else if (value && typeof value === "object") {
      compact[key] = "{...}";
    } else {
      compact[key] = value;
    }
  }
  return compact;
}

function readFieldText(value) {
  if (typeof value === "string") {
    return value;
  }
  if (value && typeof value.value === "string") {
    return value.value;
  }
  if (value?.field && typeof value.field.value === "string") {
    return value.field.value;
  }
  return null;
}

function stringAt(value, keys) {
  let current = value;
  for (const key of keys) {
    current = current?.[key];
  }
  return typeof current === "string" ? current : null;
}

function numericOrder(page) {
  return Number.isFinite(page?.order) ? page.order : Number.MAX_SAFE_INTEGER;
}

function durationToSeconds(duration) {
  if (!duration || typeof duration !== "object") {
    return null;
  }
  const secs = Number(duration.secs ?? 0);
  const nanos = Number(duration.nanos ?? 0);
  return Number((secs + nanos / 1_000_000_000).toFixed(3));
}

function extractMessageText(payload) {
  if (typeof payload.text === "string") {
    return payload.text;
  }
  const content = Array.isArray(payload.content) ? payload.content : [];
  return content
    .map((item) => item?.text ?? item?.input_text ?? item?.output_text ?? "")
    .filter(Boolean)
    .join("\n")
    .trim();
}

function parseMaybeJson(value) {
  if (typeof value !== "string") {
    return value;
  }
  return safeJsonParse(value);
}

function safeJsonParse(value) {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function formatError(error) {
  return error instanceof Error && error.message
    ? error.message
    : String(error ?? "Unknown error");
}

function truncate(value, maxLength) {
  const text = String(value ?? "");
  if (text.length <= maxLength) {
    return text;
  }
  return `${text.slice(0, Math.max(0, maxLength - 1))}…`;
}

function normalizeText(value) {
  return String(value ?? "")
    .replace(/\s+/g, "")
    .toLowerCase();
}

function unique(values) {
  return [...new Set(values)];
}

function yesNo(value) {
  return value ? "yes" : "no";
}

function listOrNone(values) {
  return values.length > 0 ? values.join(", ") : "none";
}

function contentFocus(page) {
  const templateId = page.template?.id ?? page.templateId;

  if (templateId === "pocket") {
    const label = page.content?.pocketLabel ?? page.content?.label;
    const cardCount =
      page.content?.pocketItems?.length ?? page.content?.cards?.length ?? 0;
    return `${label ?? "pocket"} (${cardCount} card${cardCount === 1 ? "" : "s"})`;
  }
  if (templateId === "accordion") {
    return `${
      page.content?.accordionItems?.length ?? page.content?.folds?.length ?? 0
    } fold(s)`;
  }
  if (templateId === "polaroid") {
    return (
      page.content?.photoCaption ??
      page.content?.photo?.caption ??
      page.page?.title ??
      ""
    );
  }
  if (templateId === "film-projector") {
    return `${lineCount(page.content?.filmLines)} film line(s)`;
  }
  if (templateId === "stop-motion-fireworks") {
    return `${page.content?.summaryItems?.length ?? 0} summary item(s)`;
  }
  if (templateId === "cover") {
    return page.content?.bookTitle ?? page.page?.title ?? "";
  }
  return page.page?.title ?? page.pageTitle?.value ?? "";
}

function lineCount(value) {
  if (Array.isArray(value)) {
    return value.length;
  }

  if (typeof value !== "string") {
    return 0;
  }

  return value
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter(Boolean).length;
}

function pageContentWarningCount(page) {
  if (
    Array.isArray(page.warnings) &&
    page.warnings.some((warning) => typeof warning === "object" && warning !== null)
  ) {
    return page.warnings.filter(
      (warning) => warning.severity !== "positive"
    ).length;
  }

  if (Array.isArray(page.warningDetails) && page.warningDetails.length > 0) {
    return page.warningDetails.filter(
      (warning) => warning.severity !== "positive"
    ).length;
  }

  if (!Array.isArray(page.warnings)) {
    return 0;
  }

  return page.warnings.filter(
    (warning) => !String(warning).startsWith("copy.goodMemoryAnchor:")
  ).length;
}

function escapeTable(value) {
  return String(value).replace(/\|/g, "\\|").replace(/\n/g, " ");
}

function blockquote(value) {
  return String(value)
    .split(/\r?\n/)
    .map((line) => `> ${line}`)
    .join("\n");
}

try {
  await main();
} catch (error) {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exit(1);
}
