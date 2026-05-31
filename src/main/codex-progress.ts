import type { ThreadEvent, ThreadItem } from "@openai/codex-sdk";
import type { RunProgressEvent } from "@shared/types";

type CommandExecutionItem = Extract<ThreadItem, { type: "command_execution" }>;
type McpToolCallItem = Extract<ThreadItem, { type: "mcp_tool_call" }>;
type ProgressStatus = RunProgressEvent["status"];

type CodexProgressCopy = {
  idPrefix: string;
  turnFailedTitle: string;
  reasoningTitle: (status: ProgressStatus) => string;
  commandProgress: (
    item: CommandExecutionItem,
    status: ProgressStatus
  ) => { title: string; detail?: string };
  agentMessageTitle: (item: ThreadItem, status: ProgressStatus) => string;
  agentMessageDetail: (item: ThreadItem) => string | undefined;
  todoFallbackTitle: (status: ProgressStatus) => string;
  includeFileChanges: boolean;
  includeWebSearch: boolean;
};

const CHAT_CODEX_PROGRESS_COPY: CodexProgressCopy = {
  idPrefix: "progress",
  turnFailedTitle: "Codex 处理失败",
  reasoningTitle: (status) =>
    status === "completed" ? "已梳理创作思路" : "正在梳理创作思路",
  commandProgress: (item, status) => ({
    title: describeChatCommandAction(item.command, status),
    detail:
      item.status === "failed" ? item.aggregated_output || item.command : item.command,
  }),
  agentMessageTitle: (item, status) =>
    describeAgentMessage(item, status) ??
    (status === "completed" ? "已生成回复" : "正在整理回复"),
  agentMessageDetail: (item) => extractAgentMessageText(item),
  todoFallbackTitle: (status) =>
    status === "completed" ? "已完成创作步骤" : "正在收尾创作步骤",
  includeFileChanges: true,
  includeWebSearch: true,
};

const LIBRARY_CODEX_PROGRESS_COPY: CodexProgressCopy = {
  idPrefix: "library_progress",
  turnFailedTitle: "Codex 素材规划失败",
  reasoningTitle: (status) =>
    status === "completed" ? "已规划素材方向" : "正在规划素材方向",
  commandProgress: (item, status) => ({
    title: status === "completed" ? "素材规划检查完成" : "正在检查素材上下文",
    detail: item.command,
  }),
  agentMessageTitle: (_item, status) =>
    status === "completed" ? "已生成素材说明" : "正在整理素材说明",
  agentMessageDetail: () => undefined,
  todoFallbackTitle: () => "正在收尾素材规划",
  includeFileChanges: false,
  includeWebSearch: false,
};

export function mapChatCodexThreadEventToProgress(
  event: ThreadEvent,
  now = new Date()
): RunProgressEvent | null {
  return mapCodexThreadEventToProgress(event, CHAT_CODEX_PROGRESS_COPY, now);
}

export function mapLibraryCodexThreadEventToProgress(
  event: ThreadEvent,
  now = new Date()
): RunProgressEvent | null {
  return mapCodexThreadEventToProgress(event, LIBRARY_CODEX_PROGRESS_COPY, now);
}

function mapCodexThreadEventToProgress(
  event: ThreadEvent,
  copy: CodexProgressCopy,
  now: Date
): RunProgressEvent | null {
  const createdAt = now.toISOString();

  switch (event.type) {
    case "thread.started":
    case "turn.started":
    case "turn.completed":
      return null;
    case "turn.failed":
      return createProgressEvent(
        copy,
        "error",
        "failed",
        copy.turnFailedTitle,
        event.error.message,
        createdAt,
        "turn"
      );
    case "error":
      return createProgressEvent(
        copy,
        "error",
        "in_progress",
        "Codex 正在恢复连接",
        event.message,
        createdAt,
        "stream"
      );
    case "item.started":
    case "item.updated":
    case "item.completed":
      return mapCodexItemToProgress(event.item, event.type, copy, createdAt);
    default:
      return null;
  }
}

