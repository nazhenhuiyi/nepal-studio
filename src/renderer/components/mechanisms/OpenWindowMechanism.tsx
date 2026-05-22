import { useState, type KeyboardEvent, type ReactNode } from "react";
import { motion } from "motion/react";
import {
  hasMechanismSlotDoodle,
  hasPageFieldDoodle,
} from "@/components/doodles/doodle-utils";
import { PageDecorationLayer } from "@/components/decorations/PageDecorationLayer";
import { cn } from "@/lib/utils";
import type { PageTextBinding } from "@shared/types";
import {
  MECHANISM_CANVAS_HEIGHT,
  MECHANISM_CANVAS_WIDTH,
  MechanismCanvasFrame,
} from "./MechanismCanvasFrame";
import type { MechanismRendererProps } from "./MechanismPreview";
import { PageCanvasEditLayer } from "./PageCanvasEditLayer";
import {
  PageTextLayer,
  type PageTextLayerNode,
} from "./PageTextLayer";
import {
  assetImageSource,
  fieldText,
  resolvedMechanismSlots,
  slotAsset,
  slotAssetSource,
  slotText,
} from "./mechanism-data";
import {
  defaultPageTextPlacement,
  resolvePageTextPlacement,
  resolvePageTextStyle,
} from "./page-layout";

type DoorGeometry = {
  height: number;
  left: number;
  top: number;
  width: number;
};

const openProgress = 1;
const closedProgress = 0;
const photoFrame = {
  height: 354,
  left: 184,
  top: 318,
  width: 354,
};
const windowFrame = {
  height: 553,
  left: 133,
  top: 190,
  width: 454,
};
const leftDoor: DoorGeometry = {
  height: 355,
  left: 154,
  top: 300,
  width: 212,
};
const rightDoor: DoorGeometry = {
  height: 355,
  left: 346,
  top: 300,
  width: 212,
};
const noteStrip = {
  height: 90,
  left: 145,
  top: 678,
  width: 430,
};
const doorTextLimit = 12;

