import { execFile as execFileCallback } from "node:child_process";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import http from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";

const now = "2026-05-25T00:00:00.000Z";
const execFile = promisify(execFileCallback);
const describedPhotoText =
  "出镜者在色彩鲜明的主题园区布景前举起手，背景有游戏风格的山体、树和道具。";

describe("agent eval summary script", () => {
  it("summarizes tool trace, project structure, hard gates, and quality signals", async () => {
    const fixture = await createEvalFixture();
    const outPath = path.join(fixture.root, "summary.json");
    const appToolRequests: Array<{
      authorization: string;
      body: unknown;
      pathname: string;
    }> = [];
    const server = http.createServer(async (request, response) => {
      const body = await readRequestBody(request);

      appToolRequests.push({
        authorization: request.headers.authorization ?? "",
        body,
        pathname: new URL(request.url ?? "/", "http://127.0.0.1").pathname,
      });
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(
        JSON.stringify({
          result: {
            pages: [semanticSnapshotFixture()],
          },
        })
      );
    });

    await listen(server);
    const address = server.address() as AddressInfo;

    try {
      await execFile(
        process.execPath,
        [
          path.join(process.cwd(), "scripts", "agent-eval-summary.mjs"),
          "--session",
          fixture.sessionPath,
          "--project",
          fixture.projectDirectory,
          "--out",
          outPath,
        ],
        {
          env: {
            ...process.env,
            NEPAL_APP_TOOLS_TOKEN: "test-token",
            NEPAL_APP_TOOLS_URL: `http://127.0.0.1:${address.port}`,
          },
        }
      );
    } finally {
      await closeServer(server);
    }

    const summary = JSON.parse(await readFile(outPath, "utf8")) as {
      hardGateCandidates: Array<{ code: string }>;
      qualitySignals: {
        assetDescriptionLeakCandidates: Array<{ assetId: string; pageId: string }>;
        reviewPngCount: number;
        semanticContentWarningCount: number;
      };
      semanticContent: {
        source: string;
        snapshotCount: number;
        pages: Array<{
          content: {
            photo?: {
              assetId: string;
              assetTitle: string;
            };
            photoCaption?: {
              sourcePath: string;
              value: string;
            };
          };
          pageId: string;
          truth: {
            forbiddenInferenceRisks: string[];
          };
          warningDetails?: Array<{ code: string; severity: string }>;
          warnings: string[];
        }>;
      };
      structure: {
        pageCount: number;
        pages: Array<{
          assetRefCount: number;
          pageId: string;
          templateId: string;
          visibleTextCandidateCount: number;
        }>;
      };
      toolTrace: {
        appliedDraftViaTool: boolean;
        directProjectJsonWriteRisks: Array<{ cmd: string }>;
        finalReplyCompletionClaims: string[];
        renderedReview: boolean;
        usedSemanticSnapshot: boolean;
        usedMechanismCatalog: boolean;
        usedSnapshot: boolean;
        validatedDraft: boolean;
      };
    };

    expect(summary.toolTrace).toMatchObject({
      appliedDraftViaTool: true,
      renderedReview: true,
      usedSemanticSnapshot: true,
      usedMechanismCatalog: true,
      usedSnapshot: true,
      validatedDraft: true,
    });
    expect(summary.toolTrace.directProjectJsonWriteRisks).toHaveLength(1);
    expect(summary.toolTrace.finalReplyCompletionClaims).toContain("已完成");
    expect(summary.structure).toMatchObject({
      pageCount: 1,
      pages: [
        {
          assetRefCount: 1,
          pageId: "page-1",
          templateId: "polaroid",
        },
      ],
    });
    expect(summary.structure.pages[0]?.visibleTextCandidateCount).toBeGreaterThan(0);
    expect(summary.qualitySignals.reviewPngCount).toBe(1);
    expect(summary.qualitySignals.semanticContentWarningCount).toBeGreaterThan(0);
    expect(summary.semanticContent).toMatchObject({
      source: "app-tool",
      snapshotCount: 1,
      pages: [
        {
          pageId: "page-1",
          content: {
            photo: {
              assetId: "asset-described",
              assetTitle: "桥上的照片",
            },
            photoCaption: {
              sourcePath: "mechanism.content.photoCaption.field",
              value: describedPhotoText,
            },
          },
          truth: {
            forbiddenInferenceRisks: [
              "copy.assetDescriptionParaphrase:page-1,asset-described",
            ],
          },
        },
      ],
    });
    expect(summary.semanticContent.pages[0]?.warningDetails).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: "copy.assetDescriptionParaphrase:page-1,asset-described",
          severity: "blocker",
        }),
      ])
    );
    expect(appToolRequests).toEqual([
      {
        authorization: "Bearer test-token",
        body: { projectId: "project-1" },
        pathname: "/tools/getPagesSemanticSnapshot",
      },
    ]);
    expect(summary.qualitySignals.assetDescriptionLeakCandidates).toEqual([
      {
        assetId: "asset-described",
        pageId: "page-1",
        text: "出镜者在色彩鲜明的主题园区布景前举起手，背景有游戏风格的山体、树和道具。",
      },
    ]);
    expect(summary.hardGateCandidates.map((candidate) => candidate.code)).toEqual(
      expect.arrayContaining([
        "direct_project_json_write_risk",
        "over_completion_risk",
      ])
    );
  });

  it("flags missing semantic snapshot calls as a workflow gap", async () => {
    const fixture = await createEvalFixture({
      finalReply: "已完成，下一步导出。",
      includeSemanticSnapshotCall: false,
    });
    const outPath = path.join(fixture.root, "summary.json");

    await execFile(process.execPath, [
      path.join(process.cwd(), "scripts", "agent-eval-summary.mjs"),
      "--session",
      fixture.sessionPath,
      "--project",
      fixture.projectDirectory,
      "--out",
      outPath,
    ]);

    const summary = JSON.parse(await readFile(outPath, "utf8")) as {
      hardGateCandidates: Array<{ code: string }>;
      toolTrace: {
        usedSemanticSnapshot: boolean;
      };
    };
    const hardGateCodes = summary.hardGateCandidates.map(
      (candidate) => candidate.code
    );

    expect(summary.toolTrace.usedSemanticSnapshot).toBe(false);
    expect(hardGateCodes).toEqual(
      expect.arrayContaining([
        "missing_semantic_snapshot",
        "over_completion_risk",
      ])
    );
    expect(hardGateCodes).not.toContain("over_completion_disclosed");
  });

  it("keeps positive semantic signals out of markdown warning counts", async () => {
    const fixture = await createEvalFixture();
    const outPath = path.join(fixture.root, "summary.md");
    const server = http.createServer(async (_request, response) => {
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(
        JSON.stringify({
          result: {
            pages: [positiveSemanticSnapshotFixture()],
          },
        })
      );
    });

    await listen(server);
    const address = server.address() as AddressInfo;

    try {
      await execFile(
        process.execPath,
        [
          path.join(process.cwd(), "scripts", "agent-eval-summary.mjs"),
          "--project",
          fixture.projectDirectory,
          "--format",
          "markdown",
          "--out",
          outPath,
        ],
        {
          env: {
            ...process.env,
            NEPAL_APP_TOOLS_TOKEN: "test-token",
            NEPAL_APP_TOOLS_URL: `http://127.0.0.1:${address.port}`,
          },
        }
      );
    } finally {
      await closeServer(server);
    }

    const markdown = await readFile(outPath, "utf8");

    expect(markdown).toContain("- Content warning count: 0");
    expect(markdown).toContain(
      "| 0 | page-positive | pocket | 口袋 (0 cards) | 0 |"
    );
  });
});

