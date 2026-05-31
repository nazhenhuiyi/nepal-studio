import { readdir } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type {
  CodexOptions,
  Input,
  ThreadEvent,
  ThreadOptions,
  Usage,
} from "@openai/codex-sdk";
import type { ChatImageAttachment, RunProgressEvent } from "@shared/types";

export const CODEX_RUN_TIMEOUT_MS = 30 * 60_000;

export type CodexJsonTurnResult<TValue> = {
  value: TValue;
  threadId: string;
  sessionPath: string;
  usage: Usage | null;
  changedFiles: string[];
};

type CodexJsonTurnCollectedResult<TValue> = Omit<
  CodexJsonTurnResult<TValue>,
  "threadId" | "sessionPath"
>;

export type RunCodexJsonTurnInput<TValue> = {
  collectChangedFiles?: boolean;
  codexOptions?: CodexOptions;
  input: Input;
  mapProgressEvent: (event: ThreadEvent) => RunProgressEvent | null;
  onProgress?: (event: RunProgressEvent) => void;
  outputSchema: unknown;
  parseResponse: (response: string) => TValue;
  resumeThreadId?: string;
  threadOptions: Omit<ThreadOptions, "workingDirectory">;
  timeoutMs?: number;
  timeoutMessage: string;
  workingDirectory: string;
};

