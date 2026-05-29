import { useEffect, useMemo, useRef, useState } from "react";
import { MechanismPreview } from "@/components/mechanisms/preview/MechanismPreview";
import { resolveCanvasPaperPreset } from "@/components/mechanisms/canvas/canvas-paper";
import { fieldText } from "@/components/mechanisms/data/mechanism-data";
import type { NepalProjectDocument, Page } from "@shared/types";

type ReviewState =
  | {
      document: NepalProjectDocument;
      page: Page;
      status: "ready";
    }
  | {
      message: string;
      status: "error" | "loading";
    };

type ReviewRuntimeResult = {
  interactionState: ReviewInteractionState;
  pageId: string;
  pageTitle: string;
  size: {
    height: number;
    width: number;
  };
  visibleText: string[];
};

type ReviewInteractionState = "activated" | "default";

declare global {
  interface Window {
    __NEPAL_REVIEW_ERROR__?: string;
    __NEPAL_REVIEW_READY__?: boolean;
    __NEPAL_REVIEW_RESULT__?: ReviewRuntimeResult;
  }
}

export function ReviewPage() {
  const reviewRootRef = useRef<HTMLDivElement>(null);
  const params = useMemo(
    () => new URLSearchParams(window.location.search),
    []
  );
  const projectId = params.get("projectId")?.trim() ?? "";
  const pageId = params.get("pageId")?.trim() ?? "";
  const projectPath = params.get("projectPath")?.trim() ?? "";
  const interactionState = reviewInteractionStateFromParams(params);
  const [state, setState] = useState<ReviewState>({
    message: "",
    status: "loading",
  });

  useEffect(() => {
    window.__NEPAL_REVIEW_ERROR__ = undefined;
    window.__NEPAL_REVIEW_READY__ = false;
    window.__NEPAL_REVIEW_RESULT__ = undefined;
  }, [interactionState, pageId, projectId]);

  useEffect(() => {
    let cancelled = false;

    async function loadReviewDocument() {
      if (!projectId || !pageId) {
        setState({
          message: "Review mode requires projectId and pageId.",
          status: "error",
        });
        return;
      }

      try {
        const document = await window.nepal.readProject(projectId);
        const page = document.pages.find((candidate) => candidate.id === pageId);

        if (!page) {
          throw new Error(`Page not found: ${pageId}`);
        }

        if (!cancelled) {
          setState({
            document,
            page,
            status: "ready",
          });
        }
      } catch (error) {
        if (!cancelled) {
          setState({
            message:
              error instanceof Error
                ? error.message
                : "Failed to load review page.",
            status: "error",
          });
        }
      }
    }

    void loadReviewDocument();

    return () => {
      cancelled = true;
    };
  }, [pageId, projectId]);

  useEffect(() => {
    if (state.status !== "ready") {
      if (state.status === "error") {
        window.__NEPAL_REVIEW_ERROR__ =
          state.message || "Review renderer failed to load the page.";
        window.__NEPAL_REVIEW_READY__ = true;
        window.__NEPAL_REVIEW_RESULT__ = undefined;
      }

      return;
    }

    let cancelled = false;

    const readyState = state;

    async function markReviewReady() {
      await waitForStableReviewFrame(reviewRootRef.current);

      if (cancelled) {
        return;
      }

      window.__NEPAL_REVIEW_ERROR__ = undefined;
      window.__NEPAL_REVIEW_RESULT__ = {
        pageId: readyState.page.id,
        interactionState,
        pageTitle: fieldText(readyState.page.title) || readyState.page.id,
        size: readCanvasSize(reviewRootRef.current),
        visibleText: collectVisibleText(reviewRootRef.current),
      };
      window.__NEPAL_REVIEW_READY__ = true;
    }

    void markReviewReady();

    return () => {
      cancelled = true;
    };
  }, [interactionState, pageId, state]);

  if (state.status === "loading") {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f7f1e6] text-sm text-stone-600">
        Loading review
      </main>
    );
  }

  if (state.status === "error") {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f7f1e6] text-sm text-red-900">
        {state.message}
      </main>
    );
  }

  const readyState = state.status === "ready" ? state : null;

  if (!readyState) {
    return null;
  }

  return (
    <main
      ref={reviewRootRef}
      className="grid min-h-screen w-screen place-items-center bg-[#f7f1e6] p-8"
      data-nepal-review-root
    >
      <div className="w-[720px]" data-nepal-review-canvas>
        <MechanismPreview
          assets={readyState.document.assets}
          canvasMode="preview"
          interactionState={interactionState}
          page={readyState.page}
          paperPreset={resolveCanvasPaperPreset(
            readyState.page,
            readyState.document
          )}
          projectRootPath={projectPath}
        />
      </div>
    </main>
  );
}

function reviewInteractionStateFromParams(
  params: URLSearchParams
): ReviewInteractionState {
  return params.get("interactionState") === "activated"
    ? "activated"
    : "default";
}

async function waitForStableReviewFrame(root: HTMLElement | null) {
  await nextAnimationFrame();
  await nextAnimationFrame();

  if (!root) {
    return;
  }

  const imageLoads = [...root.querySelectorAll("img")]
    .filter((image) => !image.complete)
    .map(
      (image) =>
        new Promise<void>((resolve) => {
          image.addEventListener("load", () => resolve(), { once: true });
          image.addEventListener("error", () => resolve(), { once: true });
        })
    );

  if (imageLoads.length > 0) {
    await Promise.race([Promise.all(imageLoads), sleep(3_000)]);
  }

  await sleep(150);
}

function nextAnimationFrame() {
  return new Promise<void>((resolve) => {
    window.requestAnimationFrame(() => resolve());
  });
}

function collectVisibleText(root: HTMLElement | null) {
  const text = root?.innerText ?? "";

  return text
    .split(/\n+/u)
    .map((line) => line.trim())
    .filter(Boolean);
}

function readCanvasSize(root: HTMLElement | null) {
  const canvas = root?.querySelector("[data-nepal-review-canvas]");
  const rect = canvas?.getBoundingClientRect();

  return {
    height: Math.round(rect?.height ?? 0),
    width: Math.round(rect?.width ?? 0),
  };
}

function sleep(milliseconds: number) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, milliseconds);
  });
}