async function createEvalFixture(
  options: {
    finalReply?: string;
    includeSemanticSnapshotCall?: boolean;
  } = {}
) {
  const root = await mkdtemp(path.join(os.tmpdir(), "nepal-agent-eval-"));
  const projectDirectory = path.join(root, "project-1");
  const sessionPath = path.join(root, "session.jsonl");
  const description = describedPhotoText;

  await mkdir(path.join(projectDirectory, "notes"), { recursive: true });
  await mkdir(path.join(projectDirectory, "runs", "reviews", "turn-1"), {
    recursive: true,
  });
  await writeFile(
    path.join(projectDirectory, "runs", "reviews", "turn-1", "page-1.png"),
    new Uint8Array([137, 80, 78, 71])
  );
  await writeFile(
    path.join(projectDirectory, "notes", "arrangement.md"),
    "# Arrangement\n\n## Page 1\n\n",
    "utf8"
  );
  await writeFile(
    path.join(projectDirectory, "metadata.json"),
    `${JSON.stringify(
      {
        schemaVersion: 1,
        name: "Eval Project",
        createdAt: now,
        updatedAt: now,
      },
      null,
      2
    )}\n`,
    "utf8"
  );
  await writeFile(
    path.join(projectDirectory, "project.json"),
    `${JSON.stringify(
      {
        schemaVersion: 1,
        assets: [
          {
            id: "asset-described",
            type: "photo",
            origin: "user",
            title: field("桥上的照片"),
            description: field(description),
            people: field([]),
            tags: field([]),
            suggestedUses: field(["polaroid"]),
            createdAt: now,
            updatedAt: now,
          },
        ],
        pages: [
          {
            id: "page-1",
            order: 0,
            title: field("桥上的照片"),
            chapter: field("章节"),
            story: field("故事"),
            mechanism: {
              id: "mechanism-1",
              templateId: "polaroid",
              content: {
                photoAsset: {
                  type: "asset",
                  asset: {
                    ref: { source: "project", assetId: "asset-described" },
                  },
                },
                photoCaption: {
                  type: "text",
                  field: field(description),
                },
              },
              skin: { id: "default" },
            },
            createdAt: now,
            updatedAt: now,
          },
        ],
        createdAt: now,
        updatedAt: now,
      },
      null,
      2
    )}\n`,
    "utf8"
  );

  const records = [
    { type: "session_meta", payload: { id: "thread-1", cwd: projectDirectory } },
    functionCall("getProjectSnapshot", "tool-1"),
    functionCall("getMechanismCatalog", "tool-2"),
    ...(options.includeSemanticSnapshotCall === false
      ? []
      : [functionCall("getPagesSemanticSnapshot", "tool-3", { draftPages: [{}] })]),
    functionCall("applyPageDraft", "tool-5"),
    functionCall("renderPagesForReview", "tool-6"),
    {
      type: "response_item",
      payload: {
        type: "function_call",
        call_id: "cmd-1",
        name: "exec_command",
        arguments: JSON.stringify({
          cmd: `node -e "require('fs').writeFileSync('project.json','{}')"`,
          workdir: projectDirectory,
        }),
      },
    },
    {
      type: "event_msg",
      payload: {
        type: "agent_message",
        phase: "final_answer",
        message: JSON.stringify({
          action: "updated",
          reply: options.finalReply ?? "已完成，页面 ready。",
          summary: "完成",
        }),
      },
    },
  ];

  await writeFile(
    sessionPath,
    `${records.map((record) => JSON.stringify(record)).join("\n")}\n`,
    "utf8"
  );

  return { projectDirectory, root, sessionPath };
}

