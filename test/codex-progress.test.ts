import type { ThreadEvent } from "@openai/codex-sdk";
import { describe, expect, it } from "vitest";
import { mapCodexThreadEventToProgress } from "../src/main/chat/codex-progress";

const now = new Date("2026-05-17T00:00:00.000Z");

describe("Codex progress mapper", () => {
  it("maps command execution events into user-facing progress", () => {
    expect(
      mapCodexThreadEventToProgress(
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
      title: "检查已完成",
      detail: "pnpm test",
      createdAt: "2026-05-17T00:00:00.000Z",
    });
  });

  it("maps file changes with localized details", () => {
    expect(
      mapCodexThreadEventToProgress(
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
      title: "新增 notes/brief.md",
      detail: "新增 notes/brief.md",
    });
  });

  it("maps turn failures and suppresses lifecycle-only events", () => {
    expect(
      mapCodexThreadEventToProgress(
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
      title: "Codex 处理失败",
      detail: "failed",
    });
    expect(
      mapCodexThreadEventToProgress(
        { type: "turn.started" } as ThreadEvent,
        now
      )
    ).toBeNull();
  });

  it("truncates long todo progress titles and details", () => {
    const event = mapCodexThreadEventToProgress(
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
});
