import type { ThreadEvent, ThreadItem } from "@openai/codex-sdk";
import type { RunProgressEvent } from "@shared/types";

export function mapCodexThreadEventToProgress(
  event: ThreadEvent,
  now = new Date()
): RunProgressEvent | null {
  const createdAt = now.toISOString();

  switch (event.type) {
    case "thread.started":
    case "turn.started":
    case "turn.completed":
      return null;
    case "turn.failed":
      return createProgressEvent(
        "error",
        "failed",
        "Codex 处理失败",
        event.error.message,
        createdAt,
        "turn"
      );
    case "error":
      return createProgressEvent(
        "error",
        "failed",
        "Codex 流式事件异常",
        event.message,
        createdAt,
        "stream"
      );
    case "item.started":
    case "item.updated":
    case "item.completed":
      return mapCodexItemToProgress(event.item, event.type, createdAt);
    default:
      return null;
  }
}

function mapCodexItemToProgress(
  item: ThreadItem,
  eventType: "item.started" | "item.updated" | "item.completed",
  createdAt: string
) {
  const status = itemProgressStatus(item, eventType);

  switch (item.type) {
    case "reasoning":
      return createProgressEvent(
        "reasoning",
        status,
        status === "completed" ? "已梳理创作思路" : "正在梳理创作思路",
        item.text,
        createdAt,
        item.id
      );
    case "command_execution":
      return createProgressEvent(
        "command",
        status,
        describeCommandAction(item.command, status),
        item.status === "failed" ? item.aggregated_output || item.command : item.command,
        createdAt,
        item.id
      );
    case "mcp_tool_call":
      return createProgressEvent(
        "tool",
        status,
        status === "failed"
          ? `${item.server}/${item.tool} 调用失败`
          : status === "completed"
            ? `已使用 ${item.server}/${item.tool}`
            : `正在使用 ${item.server}/${item.tool}`,
        item.error?.message,
        createdAt,
        item.id
      );
    case "file_change":
      return createProgressEvent(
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
        item.id
      );
    case "agent_message":
      return createProgressEvent(
        "message",
        status,
        status === "completed" ? "已生成回复" : "正在整理回复",
        undefined,
        createdAt,
        item.id
      );
    case "todo_list": {
      const nextTodo = item.items.find((todo) => !todo.completed);
      return createProgressEvent(
        "reasoning",
        status,
        nextTodo
          ? `正在处理：${truncateProgressTitle(nextTodo.text)}`
          : status === "completed"
            ? "已完成创作步骤"
            : "正在收尾创作步骤",
        item.items
          .slice(0, 4)
          .map((todo) => `${todo.completed ? "已完成" : "待处理"}：${todo.text}`)
          .join("\n"),
        createdAt,
        item.id
      );
    }
    case "web_search":
      return createProgressEvent(
        "tool",
        status,
        status === "completed" ? "已检索资料" : "正在检索资料",
        item.query,
        createdAt,
        item.id
      );
    case "error":
      return createProgressEvent(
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
): RunProgressEvent["status"] {
  if ("status" in item && item.status === "failed") {
    return "failed";
  }

  return eventType === "item.completed" ? "completed" : "in_progress";
}

function createProgressEvent(
  kind: RunProgressEvent["kind"],
  status: RunProgressEvent["status"],
  title: string,
  detail: string | undefined,
  createdAt: string,
  sourceId: string
): RunProgressEvent {
  return {
    id: `progress_${sourceId}`,
    kind,
    status,
    title,
    ...(detail?.trim() ? { detail: compactProgressDetail(detail) } : {}),
    createdAt,
  };
}

function describeCommandAction(
  command: string,
  status: RunProgressEvent["status"]
) {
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
