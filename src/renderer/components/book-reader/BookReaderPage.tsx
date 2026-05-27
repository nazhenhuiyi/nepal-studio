import { MechanismPreview } from "@/components/mechanisms/MechanismPreview";
import {
  MECHANISM_CANVAS_HEIGHT,
  MECHANISM_CANVAS_WIDTH,
} from "@/components/mechanisms/MechanismCanvasFrame";
import {
  getCanvasPaperPreset,
  resolveCanvasPaperPreset,
} from "@/components/mechanisms/canvas-paper";
import paperSurfaceStyles from "@/components/paper/PaperSurface.module.css";
import { cn } from "@/lib/utils";
import type { CSSProperties, KeyboardEvent, ReactNode } from "react";
import type { NepalProjectDocument } from "@shared/types";
import type { BookBodyPage, BookCoverModel } from "./book-reader-model";

type BookReaderPageProps = {
  bodyPage: BookBodyPage;
  className?: string;
  document: NepalProjectDocument;
  projectRootPath?: string;
};

export function BookReaderPage({
  bodyPage,
  className,
  document,
  projectRootPath,
}: BookReaderPageProps) {
  return (
    <BookReaderPageShell className={className}>
      <MechanismPreview
        assets={document.assets}
        canvasMode="preview"
        canvasOuterClassName="w-[720px]"
        page={bodyPage.page}
        paperPreset={resolveCanvasPaperPreset(bodyPage.page, document)}
        projectRootPath={projectRootPath}
      />
    </BookReaderPageShell>
  );
}

type BookReaderCoverProps = {
  cover: BookCoverModel;
  document: NepalProjectDocument;
  interactive?: boolean;
  onOpen: () => void;
  projectRootPath?: string;
};

export function BookReaderClosedCover({
  cover,
  document,
  interactive = true,
  onOpen,
  projectRootPath,
}: BookReaderCoverProps) {
  const interactiveProps = interactive
    ? {
        "aria-label": "打开记忆书",
        onClick: onOpen,
        onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onOpen();
          }
        },
        role: "button" as const,
        tabIndex: 0,
      }
    : {
        "aria-label": cover.title || "记忆书封面",
      };

  return (
    <div
      className="book-reader-closed-book"
      {...interactiveProps}
    >
      <div className="book-reader-closed-book__spine" aria-hidden="true" />
      {cover.kind === "project" ? (
        <MechanismPreview
          assets={document.assets}
          canvasMode="preview"
          canvasOuterClassName="w-[720px]"
          page={cover.page}
          paperPreset={resolveCanvasPaperPreset(cover.page, document)}
          projectRootPath={projectRootPath}
        />
      ) : (
        <GeneratedCover title={cover.title} document={document} />
      )}
    </div>
  );
}

export function InsideCoverPage({ document }: { document: NepalProjectDocument }) {
  const paperPreset = getCanvasPaperPreset(document.theme?.paperPresetId);

  return (
    <BookReaderPageShell
      className="book-reader-inside-cover"
      style={paperPreset.variables}
    >
      <div aria-hidden="true" className="book-reader-endpaper" />
    </BookReaderPageShell>
  );
}

export function BlankReaderPage({
  document,
  empty,
}: {
  document: NepalProjectDocument;
  empty?: boolean;
}) {
  const paperPreset = getCanvasPaperPreset(document.theme?.paperPresetId);

  return (
    <BookReaderPageShell
      className={cn(
        "book-reader-blank-page",
        paperSurfaceStyles["paper-surface"]
      )}
      style={paperPreset.variables}
    >
      {empty ? (
        <p className="book-reader-empty-copy">还没有正文页</p>
      ) : null}
    </BookReaderPageShell>
  );
}

type BookReaderPageShellProps = {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
};

export function BookReaderPageShell({
  children,
  className,
  style,
}: BookReaderPageShellProps) {
  return (
    <div
      className={cn("book-reader-page", className)}
      style={{
        height: MECHANISM_CANVAS_HEIGHT,
        width: MECHANISM_CANVAS_WIDTH,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

function GeneratedCover({
  document,
  title,
}: {
  document: NepalProjectDocument;
  title: string;
}) {
  const paperPreset = getCanvasPaperPreset(document.theme?.paperPresetId);

  return (
    <BookReaderPageShell
      className="book-reader-generated-cover"
      style={paperPreset.variables}
    >
      <div className="book-reader-generated-cover__plate">
        <p className="book-reader-generated-cover__eyebrow">Memory Book</p>
        <h2>{title}</h2>
        <p>打开这本手作记忆书</p>
      </div>
    </BookReaderPageShell>
  );
}
