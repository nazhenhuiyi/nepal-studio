import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import http from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { PROJECT_NOTE_PATHS } from "../src/shared/data/project-notes";
import {
  ASSET_USES,
  MECHANISM_TEMPLATE_IDS,
  ORIGINS,
  PAGE_TEXT_ALIGNMENTS,
  PAGE_TEXT_FONT_FAMILIES,
  PAGE_TEXT_FONT_WEIGHTS,
} from "../src/shared/types";

type JsonRpcMessage = {
  id?: number;
  jsonrpc: "2.0";
  method?: string;
  params?: unknown;
  result?: unknown;
};

type JsonSchemaObject = {
  anyOf?: JsonSchemaObject[];
  enum?: readonly unknown[];
  items?: JsonSchemaObject;
  maxItems?: number;
  minItems?: number;
  oneOf?: JsonSchemaObject[];
  properties?: Record<string, JsonSchemaObject>;
  required?: readonly string[];
  type?: string;
};

type McpToolInfo = {
  inputSchema: JsonSchemaObject;
  name: string;
};

const childProcesses: ChildProcessWithoutNullStreams[] = [];
const servers: http.Server[] = [];

afterEach(async () => {
  for (const child of childProcesses.splice(0)) {
    child.kill();
  }

  await Promise.all(
    servers.splice(0).map(
      (server) =>
        new Promise<void>((resolve) => {
          server.close(() => resolve());
        })
    )
  );
});

