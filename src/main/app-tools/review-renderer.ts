import { BrowserWindow, type NativeImage } from "electron";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readProjectDocument } from "../project/project-document-store";
import { assertInsideDirectory } from "../project/project-paths";
import { validateProjectDocument } from "@shared/validation/project-document";
import type { Field, Page } from "@shared/types";
import { collectReviewWarnings } from "./review-warnings";
import type {
  NepalAppToolsReadVisibleText,
  NepalAppToolsRenderPages,
  ReviewPageInteractionState,
  ReviewPageRenderResult,
} from "./nepal-app-tools";

type ReviewPageRuntimeResult = {
  interactionState?: ReviewPageInteractionState;
  pageId: string;
  pageTitle: string;
  size?: {
    height: number;
    width: number;
  };
  visibleText: string[];
};

type ReviewPageRuntimeState =
  | {
      result: ReviewPageRuntimeResult;
      status: "ready";
    }
  | {
      message: string;
      status: "error";
    }
  | {
      status: "pending";
    };

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const reviewNavigationTimeoutMs = 8_000;
const reviewReadyTimeoutMs = 12_000;
const reviewScriptTimeoutMs = 1_000;
const reviewThumbnailMaxDimension = 360;
const readReviewRuntimeStateScript = `
(() => ({
  error:
    typeof window.__NEPAL_REVIEW_ERROR__ === "string"
      ? window.__NEPAL_REVIEW_ERROR__
      : null,
  result:
    window.__NEPAL_REVIEW_READY__ === true
      ? window.__NEPAL_REVIEW_RESULT__
      : null,
}))()
`;

export const renderPagesForReviewInElectron: NepalAppToolsRenderPages = async (
  input
) => {
  const document = await readProjectDocument(input.dataDirectory, input.projectId);
  const validation = validateProjectDocument(input.projectId, document);
  const requestedPageIds = new Set(input.pageIds ?? []);
  const pages = document.pages
    .filter((page) =>
      requestedPageIds.size > 0 ? requestedPageIds.has(page.id) : true
    )
    .sort((a, b) => a.order - b.order);

  if (requestedPageIds.size > 0 && pages.length !== requestedPageIds.size) {
    const foundIds = new Set(pages.map((page) => page.id));
    const missingIds = [...requestedPageIds].filter((pageId) => !foundIds.has(pageId));

    throw new Error(`Review page not found: ${missingIds.join(", ")}`);
  }

  const reviewDirectory = path.join(
    input.projectDirectory,
    "runs",
    "reviews",
    input.turnId?.trim() || `manual-${Date.now()}`
  );

  assertInsideDirectory(reviewDirectory, input.projectDirectory);
  await mkdir(reviewDirectory, { recursive: true });

  const renderedPages: ReviewPageRenderResult[] = [];

  for (const page of pages) {
    const rendered = await renderSinglePageForReview({
      includeThumbnail: input.includeThumbnail === true,
      interactionState: input.interactionState ?? "default",
      page,
      projectDirectory: input.projectDirectory,
      projectId: input.projectId,
      reviewDirectory,
    });
    const pageValidation = validation.pageResults.find(
      (result) => result.pageId === page.id
    );

    renderedPages.push({
      ...rendered,
      warnings: [
        ...(pageValidation?.semanticWarnings ?? []),
        ...collectReviewWarnings(page, {
          interactionState: rendered.interactionState,
        }),
      ],
    });
  }

  return renderedPages;
};

export const readVisibleTextForReviewInElectron: NepalAppToolsReadVisibleText =
  async (input) => {
    const document = await readProjectDocument(input.dataDirectory, input.projectId);
    const page = document.pages.find((candidate) => candidate.id === input.pageId);

    if (!page) {
      throw new Error(`Review page not found: ${input.pageId}`);
    }

    const runtimeResult = await loadSinglePageRuntimeResult({
      pageId: page.id,
      projectDirectory: input.projectDirectory,
      projectId: input.projectId,
    });

    return {
      pageId: runtimeResult.pageId,
      visibleText: runtimeResult.visibleText,
    };
  };

async function renderSinglePageForReview({
  includeThumbnail,
  interactionState,
  page,
  projectDirectory,
  projectId,
  reviewDirectory,
}: {
  includeThumbnail: boolean;
  interactionState: ReviewPageInteractionState;
  page: Page;
  projectDirectory: string;
  projectId: string;
  reviewDirectory: string;
}): Promise<Omit<ReviewPageRenderResult, "warnings">> {
  const reviewWindow = createReviewWindow();

  try {
    await loadReviewPage(reviewWindow, {
      pageId: page.id,
      projectDirectory,
      projectId,
      interactionState,
    });
    const runtimeResult = await waitForReviewReady(reviewWindow);
    const image = await reviewWindow.webContents.capturePage();
    const stateFileSuffix = interactionState === "activated" ? ".activated" : "";
    const imagePath = path.join(
      reviewDirectory,
      `${safeFileName(page.id)}${stateFileSuffix}.png`
    );
    const thumbnailPath = includeThumbnail
      ? path.join(
          reviewDirectory,
          `${safeFileName(page.id)}${stateFileSuffix}.thumbnail.png`
        )
      : undefined;

    assertInsideDirectory(imagePath, reviewDirectory);
    await writeFile(imagePath, image.toPNG());

    if (thumbnailPath) {
      assertInsideDirectory(thumbnailPath, reviewDirectory);
      await writeFile(
        thumbnailPath,
        resizeReviewThumbnail(image.getSize(), image).toPNG()
      );
    }

    return {
      imagePath,
      interactionState: runtimeResult.interactionState ?? interactionState,
      pageId: page.id,
      pageTitle: runtimeResult.pageTitle || fieldText(page.title) || page.id,
      size: runtimeResult.size ?? image.getSize(),
      ...(thumbnailPath ? { thumbnailPath } : {}),
      visibleText: runtimeResult.visibleText,
    };
  } finally {
    reviewWindow.destroy();
  }
}

