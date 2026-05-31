#!/usr/bin/env node
const http = require("node:http");
const https = require("node:https");

const serverInfo = {
  name: "nepal_app_tools",
  version: "0.1.0",
};

const projectNotePaths = [
  "brief.md",
  "asset-index.md",
  "arrangement.md",
  "plan.md",
];

const originValues = ["user", "ai", "metadata"];

const assetTypes = [
  "photo",
  "chat",
  "ticket",
  "text",
  "place",
  "voice-note",
  "decoration",
  "other",
];

const assetSuggestedUses = [
  "cover",
  "pocket",
  "accordion",
  "pull-tab",
  "fortune-draw",
  "polaroid",
  "retro-gachapon",
  "scratch-card",
  "lucky-wheel",
  "like-button",
  "calendar-tear",
  "love-letter-mailbox",
  "wish-bottle",
  "birthday-cake",
  "open-window",
  "light-reveal",
  "film-projector",
  "piano",
  "starry-tunnel",
  "emotion-static",
  "stop-motion-fireworks",
  "ending",
  "decoration",
];

const assetCapabilities = [
  "original-photo",
  "transparent-cutout",
  "portrait-character",
  "paper-doll",
  "paper-cut-silhouette",
  "stamp",
  "comic-panel",
  "photo-card",
  "label-card",
  "magnet-card",
  "background-scene",
  "mechanism-skin",
];

const mechanismTemplateIds = [
  "cover",
  "pocket",
  "accordion",
  "pull-tab",
  "fortune-draw",
  "polaroid",
  "retro-gachapon",
  "scratch-card",
  "lucky-wheel",
  "like-button",
  "calendar-tear",
  "love-letter-mailbox",
  "wish-bottle",
  "birthday-cake",
  "open-window",
  "light-reveal",
  "film-projector",
  "piano",
  "starry-tunnel",
  "emotion-static",
  "stop-motion-fireworks",
];

const pageDecorationKinds = ["postmark", "postage-stamp", "sticker", "tape"];

const pageLayoutPlacementSchema = {
  type: "object",
  properties: {
    height: { exclusiveMinimum: 0, type: "number" },
    rotation: { type: "number" },
    width: { exclusiveMinimum: 0, type: "number" },
    x: { type: "number" },
    y: { type: "number" },
    zIndex: { type: "integer" },
  },
  required: ["x", "y", "width", "height", "rotation", "zIndex"],
  additionalProperties: false,
};

const pageTextLayoutNodeSchema = {
  type: "object",
  properties: {
    id: { type: "string" },
    binding: {
      oneOf: [
        {
          type: "object",
          properties: {
            field: { enum: ["title", "story"], type: "string" },
            type: { const: "pageField" },
          },
          required: ["type", "field"],
          additionalProperties: false,
        },
        {
          type: "object",
          properties: {
            slotId: { type: "string" },
            type: { const: "mechanismSlot" },
          },
          required: ["type", "slotId"],
          additionalProperties: false,
        },
      ],
    },
    placement: pageLayoutPlacementSchema,
    style: {
      type: "object",
      properties: {
        color: {
          pattern: "^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$",
          type: "string",
        },
        fontFamily: {
          enum: [
            "default",
            "xiaolai",
            "ma-shan-zheng",
            "long-cang",
            "caveat",
            "kalam",
            "patrick-hand",
            "songti",
            "kaiti",
            "heiti",
            "mono",
          ],
          type: "string",
        },
        fontSize: { maximum: 96, minimum: 8, type: "number" },
        fontWeight: { enum: [400, 500, 600, 700], type: "integer" },
        lineHeight: { maximum: 2.4, minimum: 1, type: "number" },
        textAlign: { enum: ["left", "center", "right"], type: "string" },
      },
      additionalProperties: false,
    },
  },
  required: ["id", "binding", "placement"],
  additionalProperties: false,
};

function fieldSchema(valueSchema) {
  return {
    type: "object",
    properties: {
      confirmedByUser: { type: "boolean" },
      origin: {
        enum: originValues,
        type: "string",
      },
      sourceIds: {
        type: "array",
        items: { type: "string" },
      },
      value: valueSchema,
    },
    required: ["value", "origin", "confirmedByUser"],
    additionalProperties: false,
  };
}

const stringFieldSchema = fieldSchema({ type: "string" });
const stringArrayFieldSchema = fieldSchema({
  type: "array",
  items: { type: "string" },
});
const suggestedUsesFieldSchema = fieldSchema({
  type: "array",
  items: {
    enum: assetSuggestedUses,
    type: "string",
  },
});