describe("Nepal app tools MCP bridge", () => {
  it("lists tools and forwards tool calls to the local app IPC service with token auth", async () => {
    const forwardedCalls: Array<{
      authorization: string;
      body: unknown;
      pathname: string;
    }> = [];
    const server = http.createServer(async (request, response) => {
      const body = await readRequestBody(request);

      forwardedCalls.push({
        authorization: request.headers.authorization ?? "",
        body,
        pathname: new URL(request.url ?? "/", "http://127.0.0.1").pathname,
      });
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(
        JSON.stringify({
          result: {
            echoed: body,
            ok: true,
          },
        })
      );
    });

    servers.push(server);
    await listen(server);

    const address = server.address() as AddressInfo;
    const child = spawn(
      process.execPath,
      [path.join(process.cwd(), "scripts", "nepal-app-tools-mcp.cjs")],
      {
        env: {
          ...process.env,
          NEPAL_APP_TOOLS_TOKEN: "test-token",
          NEPAL_APP_TOOLS_URL: `http://127.0.0.1:${address.port}`,
        },
      }
    );
    const reader = createMcpReader(child);

    childProcesses.push(child);
    writeMcpMessage(child, {
      id: 1,
      jsonrpc: "2.0",
      method: "initialize",
      params: { protocolVersion: "2024-11-05" },
    });
    writeMcpMessage(child, {
      id: 2,
      jsonrpc: "2.0",
      method: "tools/list",
    });
    writeMcpMessage(child, {
      id: 3,
      jsonrpc: "2.0",
      method: "tools/call",
      params: {
        arguments: {
          pageIds: ["page-1"],
        },
        name: "renderPagesForReview",
      },
    });

    await expect(reader.next()).resolves.toMatchObject({
      id: 1,
      result: {
        serverInfo: { name: "nepal_app_tools" },
      },
    });
    const toolsListMessage = await reader.next();

    expect(toolsListMessage).toMatchObject({
      id: 2,
      result: {
        tools: expect.arrayContaining([
          expect.objectContaining({ name: "applyPageDraft" }),
          expect.objectContaining({
            name: "applyProjectNotes",
            inputSchema: expect.objectContaining({
              properties: expect.objectContaining({
                notes: expect.any(Object),
              }),
            }),
          }),
          expect.objectContaining({
            name: "applyAssetMetadata",
            inputSchema: expect.objectContaining({
              properties: expect.objectContaining({
                assetUpdates: expect.objectContaining({
                  items: expect.objectContaining({
                    properties: expect.objectContaining({
                      suggestedUses: expect.objectContaining({
                        properties: expect.objectContaining({
                          value: expect.objectContaining({
                            items: { enum: ASSET_USES, type: "string" },
                          }),
                        }),
                      }),
                    }),
                  }),
                }),
              }),
            }),
          }),
          expect.objectContaining({
            name: "getProjectSnapshot",
            inputSchema: expect.objectContaining({
              properties: expect.objectContaining({
                includeAssetMetadata: { type: "boolean" },
                includeNotes: expect.any(Object),
              }),
            }),
          }),
          expect.objectContaining({
            name: "getMechanismCatalog",
            inputSchema: expect.objectContaining({
              properties: expect.objectContaining({
                templateIds: expect.objectContaining({
                  items: { enum: MECHANISM_TEMPLATE_IDS, type: "string" },
                }),
              }),
            }),
          }),
          expect.objectContaining({
            name: "getPagesSemanticSnapshot",
            inputSchema: expect.objectContaining({
              properties: expect.objectContaining({
                draftPages: expect.any(Object),
                includeFieldAudit: { type: "boolean" },
              }),
            }),
          }),
          expect.objectContaining({
            name: "getPageLayoutSnapshot",
            inputSchema: expect.objectContaining({
              properties: expect.objectContaining({
                templateIds: expect.objectContaining({
                  items: { enum: MECHANISM_TEMPLATE_IDS, type: "string" },
                }),
              }),
            }),
          }),
          expect.objectContaining({
            name: "applyPageLayoutPatch",
            inputSchema: expect.objectContaining({
              properties: expect.objectContaining({
                patches: expect.objectContaining({
                  items: expect.objectContaining({
                    properties: expect.objectContaining({
                      textNodes: expect.objectContaining({
                        minItems: 1,
                        items: expect.objectContaining({
                          properties: expect.objectContaining({
                            binding: expect.any(Object),
                            expression: expect.any(Object),
                            placement: expect.any(Object),
                            style: expect.any(Object),
                          }),
                          required: ["id"],
                        }),
                      }),
                      decorationReplacements: expect.objectContaining({
                        minItems: 1,
                        items: expect.objectContaining({
                          anyOf: [
                            { required: ["decorationId"] },
                            { required: ["fromAssetId"] },
                          ],
                          properties: expect.objectContaining({
                            fromAssetId: { type: "string" },
                            toAssetId: { type: "string" },
                          }),
                          required: ["toAssetId"],
                        }),
                      }),
                    }),
                    anyOf: [
                      { required: ["textNodes"] },
                      { required: ["decorationReplacements"] },
                    ],
                    required: ["pageId"],
                  }),
                }),
              }),
            }),
          }),
          expect.objectContaining({
            name: "renderPagesForReview",
            inputSchema: expect.objectContaining({
              properties: expect.objectContaining({
                includeThumbnail: { type: "boolean" },
                interactionState: {
                  type: "string",
                  enum: ["default", "activated"],
                },
              }),
            }),
          }),
          expect.objectContaining({
            name: "prepareAssetGeneration",
            inputSchema: expect.objectContaining({
              properties: expect.objectContaining({
                outputCapability: { enum: expect.any(Array), type: "string" },
                recipeId: { type: "string" },
                sourceAssetIds: { type: "array", items: { type: "string" } },
              }),
              anyOf: [
                { required: ["recipeId", "sourceAssetIds"] },
                { required: ["userRequest", "outputCapability"] },
              ],
            }),
          }),
          expect.objectContaining({
            name: "registerGeneratedAssets",
            inputSchema: expect.objectContaining({
              properties: expect.objectContaining({
                decorationTarget: expect.objectContaining({
                  properties: expect.objectContaining({
                    kind: {
                      type: "string",
                      enum: ["postmark", "postage-stamp", "sticker"],
                    },
                    pageId: { type: "string" },
                  }),
                  required: ["pageId", "kind"],
                  type: "object",
                }),
                generatedFilePaths: expect.objectContaining({
                  items: { type: "string" },
                  maxItems: 20,
                  minItems: 1,
                  type: "array",
                }),
              }),
              required: ["generatedFilePaths"],
              anyOf: [
                { required: ["recipeId", "sourceAssetIds"] },
                { required: ["userRequest", "outputCapability"] },
              ],
            }),
          }),
        ]),
      },
    });
    const tools = readTools(toolsListMessage);
    expect(tools.map((tool) => tool.name)).not.toEqual(
      expect.arrayContaining([
        "getSelectedPageVisibleText",
        "prepareAssetVariantRecipe",
        "prepareProjectAssetGeneration",
        "registerGeneratedAssetVariant",
        "registerGeneratedProjectAsset",
        "registerGeneratedProjectAssets",
        "replacePageDecorationAssets",
        "validateBookSemantic",
      ])
    );
    const getProjectSnapshotTool = tools.find(
      (tool) => tool.name === "getProjectSnapshot"
    );
    const applyProjectNotesTool = tools.find(
      (tool) => tool.name === "applyProjectNotes"
    );
    const applyAssetMetadataTool = tools.find(
      (tool) => tool.name === "applyAssetMetadata"
    );
    const applyPageLayoutPatchTool = tools.find(
      (tool) => tool.name === "applyPageLayoutPatch"
    );
    const prepareAssetGenerationTool = tools.find(
      (tool) => tool.name === "prepareAssetGeneration"
    );
    const registerGeneratedAssetsTool = tools.find(
      (tool) => tool.name === "registerGeneratedAssets"
    );
    const includeNotesSchema =
      getProjectSnapshotTool?.inputSchema.properties?.includeNotes;
    const notesSchema = applyProjectNotesTool?.inputSchema.properties?.notes;
    const assetUpdateProperties =
      applyAssetMetadataTool?.inputSchema.properties?.assetUpdates?.items
        ?.properties;
    const pageTextStyleProperties =
      applyPageLayoutPatchTool?.inputSchema.properties?.patches?.items?.properties
        ?.textNodes?.items?.properties?.style?.properties;
    const pageTextNodeSchema =
      applyPageLayoutPatchTool?.inputSchema.properties?.patches?.items?.properties
        ?.textNodes?.items;

    expect(includeNotesSchema?.oneOf?.[1]?.items?.enum).toEqual(
      PROJECT_NOTE_PATHS
    );
    expect(notesSchema?.items?.properties?.path?.enum).toEqual(
      PROJECT_NOTE_PATHS
    );
    expect(assetUpdateProperties?.title).toMatchObject(
      fieldSchema({ type: "string" })
    );
    expect(assetUpdateProperties?.people).toMatchObject(
      fieldSchema({ type: "array", items: { type: "string" } })
    );
    expect(assetUpdateProperties?.suggestedUses).toMatchObject(
      fieldSchema({
        type: "array",
        items: { enum: ASSET_USES, type: "string" },
      })
    );
    expect(pageTextStyleProperties?.fontFamily?.enum).toEqual(
      PAGE_TEXT_FONT_FAMILIES
    );
    expect(pageTextStyleProperties?.fontWeight?.enum).toEqual(
      PAGE_TEXT_FONT_WEIGHTS
    );
    expect(pageTextStyleProperties?.textAlign?.enum).toEqual(
      PAGE_TEXT_ALIGNMENTS
    );
    expect(pageTextNodeSchema?.required).toEqual(["id"]);
    expect(
      pageTextNodeSchema?.properties?.expression?.properties?.preset?.enum
    ).toEqual([
      "soft-letter",
      "birthday-bright",
      "quiet-confession",
      "farewell-muted",
      "playful-note",
    ]);
    expect(
      prepareAssetGenerationTool?.inputSchema.properties?.decorationTarget
    ).toBeUndefined();
    expect(
      registerGeneratedAssetsTool?.inputSchema.properties?.decorationTarget
    ).toEqual(
      expect.objectContaining({
        required: ["pageId", "kind"],
        type: "object",
      })
    );
    await expect(reader.next()).resolves.toMatchObject({
      id: 3,
      result: {
        structuredContent: {
          echoed: { pageIds: ["page-1"] },
          ok: true,
        },
      },
    });
    expect(forwardedCalls).toEqual([
      {
        authorization: "Bearer test-token",
        body: { pageIds: ["page-1"] },
        pathname: "/tools/renderPagesForReview",
      },
    ]);
  });

  it("waits for complete stdin frames before draining", async () => {
    const child = spawn(
      process.execPath,
      [path.join(process.cwd(), "scripts", "nepal-app-tools-mcp.cjs")],
      {
        env: {
          ...process.env,
          NEPAL_APP_TOOLS_TOKEN: "test-token",
          NEPAL_APP_TOOLS_URL: "http://127.0.0.1:1",
        },
      }
    );
    const stderrChunks: Buffer[] = [];
    const reader = createMcpReader(child);

    childProcesses.push(child);
    child.stderr.on("data", (chunk) => {
      stderrChunks.push(Buffer.from(chunk));
    });

    writeMcpMessageInChunks(
      child,
      {
        id: 1,
        jsonrpc: "2.0",
        method: "initialize",
        params: { protocolVersion: "2024-11-05" },
      },
      8
    );

    await expect(reader.next()).resolves.toMatchObject({
      id: 1,
      result: {
        serverInfo: { name: "nepal_app_tools" },
      },
    });
    expect(Buffer.concat(stderrChunks).toString("utf8")).toBe("");
  });

  it("accepts LF-only MCP frame separators", async () => {
    const child = spawn(
      process.execPath,
      [path.join(process.cwd(), "scripts", "nepal-app-tools-mcp.cjs")],
      {
        env: {
          ...process.env,
          NEPAL_APP_TOOLS_TOKEN: "test-token",
          NEPAL_APP_TOOLS_URL: "http://127.0.0.1:1",
        },
      }
    );
    const reader = createMcpReader(child);

    childProcesses.push(child);
    writeMcpMessage(child, {
      id: 1,
      jsonrpc: "2.0",
      method: "tools/list",
    }, "\n\n");

    await expect(reader.next()).resolves.toMatchObject({
      id: 1,
      result: {
        tools: expect.arrayContaining([
          expect.objectContaining({ name: "getProjectSnapshot" }),
        ]),
      },
    });
  });

  it("accepts newline-delimited JSON-RPC messages", async () => {
    const child = spawn(
      process.execPath,
      [path.join(process.cwd(), "scripts", "nepal-app-tools-mcp.cjs")],
      {
        env: {
          ...process.env,
          NEPAL_APP_TOOLS_TOKEN: "test-token",
          NEPAL_APP_TOOLS_URL: "http://127.0.0.1:1",
        },
      }
    );
    const reader = createJsonLineReader(child);

    childProcesses.push(child);
    child.stdin.write(
      `${JSON.stringify({
        id: 1,
        jsonrpc: "2.0",
        method: "tools/list",
      })}\n`
    );

    await expect(reader.next()).resolves.toMatchObject({
      id: 1,
      result: {
        tools: expect.arrayContaining([
          expect.objectContaining({ name: "applyAssetMetadata" }),
        ]),
      },
    });
  });
});

