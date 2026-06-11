import { mkdir, readFile, symlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import { PUBLISHED_BOOK_PAYLOAD_ELEMENT_ID } from "@shared/data/published-book";
import {
  createPublishedIndexHtml,
  publishProjectPackage,
} from "@main/project/publish-project";
import type {
  Asset,
  NepalProjectDocument,
  PublishedBookPayload,
} from "@shared/types";
import { field } from "../helpers/project-data";
import { createTempDirectory } from "../helpers/temp";

const now = new Date("2026-05-28T00:00:00.000Z");

describe("publish project package", () => {
  it("escapes embedded payload JSON inside the published HTML", () => {
    const html = createPublishedIndexHtml(
      "<!doctype html><html><head><title>Nepal Studio</title><script type=\"module\" crossorigin src=\"./assets/index.js\"></script></head><body><div id=\"root\"></div></body></html>",
      {
        schemaVersion: 1,
        document: createDocument([]),
        exportedAt: now.toISOString(),
        projectTitle: "</script><img src=x onerror=alert(1)>",
      }
    );

    expect(html).toContain("\\u003c/script\\u003e");
    expect(html).not.toContain("</script><img");
    expect(html).not.toContain("type=\"module\"");
    expect(html).not.toContain("crossorigin");
    expect(html).toContain("<script defer");
    expect(html).toContain(
      "<title>&lt;/script&gt;&lt;img src=x onerror=alert(1)&gt;</title>"
    );
  });

  it("copies and rewrites relative, absolute, file, and nepal-local project asset paths", async () => {
    const fixture = await createPublishFixture();
    const relativeSource = await writeProjectAsset(
      fixture.projectDirectory,
      "assets/original/relative.jpg",
      "relative"
    );
    const absoluteSource = await writeProjectAsset(
      fixture.projectDirectory,
      "assets/original/absolute.png",
      "absolute"
    );
    const fileUrlSource = await writeProjectAsset(
      fixture.projectDirectory,
      "assets/original/file-url.webp",
      "file-url"
    );
    const nepalLocalSource = await writeProjectAsset(
      fixture.projectDirectory,
      "assets/original/nepal-local.gif",
      "nepal-local"
    );
    const document = createDocument([
      createAsset("asset-relative", "assets/original/relative.jpg", "image/jpeg"),
      createAsset("asset-absolute", absoluteSource, "image/png"),
      createAsset("asset-file", pathToFileURL(fileUrlSource).href, "image/webp"),
      createAsset(
        "asset-nepal-local",
        `nepal-local://asset?path=${encodeURIComponent(nepalLocalSource)}`,
        "image/gif"
      ),
    ]);

    const result = await publishProjectPackage({
      input: {
        document,
        projectId: "project-1",
        projectTitle: "发布测试",
      },
      outputPath: fixture.outputDirectory,
      projectDirectory: fixture.projectDirectory,
      rendererDistPath: fixture.rendererDistDirectory,
      now,
    });
    const html = await readFile(result.indexPath, "utf8");
    const payload = extractPublishedPayload(html);
    const exportedPaths = payload.document.assets.map(
      (asset) => asset.file?.path
    );

    expect(result.warnings).toEqual([]);
    expect(exportedPaths).toHaveLength(4);
    expect(exportedPaths.every((assetPath) => assetPath?.startsWith("project-assets/"))).toBe(true);
    expect(html).not.toContain(fixture.projectDirectory);
    expect(html).not.toContain(relativeSource);

    for (const exportedPath of exportedPaths) {
      if (!exportedPath) {
        throw new Error("Expected published asset path.");
      }

      expect(exportedPath).toMatch(/^project-assets\//);
      expect(
        await readFile(path.join(fixture.outputDirectory, exportedPath), "utf8")
      ).toMatch(/relative|absolute|file-url|nepal-local/u);
    }

    const css = await readFile(
      path.join(fixture.outputDirectory, "assets", "index-test.css"),
      "utf8"
    );

    expect(css).toContain("url(\"../textures/paper-fiber-mask.webp\")");

    const js = await readFile(
      path.join(fixture.outputDirectory, "assets", "index-test.js"),
      "utf8"
    );

    expect(js).not.toContain("import.meta.url");
    expect(js).toContain('new URL("./assets/index-test.js", document.baseURI).href');
  });

  it("omits missing and outside-project local paths without leaking absolute paths", async () => {
    const fixture = await createPublishFixture();
    const outsideFile = path.join(fixture.rootDirectory, "outside.jpg");
    const outsideSymlink = path.join(
      fixture.projectDirectory,
      "assets/original/outside-link.jpg"
    );

    await writeFile(outsideFile, "outside", "utf8");
    await mkdir(path.dirname(outsideSymlink), { recursive: true });
    await symlink(outsideFile, outsideSymlink);

    const result = await publishProjectPackage({
      input: {
        document: createDocument([
          createAsset("asset-outside", outsideFile, "image/jpeg"),
          createAsset(
            "asset-outside-link",
            "assets/original/outside-link.jpg",
            "image/jpeg"
          ),
          createAsset("asset-missing", "assets/original/missing.jpg", "image/jpeg"),
        ]),
        projectId: "project-1",
        projectTitle: "发布测试",
      },
      outputPath: fixture.outputDirectory,
      projectDirectory: fixture.projectDirectory,
      rendererDistPath: fixture.rendererDistDirectory,
      now,
    });
    const html = await readFile(result.indexPath, "utf8");
    const payload = extractPublishedPayload(html);

    expect(result.warnings).toHaveLength(3);
    expect(result.warnings.join("\n")).not.toContain(outsideFile);
    expect(html).not.toContain(outsideFile);
    expect(html).not.toContain("assets/original/outside-link.jpg");
    expect(html).not.toContain("assets/original/missing.jpg");
    expect(payload.document.assets.map((asset) => asset.file)).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });

  it("rejects non-empty output folders", async () => {
    const fixture = await createPublishFixture();

    await mkdir(fixture.outputDirectory, { recursive: true });
    await writeFile(path.join(fixture.outputDirectory, "existing.txt"), "busy");

    await expect(
      publishProjectPackage({
        input: {
          document: createDocument([]),
          projectId: "project-1",
          projectTitle: "发布测试",
        },
        outputPath: fixture.outputDirectory,
        projectDirectory: fixture.projectDirectory,
        rendererDistPath: fixture.rendererDistDirectory,
        now,
      })
    ).rejects.toThrow("发布目标文件夹必须为空。");
  });
});

async function createPublishFixture() {
  const rootDirectory = await createTempDirectory("nepal-publish-");
  const projectDirectory = path.join(rootDirectory, "project-1");
  const rendererDistDirectory = path.join(rootDirectory, "renderer");
  const outputDirectory = path.join(rootDirectory, "published");

  await mkdir(projectDirectory, { recursive: true });
  await mkdir(path.join(rendererDistDirectory, "assets"), { recursive: true });
  await mkdir(path.join(rendererDistDirectory, "textures"), { recursive: true });
  await writeFile(
    path.join(rendererDistDirectory, "index.html"),
    [
      "<!doctype html>",
      "<html lang=\"zh-CN\">",
      "<head>",
      "<title>Nepal Studio</title>",
      "<script type=\"module\" crossorigin src=\"./assets/index-test.js\"></script>",
      "<link rel=\"stylesheet\" crossorigin href=\"./assets/index-test.css\">",
      "</head>",
      "<body><div id=\"root\"></div></body>",
      "</html>",
    ].join("\n"),
    "utf8"
  );
  await writeFile(
    path.join(rendererDistDirectory, "assets", "index-test.js"),
    "const builtInAsset = new URL(\"built-in.png\", import.meta.url).href; console.log('reader', builtInAsset);",
    "utf8"
  );
  await writeFile(
    path.join(rendererDistDirectory, "assets", "index-test.css"),
    ".paper{background-image:url(\"/textures/paper-fiber-mask.webp\")}",
    "utf8"
  );
  await writeFile(
    path.join(rendererDistDirectory, "textures", "paper-fiber-mask.webp"),
    "texture",
    "utf8"
  );

  return {
    outputDirectory,
    projectDirectory,
    rendererDistDirectory,
    rootDirectory,
  };
}

async function writeProjectAsset(
  projectDirectory: string,
  relativePath: string,
  content: string
) {
  const absolutePath = path.join(projectDirectory, ...relativePath.split("/"));

  await mkdir(path.dirname(absolutePath), { recursive: true });
  await writeFile(absolutePath, content, "utf8");

  return absolutePath;
}

function extractPublishedPayload(html: string): PublishedBookPayload {
  const match = new RegExp(
    `<script id="${PUBLISHED_BOOK_PAYLOAD_ELEMENT_ID}" type="application/json">([\\s\\S]*?)</script>`,
    "u"
  ).exec(html);

  if (!match?.[1]) {
    throw new Error("Missing published payload.");
  }

  return JSON.parse(match[1]) as PublishedBookPayload;
}

function createDocument(assets: Asset[]): NepalProjectDocument {
  return {
    schemaVersion: 2,
    assets,
    createdAt: "2026-05-28T00:00:00.000Z",
    pages: [],
    theme: { paperPresetId: "warm" },
    updatedAt: "2026-05-28T00:00:00.000Z",
  };
}

function createAsset(id: string, filePath: string, mimeType: string): Asset {
  return {
    id,
    type: "photo",
    origin: "user",
    title: field(id),
    description: field(""),
    file: {
      path: filePath,
      mimeType,
    },
    people: field([]),
    tags: field([]),
    suggestedUses: field([]),
    createdAt: "2026-05-28T00:00:00.000Z",
    updatedAt: "2026-05-28T00:00:00.000Z",
  };
}