const tools = [
  {
    name: "getProjectSnapshot",
    description:
      "Read the active Nepal Studio project summary, page summaries, assets, validation, and selected page context.",
    inputSchema: {
      type: "object",
      properties: {
        assetIds: { type: "array", items: { type: "string" } },
        includeAssetMetadata: { type: "boolean" },
        includeNotes: {
          oneOf: [
            { type: "boolean" },
            {
              type: "array",
              items: {
                enum: projectNotePaths,
                type: "string",
              },
            },
          ],
        },
        pageId: { type: "string" },
        projectId: { type: "string" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "getMechanismCatalog",
    description:
      "Return supported Nepal Studio mechanism templates, slot contracts, usage guidance, skins, and settings options. templateIds must be mechanism template ids, not asset suggestedUses or page roles like ending.",
    inputSchema: {
      type: "object",
      properties: {
        templateIds: {
          type: "array",
          items: {
            enum: mechanismTemplateIds,
            type: "string",
          },
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "getPagesSemanticSnapshot",
    description:
      "Return read-only semantic content snapshots for current or draft pages: page copy, slot meaning, asset bindings, provenance, content warnings, and optional field audit rows.",
    inputSchema: {
      type: "object",
      properties: {
        draftPages: { type: "array", items: { type: "object" } },
        includeFieldAudit: { type: "boolean" },
        pageIds: { type: "array", items: { type: "string" } },
        projectId: { type: "string" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "getPageLayoutSnapshot",
    description:
      "Return lightweight page layout snapshots for visual-only repairs: page ids, titles, template ids, settings, text content, and saved text layout nodes. Supports pageIds and templateIds filters.",
    inputSchema: {
      type: "object",
      properties: {
        pageIds: { type: "array", items: { type: "string" } },
        projectId: { type: "string" },
        templateIds: {
          type: "array",
          items: {
            enum: mechanismTemplateIds,
            type: "string",
          },
        },
      },
      additionalProperties: false,
    },
  },
  {
    name: "applyProjectNotes",
    description:
      "Update fixed project notes through Nepal Studio using safe note paths for memory context, asset index, arrangement, or plan drafts.",
    inputSchema: {
      type: "object",
      properties: {
        notes: {
          type: "array",
          items: {
            type: "object",
            properties: {
              content: { type: "string" },
              path: {
                enum: projectNotePaths,
                type: "string",
              },
            },
            required: ["path", "content"],
            additionalProperties: false,
          },
        },
        projectId: { type: "string" },
      },
      required: ["notes"],
      additionalProperties: false,
    },
  },
  {
    name: "validateBookSemantic",
    description:
      "Run schema, project, and semantic validation for the current project or draft pages without writing to disk.",
    inputSchema: {
      type: "object",
      properties: {
        draftPages: { type: "array", items: { type: "object" } },
        projectId: { type: "string" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "applyPageDraft",
    description:
      "Replace project.json pages through Nepal Studio after schema, asset, template, and slot validation.",
    inputSchema: {
      type: "object",
      properties: {
        arrangementMarkdown: { type: "string" },
        pages: { type: "array", items: { type: "object" } },
        projectId: { type: "string" },
      },
      required: ["pages"],
      additionalProperties: false,
    },
  },
  {
    name: "replacePageDecorationAssets",
    description:
      "Replace project asset references on existing page decorations while preserving decoration placement, anchors, text, and page copy. Use this after registering regenerated stickers/stamps/cutouts so Codex does not have to rebuild the full Page array.",
    inputSchema: {
      type: "object",
      properties: {
        pageId: { type: "string" },
        preserveLayout: { type: "boolean", const: true },
        projectId: { type: "string" },
        replacements: {
          type: "array",
          minItems: 1,
          items: {
            type: "object",
            properties: {
              decorationId: { type: "string" },
              fromAssetId: { type: "string" },
              kind: { enum: pageDecorationKinds, type: "string" },
              title: { type: "string" },
              toAssetId: { type: "string" },
            },
            required: ["toAssetId"],
            anyOf: [
              { required: ["decorationId"] },
              { required: ["fromAssetId"] },
            ],
            additionalProperties: false,
          },
        },
      },
      required: ["pageId", "replacements"],
      additionalProperties: false,
    },
  },
  {
    name: "applyPageLayoutPatch",
    description:
      "Patch saved page text layout nodes for visual-only repairs. Merges text nodes by binding and only updates page.layout.textNodes plus timestamps.",
    inputSchema: {
      type: "object",
      properties: {
        patches: {
          type: "array",
          items: {
            type: "object",
            properties: {
              pageId: { type: "string" },
              textNodes: {
                type: "array",
                items: pageTextLayoutNodeSchema,
              },
            },
            required: ["pageId", "textNodes"],
            additionalProperties: false,
          },
        },
        projectId: { type: "string" },
      },
      required: ["patches"],
      additionalProperties: false,
    },
  },
  {
    name: "applyAssetMetadata",
    description:
      "Update project asset metadata fields and optionally notes/asset-index.md through Nepal Studio after schema and project validation.",
    inputSchema: {
      type: "object",
      properties: {
        assetIndexMarkdown: { type: "string" },
        assetUpdates: {
          type: "array",
          items: {
            type: "object",
            properties: {
              id: { type: "string" },
              title: stringFieldSchema,
              description: stringFieldSchema,
              dateHint: stringFieldSchema,
              people: stringArrayFieldSchema,
              tags: stringArrayFieldSchema,
              suggestedUses: suggestedUsesFieldSchema,
            },
            required: ["id"],
            additionalProperties: false,
          },
        },
        projectId: { type: "string" },
      },
      required: ["assetUpdates"],
      additionalProperties: false,
    },
  },
  {
    name: "prepareAssetVariantRecipe",
    description:
      "Prepare a project asset variant recipe for Codex image generation. Returns the source image path, rendered prompt, output constraints, and target slot info. This tool does not call image models or write project data.",
    inputSchema: {
      type: "object",
      properties: {
        projectId: { type: "string" },
        recipeId: { type: "string" },
        sourceAssetId: { type: "string" },
        target: {
          type: "object",
          properties: {
            pageId: { type: "string" },
            slotId: { type: "string" },
          },
          required: ["pageId", "slotId"],
          additionalProperties: false,
        },
        decorationTarget: {
          type: "object",
          properties: {
            anchor: {
              type: "object",
              additionalProperties: true,
            },
            kind: {
              type: "string",
              enum: ["postmark", "postage-stamp", "sticker"],
            },
            pageId: { type: "string" },
            placement: {
              type: "object",
              additionalProperties: true,
            },
          },
          required: ["pageId", "kind"],
          additionalProperties: false,
        },
      },
      required: ["sourceAssetId", "recipeId"],
      additionalProperties: false,
    },
  },
  {
    name: "prepareProjectAssetGeneration",
    description:
      "Prepare a freeform project asset generation plan for Codex image generation. Returns a safe prompt, output constraints, source asset paths, and metadata plan. This tool does not call image models or write project data.",
    inputSchema: {
      type: "object",
      properties: {
        assetType: { enum: assetTypes, type: "string" },
        description: { type: "string" },
        outputCapability: { enum: assetCapabilities, type: "string" },
        projectId: { type: "string" },
        prompt: { type: "string" },
        recipeId: { type: "string" },
        sourceAssetIds: { type: "array", items: { type: "string" } },
        suggestedUses: {
          type: "array",
          items: { enum: assetSuggestedUses, type: "string" },
        },
        tags: { type: "array", items: { type: "string" } },
        title: { type: "string" },
        transparentBackground: { type: "boolean" },
        userRequest: { type: "string" },
      },
      required: ["userRequest"],
      additionalProperties: false,
    },
  },
  {
    name: "registerGeneratedProjectAsset",
    description:
      "Register an already generated image as an AI-derived project asset, copy it into assets/generated, and keep derivation metadata. Use this after Codex creates the image with image_gen and saves the final PNG/JPG/WebP inside the active project tmp/imagegen directory.",
    inputSchema: {
      type: "object",
      properties: {
        assetType: { enum: assetTypes, type: "string" },
        description: { type: "string" },
        generatedFilePath: { type: "string" },
        model: { type: "string" },
        outputCapability: { enum: assetCapabilities, type: "string" },
        projectId: { type: "string" },
        prompt: { type: "string" },
        recipeId: { type: "string" },
        sourceAssetIds: { type: "array", items: { type: "string" } },
        suggestedUses: {
          type: "array",
          items: { enum: assetSuggestedUses, type: "string" },
        },
        tags: { type: "array", items: { type: "string" } },
        title: { type: "string" },
        transparentBackground: { type: "boolean" },
        userRequest: { type: "string" },
      },
      required: ["userRequest", "generatedFilePath"],
      additionalProperties: false,
    },
  },
  {
    name: "registerGeneratedProjectAssets",
    description:
      "Register multiple already generated project asset unit images in one operation, copy them into assets/generated, and keep shared derivation metadata. Use this after Codex creates a batch or sheet with image_gen, splits it into individual PNG/JPG/WebP files inside the active project tmp/imagegen directory, and needs all units added as separate AI-derived project assets.",
    inputSchema: {
      type: "object",
      properties: {
        assetType: { enum: assetTypes, type: "string" },
        description: { type: "string" },
        generatedFilePaths: {
          type: "array",
          items: { type: "string" },
          minItems: 1,
          maxItems: 20,
        },
        model: { type: "string" },
        outputCapability: { enum: assetCapabilities, type: "string" },
        projectId: { type: "string" },
        prompt: { type: "string" },
        recipeId: { type: "string" },
        sourceAssetIds: { type: "array", items: { type: "string" } },
        suggestedUses: {
          type: "array",
          items: { enum: assetSuggestedUses, type: "string" },
        },
        tags: { type: "array", items: { type: "string" } },
        title: { type: "string" },
        transparentBackground: { type: "boolean" },
        userRequest: { type: "string" },
      },
      required: ["userRequest", "generatedFilePaths"],
      additionalProperties: false,
    },
  },
  {
    name: "registerGeneratedAssetVariant",
    description:
      "Register an already generated PNG as a derived project asset, copy it into assets/generated, and optionally bind it into a target mechanism slot. Use this after Codex creates the image with the image_gen tool and saves the final PNG inside the active project tmp/imagegen directory.",
    inputSchema: {
      type: "object",
      properties: {
        generatedFilePath: { type: "string" },
        model: { type: "string" },
        projectId: { type: "string" },
        prompt: { type: "string" },
        recipeId: { type: "string" },
        sourceAssetId: { type: "string" },
        target: {
          type: "object",
          properties: {
            pageId: { type: "string" },
            slotId: { type: "string" },
          },
          required: ["pageId", "slotId"],
          additionalProperties: false,
        },
      },
      required: ["sourceAssetId", "recipeId", "generatedFilePath"],
      additionalProperties: false,
    },
  },
  {
    name: "renderPagesForReview",
    description:
      "Render real Nepal Studio page previews in Electron and return local PNG paths, dimensions, visible text, and warnings. Pass interactionState='activated' to render supported mechanisms after their reveal/open/draw interaction.",
    inputSchema: {
      type: "object",
      properties: {
        includeThumbnail: { type: "boolean" },
        interactionState: {
          type: "string",
          enum: ["default", "activated"],
        },
        pageIds: { type: "array", items: { type: "string" } },
        projectId: { type: "string" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "getSelectedPageVisibleText",
    description:
      "Return visible text from the selected page's real rendered Electron preview.",
    inputSchema: {
      type: "object",
      properties: {
        pageId: { type: "string" },
        projectId: { type: "string" },
      },
      additionalProperties: false,
    },
  },
];

let inputBuffer = Buffer.alloc(0);
let draining = false;
let outputMode = "content-length";

process.stdin.on("data", (chunk) => {
  inputBuffer = Buffer.concat([inputBuffer, Buffer.from(chunk)]);
  scheduleDrain();
});

process.stdin.on("end", () => {
  process.exit(0);
});

async function drainMessages() {
  try {
    while (true) {
      const parsed = readNextMessage();

      if (!parsed) {
        return;
      }

      await handleMessage(parsed);
    }
  } finally {
    draining = false;

    if (hasCompleteMessage()) {
      scheduleDrain();
    }
  }
}

function scheduleDrain() {
  if (draining || !hasCompleteMessage()) {
    return;
  }

  draining = true;
  setImmediate(() => {
    void drainMessages();
  });
}

function hasCompleteMessage() {
  if (isJsonLineMessageStart()) {
    return inputBuffer.indexOf("\n") !== -1;
  }

  const boundary = findHeaderBoundary();

  if (!boundary) {
    return false;
  }

  const { bodyStart, headerEnd } = boundary;
  const headerText = inputBuffer.subarray(0, headerEnd).toString("ascii");
  const contentLength = readContentLength(headerText);

  return inputBuffer.length >= bodyStart + contentLength;
}

function readNextMessage() {
  if (isJsonLineMessageStart()) {
    const lineEnd = inputBuffer.indexOf("\n");

    if (lineEnd === -1) {
      return null;
    }

    const line = inputBuffer.subarray(0, lineEnd).toString("utf8").trim();

    inputBuffer = inputBuffer.subarray(lineEnd + 1);
    outputMode = "json-line";

    if (!line) {
      return readNextMessage();
    }

    return JSON.parse(line);
  }

  const boundary = findHeaderBoundary();

  if (!boundary) {
    return null;
  }

  const { bodyStart, headerEnd } = boundary;
  const headerText = inputBuffer.subarray(0, headerEnd).toString("ascii");
  const contentLength = readContentLength(headerText);
  const bodyEnd = bodyStart + contentLength;

  if (inputBuffer.length < bodyEnd) {
    return null;
  }

  const body = inputBuffer.subarray(bodyStart, bodyEnd).toString("utf8");

  inputBuffer = inputBuffer.subarray(bodyEnd);
  outputMode = "content-length";
  return JSON.parse(body);
}

function isJsonLineMessageStart() {
  return inputBuffer[0] === 0x7b;
}

function findHeaderBoundary() {
  const crlfIndex = inputBuffer.indexOf("\r\n\r\n");

  if (crlfIndex !== -1) {
    return { bodyStart: crlfIndex + 4, headerEnd: crlfIndex };
  }

  const lfIndex = inputBuffer.indexOf("\n\n");

  if (lfIndex !== -1) {
    return { bodyStart: lfIndex + 2, headerEnd: lfIndex };
  }

  return null;
}

function readContentLength(headerText) {
  const match = /^Content-Length:\s*(\d+)$/imu.exec(headerText);

  if (!match) {
    throw new Error("Missing MCP Content-Length header.");
  }

  return Number(match[1]);
}

async function handleMessage(message) {
  if (!message || typeof message !== "object" || Array.isArray(message)) {
    return;
  }

  const { id, method, params } = message;

  if (id === undefined || id === null) {
    return;
  }

  try {
    if (method === "initialize") {
      writeMessage({
        id,
        jsonrpc: "2.0",
        result: {
          capabilities: {
            tools: {},
          },
          protocolVersion: params?.protocolVersion ?? "2024-11-05",
          serverInfo,
        },
      });
      return;
    }

    if (method === "ping") {
      writeMessage({ id, jsonrpc: "2.0", result: {} });
      return;
    }

    if (method === "tools/list") {
      writeMessage({
        id,
        jsonrpc: "2.0",
        result: { tools },
      });
      return;
    }

    if (method === "tools/call") {
      const result = await handleToolCall(params);

      writeMessage({
        id,
        jsonrpc: "2.0",
        result,
      });
      return;
    }

    writeMessage({
      error: {
        code: -32601,
        message: `Unknown MCP method: ${method}`,
      },
      id,
      jsonrpc: "2.0",
    });
  } catch (error) {
    writeMessage({
      error: {
        code: -32000,
        message: error instanceof Error ? error.message : "MCP bridge failed.",
      },
      id,
      jsonrpc: "2.0",
    });
  }
}

async function handleToolCall(params) {
  if (!params || typeof params !== "object" || Array.isArray(params)) {
    throw new Error("tools/call params must be an object.");
  }

  const toolName = params.name;

  if (typeof toolName !== "string" || !toolName) {
    throw new Error("tools/call requires a tool name.");
  }

  const result = await callNepalAppTool(toolName, params.arguments ?? {});

  return {
    content: [
      {
        text: JSON.stringify(result, null, 2),
        type: "text",
      },
    ],
    structuredContent: result,
  };
}

function writeMessage(message) {
  const content = Buffer.from(JSON.stringify(message), "utf8");

  if (outputMode === "json-line") {
    process.stdout.write(`${content.toString("utf8")}\n`);
    return;
  }

  process.stdout.write(`Content-Length: ${content.byteLength}\r\n\r\n`);
  process.stdout.write(content);
}

function callNepalAppTool(toolName, args) {
  const baseUrl = process.env.NEPAL_APP_TOOLS_URL;
  const token = process.env.NEPAL_APP_TOOLS_TOKEN;

  if (!baseUrl || !token) {
    throw new Error("Nepal app tools MCP bridge is missing URL or token.");
  }

  const url = new URL(`/tools/${encodeURIComponent(toolName)}`, baseUrl);
  const body = Buffer.from(JSON.stringify(args ?? {}), "utf8");
  const transport = url.protocol === "https:" ? https : http;

  return new Promise((resolve, reject) => {
    const request = transport.request(
      url,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Length": body.byteLength,
          "Content-Type": "application/json",
        },
        method: "POST",
      },
      (response) => {
        const chunks = [];

        response.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
        response.on("error", reject);
        response.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          const payload = text ? JSON.parse(text) : {};

          if ((response.statusCode ?? 500) >= 400 || payload.error) {
            reject(new Error(payload.error ?? `HTTP ${response.statusCode}`));
            return;
          }

          resolve(payload.result);
        });
      }
    );

    request.on("error", reject);
    request.write(body);
    request.end();
  });
}