function listen(server: http.Server) {
  return new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      server.off("error", reject);
      resolve();
    });
  });
}

function readRequestBody(request: http.IncomingMessage) {
  return new Promise<unknown>((resolve, reject) => {
    const chunks: Buffer[] = [];

    request.on("data", (chunk) => {
      chunks.push(Buffer.from(chunk));
    });
    request.on("error", reject);
    request.on("end", () => {
      resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
    });
  });
}

function readTools(message: JsonRpcMessage) {
  const result = message.result as
    | {
        tools?: McpToolInfo[];
      }
    | undefined;

  return result?.tools ?? [];
}

function fieldSchema(valueSchema: JsonSchemaObject): JsonSchemaObject {
  return {
    type: "object",
    properties: {
      confirmedByUser: { type: "boolean" },
      origin: {
        enum: ORIGINS,
        type: "string",
      },
      sourceIds: {
        type: "array",
        items: { type: "string" },
      },
      value: valueSchema,
    },
    required: ["value", "origin", "confirmedByUser"],
  };
}

function createMcpReader(child: ChildProcessWithoutNullStreams) {
  let buffer = Buffer.alloc(0);
  const messages: JsonRpcMessage[] = [];
  const waiting: Array<(message: JsonRpcMessage) => void> = [];

  child.stdout.on("data", (chunk) => {
    buffer = Buffer.concat([buffer, Buffer.from(chunk)]);
    drainMessages();
  });

  function drainMessages() {
    while (true) {
      const message = readNextMessage();

      if (!message) {
        return;
      }

      const resolve = waiting.shift();

      if (resolve) {
        resolve(message);
      } else {
        messages.push(message);
      }
    }
  }

  function readNextMessage(): JsonRpcMessage | null {
    const headerEnd = buffer.indexOf("\r\n\r\n");

    if (headerEnd === -1) {
      return null;
    }

    const headerText = buffer.subarray(0, headerEnd).toString("ascii");
    const match = /^Content-Length:\s*(\d+)$/imu.exec(headerText);

    if (!match) {
      throw new Error(`Invalid MCP headers: ${headerText}`);
    }

    const bodyStart = headerEnd + 4;
    const bodyEnd = bodyStart + Number(match[1]);

    if (buffer.length < bodyEnd) {
      return null;
    }

    const body = buffer.subarray(bodyStart, bodyEnd).toString("utf8");

    buffer = buffer.subarray(bodyEnd);
    return JSON.parse(body) as JsonRpcMessage;
  }

  return {
    next() {
      const message = messages.shift();

      if (message) {
        return Promise.resolve(message);
      }

      return new Promise<JsonRpcMessage>((resolve) => {
        waiting.push(resolve);
      });
    },
  };
}

