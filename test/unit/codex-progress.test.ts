import type { ThreadEvent } from "@openai/codex-sdk";
import { describe, expect, it } from "vitest";
import {
  mapChatCodexThreadEventToProgress,
  mapLibraryCodexThreadEventToProgress,
} from "@main/codex-progress";

const now = new Date("2026-05-17T00:00:00.000Z");

describe("Codex progress mapper", () => {
  it("maps command execution events into user-facing progress", () => {
    expect(
      mapChatCodexThreadEventToProgress(
        {
          type: "item.completed",
          item: {
            id: "cmd-1",
            type: "command_execution",
            command: "pnpm test",
            status: "completed",
            aggregated_output: "",
          },
        } as ThreadEvent,
        now
      )
    ).toEqual({
      id: "progress_cmd-1",
      kind: "command",
      status: "completed",
      title: expect.stringMatching(/\S/u),
      detail: "pnpm test",
      createdAt: "2026-05-17T00:00:00.000Z",
    });
  });

  it("maps file changes with localized details", () => {
    expect(
      mapChatCodexThreadEventToProgress(
        {
          type: "item.completed",
          item: {
            id: "file-1",
            type: "file_change",
            status: "completed",
            changes: [{ kind: "add", path: "notes/brief.md" }],
          },
        } as ThreadEvent,
        now
      )
    ).toMatchObject({
      id: "progress_file-1",
      kind: "file",
      status: "completed",
      projectDataChanged: true,
    });
    const event = mapChatCodexThreadEventToProgress(
      {
        type: "item.completed",
        item: {
          id: "file-1",
          type: "file_change",
          status: "completed",
          changes: [{ kind: "add", path: "notes/brief.md" }],
        },
      } as ThreadEvent,
      now
    );

    expect(event?.detail).toContain("notes/brief.md");
  });

  it("marks mutating Nepal app tool calls as project data changes", () => {
    expect(
      mapChatCodexThreadEventToProgress(
        {
          type: "item.updated",
          item: {
            id: "tool-1",
            type: "mcp_tool_call",
            server: "nepal_app_tools",
            tool: "renderPagesForReview",
            status: "in_progress",
          },
        } as ThreadEvent,
        now
      )
    ).toMatchObject({
      id: "progress_tool-1",
      kind: "tool",
      status: "in_progress",
    });
    expect(
      mapChatCodexThreadEventToProgress(
        {
          type: "item.completed",
          item: {
            id: "tool-2",
            type: "mcp_tool_call",
            server: "nepal_app_tools",
            tool: "applyPageDraft",
            status: "completed",
          },
        } as ThreadEvent,
        now
      )
    ).toMatchObject({
      id: "progress_tool-2",
      kind: "tool",
      status: "completed",
      projectDataChanged: true,
    });
    expect(
      mapChatCodexThreadEventToProgress(
        {
          type: "item.completed",
          item: {
            id: "tool-3",
            type: "mcp_tool_call",
            server: "nepal_app_tools",
            tool: "applyProjectNotes",
            status: "completed",
          },
        } as ThreadEvent,
        now
      )
    ).toMatchObject({
      id: "progress_tool-3",
      kind: "tool",
      status: "completed",
      projectDataChanged: true,
    });
    expect(
      mapChatCodexThreadEventToProgress(
        {
          type: "item.completed",
          item: {
            id: "tool-4",
            type: "mcp_tool_call",
            server: "nepal_app_tools",
            tool: "registerGeneratedAssets",
            status: "completed",
          },
        } as ThreadEvent,
        now
      )
    ).toMatchObject({
      id: "progress_tool-4",
      kind: "tool",
      status: "completed",
      projectDataChanged: true,
    });
    expect(
      mapChatCodexThreadEventToProgress(
        {
          type: "item.completed",
          item: {
            id: "tool-5",
            type: "mcp_tool_call",
            server: "nepal_app_tools",
            tool: "getProjectSnapshot",
            status: "completed",
          },
        } as ThreadEvent,
        now
      )
    ).not.toHaveProperty("projectDataChanged");
  });

  it("maps chat agent messages into concrete progress details", () => {
    expect(
      mapChatCodexThreadEventToProgress(
        {
          type: "item.completed",
          item: {
            id: "message-1",
            type: "agent_message",
            text: JSON.stringify({
              action: "updated",
              reply: "正在检查口袋页重复文案，并补齐风琴页短句。",
              summary: "检查文案",
            }),
          },
        } as ThreadEvent,
        now
      )
    ).toMatchObject({
      id: "progress_message-1",
      kind: "message",
      status: "completed",
      title: "正在检查口袋页重复文案，并补齐风琴页短句。",
      detail: "正在检查口袋页重复文案，并补齐风琴页短句。",
    });
  });

  it("maps turn failures and suppresses lifecycle-only events", () => {
    expect(
      mapChatCodexThreadEventToProgress(
        {
          type: "turn.failed",
          error: { message: "failed" },
        } as ThreadEvent,
        now
      )
    ).toMatchObject({
      id: "progress_turn",
      kind: "error",
      status: "failed",
      detail: "failed",
    });
    expect(
      mapChatCodexThreadEventToProgress(
        { type: "turn.started" } as ThreadEvent,
        now
      )
    ).toBeNull();
  });

  it("truncates long todo progress titles and details", () => {
    const event = mapChatCodexThreadEventToProgress(
      {
        type: "item.updated",
        item: {
          id: "todo-1",
          type: "todo_list",
          items: [
            {
              completed: false,
              text: "这是一条很长很长很长很长很长很长很长很长的待办事项",
            },
            {
              completed: false,
              text: "另一条也足够长足够长足够长足够长足够长足够长的待办事项",
            },
          ],
        },
      } as ThreadEvent,
      now
    );

    expect(event?.title).toMatch(/^正在处理：/);
    expect(event?.title.length).toBeLessThanOrEqual(54);
    expect(event?.detail?.length).toBeLessThanOrEqual(180);
  });

  it("maps library planner events with library-specific progress copy", () => {
    expect(
      mapLibraryCodexThreadEventToProgress(
        {
          type: "item.completed",
          item: {
            id: "reasoning-1",
            type: "reasoning",
            text: "plan asset direction",
          },
        } as ThreadEvent,
        now
      )
    ).toEqual({
      id: "library_progress_reasoning-1",
      kind: "reasoning",
      status: "completed",
      title: expect.stringMatching(/\S/u),
      detail: "plan asset direction",
      createdAt: "2026-05-17T00:00:00.000Z",
    });
  });

  it("keeps library-only ignored Codex items suppressed", () => {
    expect(
      mapLibraryCodexThreadEventToProgress(
        {
          type: "item.completed",
          item: {
            id: "file-1",
            type: "file_change",
            status: "completed",
            changes: [{ kind: "add", path: "library/item.png" }],
          },
        } as ThreadEvent,
        now
      )
    ).toBeNull();
  });
});