export function OpenWindowMechanism({
  assets,
  canvasMode = "preview",
  canvasOuterClassName,
  onCommitPageChange,
  onDeleteDecoration,
  onDeleteDoodle,
  onDraftPageChange,
  onEditDecoration,
  onEditDoodle,
  onEditText,
  onSelectCanvasNode,
  page,
  paperPreset,
}: MechanismRendererProps) {
  const [isOpen, setIsOpen] = useState(false);
  const isCanvasEditing = canvasMode === "edit";
  const canEditCanvas = isCanvasEditing && onCommitPageChange && onDraftPageChange;
  const progress = isCanvasEditing || isOpen ? openProgress : closedProgress;
  const revealTextAriaHidden =
    !isCanvasEditing && progress === closedProgress ? true : undefined;
  const slots = resolvedMechanismSlots(page.mechanism);

  const explicitTitle = slotText(slots, "windowTitle");
  const titleText = explicitTitle || fieldText(page.title);
  const titleBinding: PageTextBinding = explicitTitle
    ? { type: "mechanismSlot", slotId: "windowTitle" }
    : { type: "pageField", field: "title" };
  const titleHidden = explicitTitle
    ? hasMechanismSlotDoodle(page, "windowTitle")
    : hasPageFieldDoodle(page, "title");

  const leftDoorText = compactDoorText(slotText(slots, "leftDoorText"));
  const leftDoorBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "leftDoorText",
  };
  const leftDoorHidden = hasMechanismSlotDoodle(page, "leftDoorText");
  const rightDoorText = compactDoorText(slotText(slots, "rightDoorText"));
  const rightDoorBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "rightDoorText",
  };
  const rightDoorHidden = hasMechanismSlotDoodle(page, "rightDoorText");

  const insideNoteText = slotText(slots, "insideNote");
  const insideNoteBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "insideNote",
  };
  const insideNoteHidden = hasMechanismSlotDoodle(page, "insideNote");

  const hintText = slotText(slots, "openHint");
  const hintBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "openHint",
  };
  const hintHidden = hasMechanismSlotDoodle(page, "openHint");

  const {
    allTextNodes,
    leftDoorTextNodes,
    revealTextNodes,
    rightDoorTextNodes,
    stageTextNodes,
  } = createOpenWindowTextNodes(page, {
      hintBinding,
      hintHidden,
      hintText,
      insideNoteBinding,
      insideNoteHidden,
      insideNoteText,
      leftDoorBinding,
      leftDoorHidden,
      leftDoorText,
      rightDoorBinding,
      rightDoorHidden,
      rightDoorText,
      titleBinding,
      titleHidden,
      titleText,
    });

  const backgroundSource = slotAssetSource(assets, slots, "backgroundAsset");
  const windowImageAsset = slotAsset(assets, slots, "windowImage");
  const windowImageSource = assetImageSource(windowImageAsset);
  const windowFrameSource = slotAssetSource(assets, slots, "windowFrame");
  const windowLeftDoorSource = slotAssetSource(assets, slots, "windowLeftDoor");
  const windowRightDoorSource = slotAssetSource(assets, slots, "windowRightDoor");
  const noteStripSource = slotAssetSource(assets, slots, "noteStrip");

  function toggleOpen() {
    setIsOpen((currentValue) => !currentValue);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (isCanvasEditing) {
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      toggleOpen();
    }
  }

  return (
    <MechanismCanvasFrame
      page={page}
      aria-label={`${fieldText(page.title) || "开窗页"}，点击打开窗户查看里面的画面`}
      className={cn(
        "select-none bg-[#f2e4c8] outline-none",
        isCanvasEditing ? "cursor-default" : "cursor-pointer"
      )}
      outerClassName={canvasOuterClassName}
      paperPreset={paperPreset}
      role={isCanvasEditing ? "img" : "application"}
      tabIndex={isCanvasEditing ? -1 : 0}
      onClick={isCanvasEditing ? undefined : toggleOpen}
      onKeyDown={isCanvasEditing ? undefined : handleKeyDown}
    >
      <img
        alt=""
        aria-hidden="true"
        className="absolute inset-0 size-full object-cover"
        draggable={false}
        src={backgroundSource}
      />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(255,255,255,0.14),rgba(61,49,34,0.045))]" />
      <div
        aria-hidden="true"
        className="absolute left-[78px] top-[104px] h-[680px] w-[564px] rounded-[8px] border border-[#c9ad7b]/30 bg-[#fff7de]/26 shadow-[inset_0_0_38px_rgba(119,80,35,0.08)]"
        data-open-window-layer="paper-panel"
      />

      <div
        className="absolute"
        data-open-window-layer="window-stage"
        style={{
          height: windowFrame.height,
          left: windowFrame.left,
          perspective: 940,
          top: windowFrame.top,
          width: windowFrame.width,
        }}
      >
        <motion.div
          animate={{ opacity: progress }}
          className="absolute overflow-hidden rounded-[7px] border-[5px] border-[#d3a372]/65 bg-[#f6e5bd] shadow-[inset_0_0_0_1px_rgba(117,75,47,0.18)]"
          data-open-window-layer="inside-image"
          initial={false}
          style={{
            height: photoFrame.height,
            left: photoFrame.left - windowFrame.left,
            top: photoFrame.top - windowFrame.top,
            width: photoFrame.width,
          }}
        >
          {windowImageSource ? (
            <img
              alt=""
              aria-hidden="true"
              className="size-full rounded-[3px] object-cover"
              draggable={false}
              src={windowImageSource}
            />
          ) : null}
          <div className="absolute inset-0 rounded-[3px] bg-[radial-gradient(circle_at_42%_26%,rgba(255,255,255,0.25),transparent_36%),linear-gradient(180deg,rgba(45,118,150,0.02),rgba(49,110,76,0.1))]" />
          <PageDecorationLayer
            anchor={{ type: "mechanismPart", partId: "open-window-inside" }}
            page={page}
          />
        </motion.div>
        <img
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-30 size-full object-fill drop-shadow-[0_16px_20px_rgba(69,42,24,0.2)]"
          data-open-window-layer="window-frame"
          draggable={false}
          src={windowFrameSource}
        />

        <WindowDoor
          door={leftDoor}
          imageSource={windowLeftDoorSource}
          layerName="left-door"
          progress={progress}
          side="left"
          textNodes={leftDoorTextNodes}
        >
          <PageDecorationLayer
            anchor={{ type: "mechanismPart", partId: "open-window-left-door" }}
            page={page}
          />
        </WindowDoor>
        <WindowDoor
          door={rightDoor}
          imageSource={windowRightDoorSource}
          layerName="right-door"
          progress={progress}
          side="right"
          textNodes={rightDoorTextNodes}
        >
          <PageDecorationLayer
            anchor={{ type: "mechanismPart", partId: "open-window-right-door" }}
            page={page}
          />
        </WindowDoor>
      </div>

      <PageTextLayer layerName="open-window" nodes={stageTextNodes} />
      <motion.div
        animate={{
          opacity: progress,
          y: progress > 0 ? 0 : 8,
        }}
        aria-hidden={revealTextAriaHidden}
        className="pointer-events-none absolute inset-0"
        data-open-window-layer="reveal-text"
        initial={false}
        transition={{ duration: 0.18, ease: "easeOut" }}
      >
        <div
          aria-hidden="true"
          className="absolute drop-shadow-[0_8px_12px_rgba(74,48,27,0.14)]"
          data-open-window-layer="note-strip"
          style={{
            height: noteStrip.height,
            left: noteStrip.left,
            top: noteStrip.top,
            width: noteStrip.width,
          }}
        >
          <img
            alt=""
            className="absolute inset-0 size-full object-fill"
            draggable={false}
            src={noteStripSource}
          />
          <PageDecorationLayer
            anchor={{ type: "mechanismPart", partId: "open-window-note-strip" }}
            page={page}
          />
        </div>
        <PageTextLayer layerName="open-window-reveal" nodes={revealTextNodes} />
      </motion.div>

      {canEditCanvas ? (
        <PageCanvasEditLayer
          doodles={page.doodles}
          page={page}
          textNodes={allTextNodes}
          onCommitPageChange={onCommitPageChange}
          onDeleteDecoration={onDeleteDecoration}
          onDeleteDoodle={onDeleteDoodle}
          onDraftPageChange={onDraftPageChange}
          onEditDecoration={onEditDecoration}
          onEditDoodle={onEditDoodle}
          onEditText={onEditText}
          onSelectNode={onSelectCanvasNode}
        />
      ) : null}
    </MechanismCanvasFrame>
  );
}