function writeMcpMessage(
  child: ChildProcessWithoutNullStreams,
  message: JsonRpcMessage,
  separator = "\r\n\r\n"
) {
  const content = Buffer.from(JSON.stringify(message), "utf8");

  child.stdin.write(`Content-Length: ${content.byteLength}${separator}`);
  child.stdin.write(content);
}

function writeMcpMessageInChunks(
  child: ChildProcessWithoutNullStreams,
  message: JsonRpcMessage,
  splitAt: number
) {
  const content = Buffer.from(JSON.stringify(message), "utf8");
  const frame = Buffer.concat([
    Buffer.from(`Content-Length: ${content.byteLength}\r\n\r\n`, "utf8"),
    content,
  ]);

  child.stdin.write(frame.subarray(0, splitAt));
  setTimeout(() => {
    child.stdin.write(frame.subarray(splitAt));
  }, 20);
}

function createJsonLineReader(child: ChildProcessWithoutNullStreams) {
  let buffer = "";
  const messages: JsonRpcMessage[] = [];
  const waiting: Array<(message: JsonRpcMessage) => void> = [];

  child.stdout.on("data", (chunk) => {
    buffer += Buffer.from(chunk).toString("utf8");

    while (true) {
      const lineEnd = buffer.indexOf("\n");

      if (lineEnd === -1) {
        return;
      }

      const line = buffer.slice(0, lineEnd).trim();

      buffer = buffer.slice(lineEnd + 1);

      if (!line) {
        continue;
      }

      const message = JSON.parse(line) as JsonRpcMessage;
      const resolve = waiting.shift();

      if (resolve) {
        resolve(message);
      } else {
        messages.push(message);
      }
    }
  });

  return {
    next() {
      const message = messages.shift();

      if (message) {
        return Promise.resolve(message);
      }

      return new Promise<JsonRpcMessage>((resolve) => {
        waiting.push(resolve);
      });
    },
  };
}