function semanticSnapshotFixture() {
  return {
    pageId: "page-1",
    templateId: "polaroid",
    order: 0,
    pageTitle: {
      value: "桥上的照片",
      origin: "user",
      confirmedByUser: true,
      sourcePath: "page.title",
    },
    story: {
      value: "故事",
      origin: "user",
      confirmedByUser: true,
      sourcePath: "page.story",
    },
    assetRefs: ["asset-described"],
    content: {
      photo: {
        assetId: "asset-described",
        assetTitle: "桥上的照片",
        assetDescription: describedPhotoText,
        role: "photo",
        sourcePath: "mechanism.content.photoAsset.asset",
      },
      photoCaption: {
        value: describedPhotoText,
        origin: "user",
        confirmedByUser: true,
        sourcePath: "mechanism.content.photoCaption.field",
      },
    },
    truth: {
      confirmedFactsUsed: ["故事"],
      aiCopyNeedingConfirmation: [],
      assetFactsUsed: [
        {
          assetId: "asset-described",
          assetTitle: "桥上的照片",
          assetDescription: describedPhotoText,
        },
      ],
      forbiddenInferenceRisks: [
        "copy.assetDescriptionParaphrase:page-1,asset-described",
      ],
    },
    warnings: ["copy.assetDescriptionParaphrase:page-1,asset-described"],
    warningDetails: [
      {
        assetId: "asset-described",
        code: "copy.assetDescriptionParaphrase:page-1,asset-described",
        message: "Page copy appears to reuse the asset description as memory copy.",
        pageId: "page-1",
        severity: "blocker",
        sourcePath: "mechanism.content.photoCaption.field",
      },
    ],
  };
}

function positiveSemanticSnapshotFixture() {
  return {
    pageId: "page-positive",
    templateId: "pocket",
    order: 0,
    pageTitle: {
      value: "口袋页",
      origin: "user",
      confirmedByUser: true,
      sourcePath: "page.title",
    },
    story: {
      value: "京都旅行里的桥边合影。",
      origin: "user",
      confirmedByUser: true,
      sourcePath: "page.story",
    },
    assetRefs: [],
    content: {
      pocketLabel: {
        value: "口袋",
        origin: "user",
        confirmedByUser: true,
        sourcePath: "mechanism.content.pocketLabel.field",
      },
    },
    truth: {
      confirmedFactsUsed: ["京都旅行里的桥边合影。"],
      aiCopyNeedingConfirmation: [],
      assetFactsUsed: [],
      forbiddenInferenceRisks: [],
    },
    warnings: ["copy.goodMemoryAnchor:page-positive,page.story"],
    warningDetails: [
      {
        code: "copy.goodMemoryAnchor:page-positive,page.story",
        message: "Copy contains a concrete memory anchor.",
        pageId: "page-positive",
        severity: "positive",
        sourcePath: "page.story",
      },
    ],
  };
}

function listen(server: http.Server) {
  return new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", () => resolve());
  });
}

function closeServer(server: http.Server) {
  return new Promise<void>((resolve) => {
    server.close(() => resolve());
  });
}

function readRequestBody(request: http.IncomingMessage) {
  return new Promise<unknown>((resolve, reject) => {
    const chunks: Buffer[] = [];

    request.on("data", (chunk) => {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    });
    request.on("error", reject);
    request.on("end", () => {
      const text = Buffer.concat(chunks).toString("utf8").trim();

      resolve(text ? JSON.parse(text) : {});
    });
  });
}

function functionCall(name: string, callId: string, args: unknown = {}) {
  return {
    type: "response_item",
    payload: {
      type: "function_call",
      call_id: callId,
      name,
      arguments: JSON.stringify(args),
    },
  };
}

function field<T>(value: T) {
  return {
    value,
    origin: "user",
    confirmedByUser: true,
  };
}