function WindowDoor({
  children,
  door,
  imageSource,
  layerName,
  progress,
  side,
  textNodes,
}: {
  children?: ReactNode;
  door: DoorGeometry;
  imageSource: string;
  layerName: "left-door" | "right-door";
  progress: number;
  side: "left" | "right";
  textNodes: PageTextLayerNode[];
}) {
  const isLeft = side === "left";

  return (
    <motion.div
      animate={{
        rotateY: isLeft ? -76 * progress : 76 * progress,
        x: isLeft ? -56 * progress : 56 * progress,
        y: 4 * progress,
      }}
      className="absolute z-40 overflow-visible"
      data-open-window-layer={layerName}
      initial={false}
      style={{
        height: door.height,
        left: door.left - windowFrame.left,
        top: door.top - windowFrame.top,
        transformOrigin: isLeft ? "left center" : "right center",
        transformStyle: "preserve-3d",
        width: door.width,
      }}
      transition={{ type: "spring", stiffness: 280, damping: 28 }}
    >
      <img
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 size-full object-fill drop-shadow-[0_14px_18px_rgba(69,42,24,0.22)]"
        draggable={false}
        src={imageSource}
      />
      {children}
      <DoorTextLayer door={door} layerName={`open-window-${layerName}`} nodes={textNodes} />
    </motion.div>
  );
}