async function loadSinglePageRuntimeResult({
  pageId,
  projectDirectory,
  projectId,
  interactionState = "default",
}: {
  pageId: string;
  projectDirectory: string;
  projectId: string;
  interactionState?: ReviewPageInteractionState;
}) {
  const reviewWindow = createReviewWindow();

  try {
    await loadReviewPage(reviewWindow, {
      pageId,
      projectDirectory,
      projectId,
      interactionState,
    });

    return waitForReviewReady(reviewWindow);
  } finally {
    reviewWindow.destroy();
  }
}

function resizeReviewThumbnail(
  size: { height: number; width: number },
  image: NativeImage
) {
  const longEdge = Math.max(size.width, size.height);

  if (longEdge <= reviewThumbnailMaxDimension) {
    return image;
  }

  const scale = reviewThumbnailMaxDimension / longEdge;

  return image.resize({
    height: Math.max(1, Math.round(size.height * scale)),
    width: Math.max(1, Math.round(size.width * scale)),
  });
}

function createReviewWindow() {
  return new BrowserWindow({
    backgroundColor: "#f7f1e6",
    height: 1120,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: getPreloadPath(),
      sandbox: false,
    },
    width: 900,
  });
}

async function loadReviewPage(
  reviewWindow: BrowserWindow,
  {
    pageId,
    projectDirectory,
    projectId,
    interactionState,
  }: {
    pageId: string;
    projectDirectory: string;
    projectId: string;
    interactionState?: ReviewPageInteractionState;
  }
) {
  const query = {
    interactionState: interactionState ?? "default",
    pageId,
    projectId,
    projectPath: projectDirectory,
    review: "page",
  };

  if (process.env.VITE_DEV_SERVER_URL) {
    const url = new URL(process.env.VITE_DEV_SERVER_URL);

    for (const [key, value] of Object.entries(query)) {
      url.searchParams.set(key, value);
    }

    await withTimeout(
      reviewWindow.loadURL(url.toString()),
      reviewNavigationTimeoutMs,
      "Review renderer timed out while loading the review URL."
    );
    return;
  }

  await withTimeout(
    reviewWindow.loadFile(path.join(currentDir, "../../dist/renderer/index.html"), {
      query,
    }),
    reviewNavigationTimeoutMs,
    "Review renderer timed out while loading the review file."
  );
}

async function waitForReviewReady(reviewWindow: BrowserWindow) {
  const startedAt = Date.now();

  while (Date.now() - startedAt < reviewReadyTimeoutMs) {
    const runtimeState = await readReviewRuntimeState(reviewWindow);

    if (runtimeState.status === "ready") {
      return runtimeState.result;
    }

    if (runtimeState.status === "error") {
      throw new Error(`Review renderer failed: ${runtimeState.message}`);
    }

    await sleep(100);
  }

  throw new Error("Review renderer timed out before the page became ready.");
}

async function readReviewRuntimeState(
  reviewWindow: BrowserWindow
): Promise<ReviewPageRuntimeState> {
  try {
    const result = (await withTimeout(
      reviewWindow.webContents.executeJavaScript(
        readReviewRuntimeStateScript,
        true
      ),
      reviewScriptTimeoutMs,
      "Review renderer runtime state read timed out."
    )) as unknown;

    return normalizeReviewRuntimeState(result);
  } catch {
    return { status: "pending" };
  }
}

function normalizeReviewRuntimeState(value: unknown): ReviewPageRuntimeState {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { status: "pending" };
  }

  const record = value as Record<string, unknown>;

  if (typeof record.error === "string" && record.error.trim()) {
    return {
      message: record.error.trim(),
      status: "error",
    };
  }

  const result = normalizeReviewRuntimeResult(record.result);

  return result ? { result, status: "ready" } : { status: "pending" };
}

function normalizeReviewRuntimeResult(
  value: unknown
): ReviewPageRuntimeResult | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }

  const record = value as Record<string, unknown>;

  if (typeof record.pageId !== "string") {
    return null;
  }

  return {
    interactionState:
      record.interactionState === "activated" ? "activated" : "default",
    pageId: record.pageId,
    pageTitle: typeof record.pageTitle === "string" ? record.pageTitle : "",
    size: normalizeSize(record.size),
    visibleText: Array.isArray(record.visibleText)
      ? record.visibleText.filter((item): item is string => typeof item === "string")
      : [],
  };
}

function normalizeSize(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return undefined;
  }

  const record = value as Record<string, unknown>;
  const width = Number(record.width);
  const height = Number(record.height);

  if (!Number.isFinite(width) || !Number.isFinite(height)) {
    return undefined;
  }

  return { height, width };
}

function getPreloadPath() {
  return path.join(currentDir, "../preload/index.cjs");
}

function fieldText(field?: Field<string>) {
  return typeof field?.value === "string" ? field.value.trim() : "";
}

function safeFileName(value: string) {
  return value.replace(/[^a-z0-9_-]+/giu, "_").slice(0, 80) || "page";
}

function sleep(milliseconds: number) {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  message: string
): Promise<T> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error(message));
    }, timeoutMs);

    promise.then(
      (value) => {
        clearTimeout(timeout);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timeout);
        reject(error);
      }
    );
  });
}
