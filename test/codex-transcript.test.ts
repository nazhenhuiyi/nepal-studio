import { mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseCodexTranscriptJsonl } from "../src/main/conversation/codex-transcript";

describe("codex transcript parser", () => {
  it("builds display messages from Codex JSONL final answers", async () => {
    const rootDirectory = await mkdtemp(path.join(os.tmpdir(), "nepal-jsonl-"));
    const imagePath = path.join(
      rootDirectory,
      "assets",
      "original",
      "upload-20260517000000-abcd1234",
      "01-reference.png"
    );
    const content = jsonl([
      event("2026-05-17T00:00:00.000Z", {
        type: "user_message",
        message: `<context>
project_path: ${rootDirectory}
</context>

<user_request>
帮我整理一下 brief
</user_request>`,
        local_images: [imagePath],
      }),
      event("2026-05-17T00:00:01.000Z", {
        type: "agent_message",
        phase: "commentary",
        message: JSON.stringify({
          action: "updated",
          reply: "我先看一下。",
          summary: "开始",
        }),
      }),
      event("2026-05-17T00:00:02.000Z", {
        type: "patch_apply_end",
        success: true,
        changes: {
          [path.join(rootDirectory, "notes", "brief.md")]: { type: "update" },
        },
      }),
      event("2026-05-17T00:00:03.000Z", {
        type: "agent_message",
        phase: "final_answer",
        message: JSON.stringify({
          action: "question",
          reply: "还需要确认收件人。",
          summary: "询问收件人",
        }),
      }),
      event("2026-05-17T00:01:00.000Z", {
        type: "user_message",
        message: `<user_request>
第二轮
</user_request>`,
      }),
      event("2026-05-17T00:01:03.000Z", {
        type: "agent_message",
        phase: "final_answer",
        message: JSON.stringify({
          action: "suggestion",
          reply: "第二轮回复",
          summary: "第二轮",
        }),
      }),
    ]);

    const messages = parseCodexTranscriptJsonl(content, {
      attachmentPathPrefix: "assets/original/",
      conversationId: "conv-test",
      rootDirectory,
      runIds: ["20260517000000-first", "20260517000100-second"],
    });

    expect(messages).toMatchObject([
      {
        id: "20260517000000-first-user",
        role: "user",
        runId: "20260517000000-first",
        content: "帮我整理一下 brief",
        attachments: [
          {
            path: "assets/original/upload-20260517000000-abcd1234/01-reference.png",
            url: expect.stringContaining("nepal-local://asset"),
          },
        ],
      },
      {
        id: "20260517000000-first-assistant",
        role: "assistant",
        runId: "20260517000000-first",
        content: "还需要确认收件人。",
        changedFiles: [
          {
            path: "notes/brief.md",
            kind: "update",
            source: "codex_event",
          },
        ],
      },
      {
        id: "20260517000100-second-user",
        role: "user",
        runId: "20260517000100-second",
        content: "第二轮",
      },
      {
        id: "20260517000100-second-assistant",
        role: "assistant",
        runId: "20260517000100-second",
        content: "第二轮回复",
      },
    ]);
  });

  it("rejects transcript messages outside the current prompt contract", async () => {
    const rootDirectory = await mkdtemp(path.join(os.tmpdir(), "nepal-jsonl-"));

    expect(() =>
      parseCodexTranscriptJsonl(
        jsonl([
          event("2026-05-17T00:00:00.000Z", {
            type: "user_message",
            message: "旧格式用户消息",
          }),
        ]),
        {
          conversationId: "conv-test",
          rootDirectory,
          runIds: ["20260517000000-first"],
        }
      )
    ).toThrow("missing <user_request>");

    expect(() =>
      parseCodexTranscriptJsonl(
        jsonl([
          event("2026-05-17T00:00:00.000Z", {
            type: "user_message",
            message: "<user_request>当前格式</user_request>",
          }),
          event("2026-05-17T00:00:02.000Z", {
            type: "agent_message",
            phase: "final_answer",
            message: "旧格式 assistant 回复",
          }),
        ]),
        {
          conversationId: "conv-test",
          rootDirectory,
          runIds: ["20260517000000-first"],
        }
      )
    ).toThrow();

    expect(() =>
      parseCodexTranscriptJsonl(
        jsonl([
          event("2026-05-17T00:00:00.000Z", {
            type: "user_message",
            message: "<user_request>当前格式</user_request>",
          }),
        ]),
        {
          conversationId: "conv-test",
          rootDirectory,
        }
      )
    ).toThrow("missing run id");
  });
});

function event(timestamp: string, payload: Record<string, unknown>) {
  return {
    timestamp,
    type: "event_msg",
    payload,
  };
}

function jsonl(entries: unknown[]) {
  return `${entries.map((entry) => JSON.stringify(entry)).join("\n")}\n`;
}
