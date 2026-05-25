import { execFile as execFileCallback } from "node:child_process";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";

const now = "2026-05-25T00:00:00.000Z";
const execFile = promisify(execFileCallback);

describe("agent eval summary script", () => {
  it("summarizes tool trace, project structure, hard gates, and quality signals", async () => {
    const fixture = await createEvalFixture();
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
      qualitySignals: {
        assetDescriptionLeakCandidates: Array<{ assetId: string; pageId: string }>;
        reviewPngCount: number;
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
        usedMechanismCatalog: boolean;
        usedSnapshot: boolean;
        validatedDraft: boolean;
      };
    };

    expect(summary.toolTrace).toMatchObject({
      appliedDraftViaTool: true,
      renderedReview: true,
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
});

async function createEvalFixture() {
  const root = await mkdtemp(path.join(os.tmpdir(), "nepal-agent-eval-"));
  const projectDirectory = path.join(root, "project-1");
  const sessionPath = path.join(root, "session.jsonl");
  const description =
    "出镜者在色彩鲜明的主题园区布景前举起手，背景有游戏风格的山体、树和道具。";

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
    path.join(projectDirectory, "project.json"),
    `${JSON.stringify(
      {
        schemaVersion: 1,
        project: {
          id: "project-1",
          title: field("Eval Project"),
        },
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
    functionCall("validateBookSemantic", "tool-3"),
    functionCall("applyPageDraft", "tool-4"),
    functionCall("renderPagesForReview", "tool-5"),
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
          reply: "已完成，页面 ready。",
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

function functionCall(name: string, callId: string) {
  return {
    type: "response_item",
    payload: {
      type: "function_call",
      call_id: callId,
      name,
      arguments: "{}",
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