function mapCodexItemToProgress(
  item: ThreadItem,
  eventType: "item.started" | "item.updated" | "item.completed",
  copy: CodexProgressCopy,
  createdAt: string
): RunProgressEvent | null {
  const status = itemProgressStatus(item, eventType);

  switch (item.type) {
    case "reasoning":
      return createProgressEvent(
        copy,
        "reasoning",
        status,
        copy.reasoningTitle(status),
        item.text,
        createdAt,
        item.id
      );
    case "command_execution": {
      const progress = copy.commandProgress(item, status);

      return createProgressEvent(
        copy,
        "command",
        status,
        progress.title,
        progress.detail,
        createdAt,
        item.id
      );
    }
    case "mcp_tool_call": {
      const progress = describeMcpToolCall(item, status);

      return createProgressEvent(
        copy,
        "tool",
        status,
        progress.title,
        item.error?.message ?? progress.detail,
        createdAt,
        item.id,
        {
          projectDataChanged:
            status === "completed" && progress.projectDataChanged,
        }
      );
    }
    case "file_change":
      return copy.includeFileChanges
        ? createProgressEvent(
            copy,
            "file",
            status,
            item.status === "failed"
              ? "文件更新失败"
              : status === "completed"
                ? describeCompletedFileChanges(item.changes)
                : "正在更新项目文件",
            item.changes
              .map((change) => `${formatPatchChangeKind(change.kind)} ${change.path}`)
              .join("\n"),
            createdAt,
            item.id,
            { projectDataChanged: status === "completed" }
          )
        : null;
    case "agent_message":
      return createProgressEvent(
        copy,
        "message",
        status,
        copy.agentMessageTitle(item, status),
        copy.agentMessageDetail(item),
        createdAt,
        item.id
      );
    case "todo_list": {
      const nextTodo = item.items.find((todo) => !todo.completed);
      return createProgressEvent(
        copy,
        "reasoning",
        status,
        nextTodo
          ? `正在处理：${truncateProgressTitle(nextTodo.text)}`
          : copy.todoFallbackTitle(status),
        item.items
          .slice(0, 4)
          .map((todo) => `${todo.completed ? "已完成" : "待处理"}：${todo.text}`)
          .join("\n"),
        createdAt,
        item.id
      );
    }
    case "web_search":
      return copy.includeWebSearch
        ? createProgressEvent(
            copy,
            "tool",
            status,
            status === "completed" ? "已检索资料" : "正在检索资料",
            item.query,
            createdAt,
            item.id
          )
        : null;
    case "error":
      return createProgressEvent(
        copy,
        "error",
        "failed",
        "Codex 返回错误",
        item.message,
        createdAt,
        item.id
      );
    default:
      return null;
  }
}

function itemProgressStatus(
  item: ThreadItem,
  eventType: "item.started" | "item.updated" | "item.completed"
): ProgressStatus {
  if ("status" in item && item.status === "failed") {
    return "failed";
  }

  return eventType === "item.completed" ? "completed" : "in_progress";
}

function describeMcpToolCall(
  item: McpToolCallItem,
  status: ProgressStatus
): { title: string; detail?: string; projectDataChanged?: boolean } {
  const nepalAppTool = describeNepalAppTool(item.tool, status);

  if (item.server === "nepal_app_tools" && nepalAppTool) {
    return nepalAppTool;
  }

  return {
    title:
      status === "failed"
        ? `${item.server}/${item.tool} 调用失败`
        : status === "completed"
          ? `已使用 ${item.server}/${item.tool}`
          : `正在使用 ${item.server}/${item.tool}`,
  };
}

function describeNepalAppTool(tool: string, status: ProgressStatus) {
  const toolCopy: Record<
    string,
    {
      completed: string;
      failed: string;
      inProgress: string;
      projectDataChanged?: boolean;
    }
  > = {
    applyAssetMetadata: {
      completed: "已更新素材信息",
      failed: "素材信息更新失败",
      inProgress: "正在更新素材信息",
      projectDataChanged: true,
    },
    applyPageDraft: {
      completed: "已应用页面草稿",
      failed: "页面草稿应用失败",
      inProgress: "正在应用页面草稿",
      projectDataChanged: true,
    },
    applyPageLayoutPatch: {
      completed: "已调整页面布局",
      failed: "页面布局调整失败",
      inProgress: "正在调整页面布局",
      projectDataChanged: true,
    },
    applyProjectNotes: {
      completed: "已更新项目笔记",
      failed: "项目笔记更新失败",
      inProgress: "正在更新项目笔记",
      projectDataChanged: true,
    },
    prepareAssetVariantRecipe: {
      completed: "已准备素材变体方案",
      failed: "素材变体方案准备失败",
      inProgress: "正在准备素材变体方案",
    },
    prepareProjectAssetGeneration: {
      completed: "已准备生成素材方案",
      failed: "生成素材方案准备失败",
      inProgress: "正在准备生成素材方案",
    },
    getMechanismCatalog: {
      completed: "已读取机关目录",
      failed: "机关目录读取失败",
      inProgress: "正在读取机关目录",
    },
    getProjectSnapshot: {
      completed: "已读取项目快照",
      failed: "项目快照读取失败",
      inProgress: "正在读取项目快照",
    },
    getPagesSemanticSnapshot: {
      completed: "已读取内容语义快照",
      failed: "内容语义快照读取失败",
      inProgress: "正在读取内容语义快照",
    },
    getPageLayoutSnapshot: {
      completed: "已读取页面布局快照",
      failed: "页面布局快照读取失败",
      inProgress: "正在读取页面布局快照",
    },
    renderPagesForReview: {
      completed: "已渲染页面预览",
      failed: "页面预览渲染失败",
      inProgress: "正在渲染页面预览",
    },
    registerGeneratedProjectAsset: {
      completed: "已登记生成素材",
      failed: "生成素材登记失败",
      inProgress: "正在登记生成素材",
      projectDataChanged: true,
    },
    registerGeneratedProjectAssets: {
      completed: "已批量登记生成素材",
      failed: "批量生成素材登记失败",
      inProgress: "正在批量登记生成素材",
      projectDataChanged: true,
    },
    registerGeneratedAssetVariant: {
      completed: "已登记素材变体",
      failed: "素材变体登记失败",
      inProgress: "正在登记素材变体",
      projectDataChanged: true,
    },
  };
  const copy = toolCopy[tool];

  if (!copy) {
    return null;
  }

  return {
    title:
      status === "failed"
        ? copy.failed
        : status === "completed"
          ? copy.completed
          : copy.inProgress,
    projectDataChanged: copy.projectDataChanged,
  };
}

