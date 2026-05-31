import { setTimeout as delay } from "node:timers/promises";
import type { ThreadEvent, Usage } from "@openai/codex-sdk";
import { describe, expect, it } from "vitest";
import { collectCodexJsonFromStream } from "../src/main/codex/codex-runner";

const usage: Usage = {
  cached_input_tokens: 0,
  input_tokens: 12,
  output_tokens: 8,
  reasoning_output_tokens: 1,
};

describe("collectCodexJsonFromStream", () => {
  it("returns on turn.completed without waiting for the process stream to close", async () => {
    let streamClosed = false;
    const stream = createEventStream(
      [
        agentMessageEvent(
          JSON.stringify({
            action: "updated",
            reply: "已完成。",
            summary: "完成",
          })
        ),
        { type: "turn.completed", usage },
      ],
      {
        neverEndAfterEvents: true,
        onClose: () => {
          streamClosed = true;
        },
      }
    );

    const result = await withTimeout(
      collectCodexJsonFromStream(stream, {
        collectChangedFiles: false,
        mapProgressEvent: () => null,
        parseResponse: (response) => JSON.parse(response) as { reply: string },
      })
    );

    expect(result.value.reply).toBe("已完成。");
    expect(result.usage).toEqual(usage);
    expect(streamClosed).toBe(true);
  });

  it("fails immediately when a completed turn has no final agent message", async () => {
    await expect(
      collectCodexJsonFromStream(createEventStream([{ type: "turn.completed", usage }]), {
        collectChangedFiles: false,
        mapProgressEvent: () => null,
        parseResponse: (response) => response,
      })
    ).rejects.toThrow("Codex turn 已结束但没有返回最终回复。");
  });

  it("keeps turn.failed as the primary failure", async () => {
    await expect(
      collectCodexJsonFromStream(
        createEventStream([
          { type: "turn.failed", error: { message: "model failed" } },
        ]),
        {
          collectChangedFiles: false,
          mapProgressEvent: () => null,
          parseResponse: (response) => response,
        }
      )
    ).rejects.toThrow("model failed");
  });

  it("includes the last failed Nepal app tool when no final response is returned", async () => {
    await expect(
      collectCodexJsonFromStream(
        createEventStream([
          {
            type: "item.completed",
            item: {
              id: "tool-1",
              type: "mcp_tool_call",
              server: "nepal_app_tools",
              tool: "applyPageLayoutPatch",
              arguments: { patches: [{}] },
              error: { message: "patches[0].pageId is required." },
              status: "failed",
            },
          },
          { type: "turn.completed", usage },
        ]),
        {
          collectChangedFiles: false,
          mapProgressEvent: () => null,
          parseResponse: (response) => response,
        }
      )
    ).rejects.toThrow(
      "最后失败的 app tool: applyPageLayoutPatch: patches[0].pageId is required."
    );
  });
});

function agentMessageEvent(text: string): ThreadEvent {
  return {
    type: "item.completed",
    item: {
      id: "message-1",
      type: "agent_message",
      text,
    },
  };
}

async function* createEventStream(
  events: ThreadEvent[],
  options: {
    neverEndAfterEvents?: boolean;
    onClose?: () => void;
  } = {}
): AsyncIterable<ThreadEvent> {
  try {
    for (const event of events) {
      yield event;
    }

    if (options.neverEndAfterEvents) {
      await new Promise<never>(() => {});
    }
  } finally {
    options.onClose?.();
  }
}

async function withTimeout<T>(promise: Promise<T>): Promise<T> {
  return Promise.race([
    promise,
    delay(200).then(() => {
      throw new Error("Timed out waiting for collectCodexJsonFromStream.");
    }),
  ]);
}