function DoorTextLayer({
  door,
  layerName,
  nodes,
}: {
  door: DoorGeometry;
  layerName: string;
  nodes: PageTextLayerNode[];
}) {
  return (
    <div
      className="pointer-events-none absolute"
      style={{
        height: MECHANISM_CANVAS_HEIGHT,
        left: -door.left,
        top: -door.top,
        width: MECHANISM_CANVAS_WIDTH,
      }}
    >
      <PageTextLayer layerName={layerName} nodes={nodes} />
    </div>
  );
}

function createOpenWindowTextNodes(
  page: MechanismRendererProps["page"],
  {
    hintBinding,
    hintHidden,
    hintText,
    insideNoteBinding,
    insideNoteHidden,
    insideNoteText,
    leftDoorBinding,
    leftDoorHidden,
    leftDoorText,
    rightDoorBinding,
    rightDoorHidden,
    rightDoorText,
    titleBinding,
    titleHidden,
    titleText,
  }: {
    hintBinding: PageTextBinding;
    hintHidden: boolean;
    hintText: string;
    insideNoteBinding: PageTextBinding;
    insideNoteHidden: boolean;
    insideNoteText: string;
    leftDoorBinding: PageTextBinding;
    leftDoorHidden: boolean;
    leftDoorText: string;
    rightDoorBinding: PageTextBinding;
    rightDoorHidden: boolean;
    rightDoorText: string;
    titleBinding: PageTextBinding;
    titleHidden: boolean;
    titleText: string;
  }
): {
  allTextNodes: PageTextLayerNode[];
  leftDoorTextNodes: PageTextLayerNode[];
  revealTextNodes: PageTextLayerNode[];
  rightDoorTextNodes: PageTextLayerNode[];
  stageTextNodes: PageTextLayerNode[];
} {
  const stageTextNodes = [
    createTextNode(page, {
      binding: titleBinding,
      hidden: titleHidden,
      label: "窗上标题",
      text: titleText,
      variant: "open-window-title",
    }),
    createTextNode(page, {
      binding: hintBinding,
      hidden: hintHidden,
      label: "开窗提示",
      text: hintText,
      variant: "open-window-hint",
    }),
  ];
  const revealTextNodes = [
    createTextNode(page, {
      binding: insideNoteBinding,
      hidden: insideNoteHidden,
      label: "窗内短句",
      text: insideNoteText,
      variant: "open-window-inside-note",
    }),
  ];
  const leftDoorTextNodes = [
    createTextNode(page, {
      binding: leftDoorBinding,
      hidden: leftDoorHidden,
      label: "左窗扇文字",
      text: leftDoorText,
      variant: "open-window-door",
    }),
  ];
  const rightDoorTextNodes = [
    createTextNode(page, {
      binding: rightDoorBinding,
      hidden: rightDoorHidden,
      label: "右窗扇文字",
      text: rightDoorText,
      variant: "open-window-door",
    }),
  ];

  return {
    allTextNodes: [
      ...stageTextNodes,
      ...revealTextNodes,
      ...leftDoorTextNodes,
      ...rightDoorTextNodes,
    ],
    leftDoorTextNodes,
    revealTextNodes,
    rightDoorTextNodes,
    stageTextNodes,
  };
}

function createTextNode(
  page: MechanismRendererProps["page"],
  {
    binding,
    hidden,
    label,
    text,
    variant,
  }: Pick<PageTextLayerNode, "binding" | "hidden" | "label" | "text" | "variant">
): PageTextLayerNode {
  return {
    binding,
    hidden,
    label,
    placement: resolvePageTextPlacement(
      page,
      binding,
      defaultPageTextPlacement(page, binding)
    ),
    style: resolvePageTextStyle(page, binding),
    text,
    variant,
  };
}

function compactDoorText(value: string) {
  return Array.from(value.trim()).slice(0, doorTextLimit).join("");
}