export async function runCodexJsonTurn<TValue>({
  collectChangedFiles = false,
  codexOptions,
  input,
  mapProgressEvent,
  onProgress,
  outputSchema,
  parseResponse,
  resumeThreadId,
  threadOptions,
  timeoutMs = CODEX_RUN_TIMEOUT_MS,
  timeoutMessage,
  workingDirectory,
}: RunCodexJsonTurnInput<TValue>): Promise<CodexJsonTurnResult<TValue>> {
  const { Codex } = await import("@openai/codex-sdk");
  const abortController = new AbortController();
  const timeout = setTimeout(
    () => abortController.abort(),
    timeoutMs
  );

  try {
    const codex = new Codex(mergeCodexOptions(getCodexOptions(), codexOptions));
    const thread = resumeThreadId
      ? codex.resumeThread(resumeThreadId, {
          ...threadOptions,
          workingDirectory,
        })
      : codex.startThread({
          ...threadOptions,
          workingDirectory,
        });
    const streamedTurn = await thread.runStreamed(input, {
      outputSchema,
      signal: abortController.signal,
    });
    const collected = await collectCodexJsonFromStream(
      streamedTurn.events,
      {
        collectChangedFiles,
        mapProgressEvent,
        onProgress,
        parseResponse,
      }
    );
    const threadId = requireCodexThreadId(thread.id);
    const sessionPath = await findCodexSessionJsonlPath(threadId);

    if (!sessionPath) {
      throw new Error("找不到本轮 Codex JSONL 会话文件。");
    }

    return {
      ...collected,
      threadId,
      sessionPath,
    };
  } catch (error) {
    if (abortController.signal.aborted) {
      throw new Error(timeoutMessage);
    }

    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

export function buildCodexInputWithImages(
  instruction: string,
  attachments: ChatImageAttachment[],
  resolveAttachmentPath: (attachment: ChatImageAttachment) => string
): Input {
  if (attachments.length === 0) {
    return instruction;
  }

  return [
    { type: "text", text: instruction },
    ...attachments.map((attachment) => ({
      type: "local_image" as const,
      path: resolveAttachmentPath(attachment),
    })),
  ];
}

export function createDefaultCodexThreadOptions(
  options: Pick<ThreadOptions, "sandboxMode">
): Omit<ThreadOptions, "workingDirectory"> {
  return {
    approvalPolicy: "never",
    modelReasoningEffort: "medium",
    networkAccessEnabled: false,
    sandboxMode: options.sandboxMode,
    skipGitRepoCheck: true,
    webSearchMode: "disabled",
  };
}

export function formatDuration(milliseconds: number) {
  const minutes = Math.round(milliseconds / 60_000);
  return `${minutes} 分钟`;
}

export async function collectCodexJsonFromStream<TValue>(
  events: AsyncIterable<ThreadEvent>,
  {
    collectChangedFiles,
    mapProgressEvent,
    onProgress,
    parseResponse,
  }: {
    collectChangedFiles: boolean;
    mapProgressEvent: (event: ThreadEvent) => RunProgressEvent | null;
    onProgress?: (event: RunProgressEvent) => void;
    parseResponse: (response: string) => TValue;
  }
): Promise<CodexJsonTurnCollectedResult<TValue>> {
  let finalResponse = "";
  let usage: Usage | null = null;
  let turnFailure: { message: string } | null = null;
  let streamError: { message: string } | null = null;
  let turnCompleted = false;
  let lastFailedNepalAppTool: { tool: string; message: string } | null = null;
  const changedFiles = new Set<string>();

  for await (const event of events) {
    const progressEvent = mapProgressEvent(event);

    if (progressEvent) {
      onProgress?.(progressEvent);
    }

    if (event.type === "item.completed") {
      if (event.item.type === "agent_message") {
        finalResponse = event.item.text;
      } else if (
        event.item.type === "mcp_tool_call" &&
        event.item.server === "nepal_app_tools" &&
        event.item.status === "failed"
      ) {
        lastFailedNepalAppTool = {
          tool: event.item.tool,
          message: event.item.error?.message ?? "unknown error",
        };
      } else if (
        collectChangedFiles &&
        event.item.type === "file_change" &&
        event.item.status === "completed"
      ) {
        for (const change of event.item.changes) {
          changedFiles.add(change.path);
        }
      }
    } else if (event.type === "turn.completed") {
      usage = event.usage;
      turnCompleted = true;
      break;
    } else if (event.type === "turn.failed") {
      turnFailure = event.error;
      break;
    } else if (event.type === "error") {
      streamError = { message: event.message };
    }
  }

  if (turnFailure) {
    throw new Error(turnFailure.message);
  }

  if (!finalResponse.trim()) {
    throw new Error(
      appendLastFailedNepalAppToolDiagnostic(
        streamError?.message ??
          (turnCompleted
            ? "Codex turn 已结束但没有返回最终回复。"
            : "Codex 没有返回最终回复。"),
        lastFailedNepalAppTool
      )
    );
  }

  return {
    value: parseResponse(finalResponse),
    usage,
    changedFiles: [...changedFiles],
  };
}

function appendLastFailedNepalAppToolDiagnostic(
  message: string,
  failedTool: { tool: string; message: string } | null
) {
  if (!failedTool) {
    return message;
  }

  return `${message} 最后失败的 app tool: ${failedTool.tool}: ${failedTool.message}`;
}

function requireCodexThreadId(threadId: string | null): string {
  if (!threadId?.trim()) {
    throw new Error("Codex 没有返回会话线程 ID。");
  }

  return threadId;
}

function getCodexOptions(): CodexOptions {
  const apiKey = process.env.CODEX_API_KEY || process.env.OPENAI_API_KEY;

  return apiKey ? { apiKey } : {};
}

function mergeCodexOptions(
  baseOptions: CodexOptions,
  overrideOptions?: CodexOptions
): CodexOptions {
  if (!overrideOptions) {
    return baseOptions;
  }

  return {
    ...baseOptions,
    ...overrideOptions,
    config: mergeCodexConfig(baseOptions.config, overrideOptions.config),
    env: mergeCodexEnv(baseOptions.env, overrideOptions.env),
  };
}

function mergeCodexConfig(
  baseConfig: CodexOptions["config"],
  overrideConfig: CodexOptions["config"]
): CodexOptions["config"] {
  if (!baseConfig && !overrideConfig) {
    return undefined;
  }

  return {
    ...(baseConfig ?? {}),
    ...(overrideConfig ?? {}),
    mcp_servers: {
      ...readRecordProperty(baseConfig, "mcp_servers"),
      ...readRecordProperty(overrideConfig, "mcp_servers"),
    },
  };
}

function mergeCodexEnv(
  baseEnv: CodexOptions["env"],
  overrideEnv: CodexOptions["env"]
) {
  if (!baseEnv && !overrideEnv) {
    return undefined;
  }

  return {
    ...(baseEnv ?? {}),
    ...(overrideEnv ?? {}),
  };
}

function readRecordProperty(
  value: CodexOptions["config"],
  key: string
): Record<string, NonNullable<CodexOptions["config"]>[string]> {
  const candidate = value?.[key];

  return isRecord(candidate)
    ? (candidate as Record<string, NonNullable<CodexOptions["config"]>[string]>)
    : {};
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export async function findCodexSessionJsonlPath(threadId: string | null) {
  if (!threadId?.trim()) {
    return undefined;
  }

  return findFileBySuffix(
    getCodexSessionsDirectory(),
    `${threadId.trim()}.jsonl`
  );
}

async function findFileBySuffix(
  directory: string,
  suffix: string
): Promise<string | undefined> {
  const entries = await readDirectoryEntries(directory);

  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);

    if (entry.isFile() && entry.name.endsWith(suffix)) {
      return entryPath;
    }

    if (entry.isDirectory()) {
      const found = await findFileBySuffix(entryPath, suffix);

      if (found) {
        return found;
      }
    }
  }

  return undefined;
}

async function readDirectoryEntries(directory: string) {
  try {
    return await readdir(directory, { withFileTypes: true });
  } catch (error) {
    if (isNodeError(error) && error.code === "ENOENT") {
      return [];
    }

    throw error;
  }
}

export function getCodexSessionsDirectory() {
  return path.join(
    process.env.CODEX_HOME || path.join(os.homedir(), ".codex"),
    "sessions"
  );
}

function isNodeError(error: unknown): error is NodeJS.ErrnoException {
  return error instanceof Error && "code" in error;
}