function createProgressEvent(
  copy: CodexProgressCopy,
  kind: RunProgressEvent["kind"],
  status: ProgressStatus,
  title: string,
  detail: string | undefined,
  createdAt: string,
  sourceId: string,
  options: { projectDataChanged?: boolean } = {}
): RunProgressEvent {
  return {
    id: `${copy.idPrefix}_${sourceId}`,
    kind,
    status,
    title,
    ...(detail?.trim() ? { detail: compactProgressDetail(detail) } : {}),
    createdAt,
    ...(options.projectDataChanged ? { projectDataChanged: true } : {}),
  };
}

function describeChatCommandAction(command: string, status: ProgressStatus) {
  if (/\b(vitest|npm\s+(run\s+)?test|pnpm\s+(run\s+)?test|tsc)\b/i.test(command)) {
    return status === "completed" ? "检查已完成" : "正在检查项目";
  }

  if (/^\s*(rg|find|ls|sed|nl|cat|head|tail|pwd)\b/i.test(command)) {
    return status === "completed" ? "已查看项目文件" : "正在查看项目文件";
  }

  return status === "completed" ? "命令已完成" : "正在执行命令";
}

function describeCompletedFileChanges(
  changes: Extract<ThreadItem, { type: "file_change" }>["changes"]
) {
  if (changes.length === 1) {
    const [change] = changes;
    return `${formatPatchChangeKind(change.kind)} ${change.path}`;
  }

  return `已更新 ${changes.length} 个项目文件`;
}

function formatPatchChangeKind(
  kind: Extract<ThreadItem, { type: "file_change" }>["changes"][number]["kind"]
) {
  switch (kind) {
    case "add":
      return "新增";
    case "delete":
      return "删除";
    case "update":
      return "更新";
    default:
      return "更新";
  }
}

function truncateProgressTitle(title: string) {
  const normalizedTitle = title.replace(/\s+/g, " ").trim();
  return normalizedTitle.length > 48
    ? `${normalizedTitle.slice(0, 48)}...`
    : normalizedTitle;
}

function compactProgressDetail(detail: string) {
  const normalized = detail.replace(/\s+/g, " ").trim();
  return normalized.length > 180 ? `${normalized.slice(0, 180)}...` : normalized;
}

function describeAgentMessage(
  item: ThreadItem,
  status: ProgressStatus
): string | undefined {
  const text = extractAgentMessageText(item);

  if (!text) {
    return undefined;
  }

  const summary = truncateProgressTitle(text);

  return status === "completed" ? summary : `正在：${summary}`;
}

function extractAgentMessageText(item: ThreadItem): string | undefined {
  const text =
    "text" in item && typeof item.text === "string"
      ? item.text
      : "message" in item && typeof item.message === "string"
        ? item.message
        : "";
  const parsedReply = parseJsonReply(text);
  const normalized = (parsedReply || text).replace(/\s+/g, " ").trim();

  return normalized || undefined;
}

function parseJsonReply(text: string) {
  try {
    const parsed = JSON.parse(text) as unknown;

    if (
      parsed &&
      typeof parsed === "object" &&
      "reply" in parsed &&
      typeof parsed.reply === "string"
    ) {
      return parsed.reply;
    }
  } catch {
    return "";
  }

  return "";
}
