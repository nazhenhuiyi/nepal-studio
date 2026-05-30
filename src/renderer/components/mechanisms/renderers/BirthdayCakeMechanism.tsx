import { useEffect, useState, type KeyboardEvent, type MouseEvent } from "react";
import { motion } from "motion/react";
import { hasMechanismSlotDoodle } from "@/components/doodles/doodle-utils";
import { cn } from "@/lib/utils";
import type { PageTextBinding } from "@shared/types";
import { MechanismCanvasEditLayer } from "../canvas/MechanismCanvasEditLayer";
import { MechanismCanvasFrame } from "../canvas/MechanismCanvasFrame";
import { PageDecorationLayer } from "@/components/decorations/PageDecorationLayer";
import { PageTextLayer, type PageTextLayerNode } from "../canvas/PageTextLayer";
import {
  defaultPageTextPlacement,
  resolvePageTextPlacement,
  resolvePageTextStyle,
} from "../canvas/page-layout";
import {
  fieldText,
  resolvedMechanismSlots,
  slotAssetSource,
  slotText,
} from "../data/mechanism-data";
import type { MechanismRendererProps } from "../registry/mechanism-renderer-types";

const titleLimit = 24;
const wishLimit = 54;
const hintLimit = 24;

export function BirthdayCakeMechanism({
  assets,
  canvasMode,
  canvasOuterClassName,
  editController,
  interactionState = "default",
  page,
  paperPreset,
}: MechanismRendererProps) {
  const isCanvasEditing = canvasMode === "edit";
  const [isLit, setIsLit] = useState(interactionState === "activated");
  const slots = resolvedMechanismSlots(page.mechanism);
  const backgroundSource = slotAssetSource(assets, slots, "backgroundAsset");
  const cakeSource = slotAssetSource(assets, slots, "cakeBase");
  const flameSource = slotAssetSource(assets, slots, "candleFlame");
  const isWishVisible = isCanvasEditing || isLit || interactionState === "activated";

  useEffect(() => {
    setIsLit(interactionState === "activated");
  }, [interactionState, page.id]);

  const cakeTitle = limitText(
    slotText(slots, "cakeTitle") || fieldText(page.title) || "今天给你点一支蜡烛",
    titleLimit
  );
  const wishText = limitText(slotText(slots, "wishText"), wishLimit);
  const hintText = limitText(slotText(slots, "cakeHint"), hintLimit);
  const textNodes = createBirthdayCakeTextNodes(page, {
    cakeTitle,
    cakeTitleHidden: hasMechanismSlotDoodle(page, "cakeTitle"),
    hintHidden: hasMechanismSlotDoodle(page, "cakeHint"),
    hintText,
    isWishVisible,
    wishHidden: hasMechanismSlotDoodle(page, "wishText"),
    wishText,
  });

  function lightCake() {
    if (!isCanvasEditing) {
      setIsLit(true);
    }
  }

  function handleClick(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    lightCake();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (isCanvasEditing || (event.key !== "Enter" && event.key !== " ")) {
      return;
    }

    event.preventDefault();
    lightCake();
  }

  return (
    <MechanismCanvasFrame
      page={page}
      aria-label={`${fieldText(page.title) || "生日蛋糕页"}，点击点亮蜡烛`}
      className={cn(
        "select-none bg-[#fff3d6] outline-none",
        isCanvasEditing ? "cursor-default" : "cursor-pointer"
      )}
      outerClassName={canvasOuterClassName}
      paperPreset={paperPreset}
      role={isCanvasEditing ? "img" : "application"}
      tabIndex={isCanvasEditing ? -1 : 0}
      onKeyDown={isCanvasEditing ? undefined : handleKeyDown}
    >
      {backgroundSource ? (
        <img
          alt=""
          aria-hidden="true"
          className="absolute inset-0 size-full object-cover"
          draggable={false}
          src={backgroundSource}
        />
      ) : null}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,rgba(255,255,255,0.54),transparent_42%),linear-gradient(180deg,rgba(255,255,255,0.12),rgba(241,155,99,0.08))]" />
      <PageTextLayer nodes={textNodes.filter((node) => node.text.trim())} />

      <motion.button
        aria-label="点亮生日蜡烛"
        aria-disabled={isCanvasEditing ? true : undefined}
        className="absolute left-[100px] top-[230px] z-40 h-[430px] w-[520px] border-0 bg-transparent p-0 outline-none focus-visible:ring-2 focus-visible:ring-[#ee7892]/40"
        tabIndex={isCanvasEditing ? -1 : undefined}
        type="button"
        whileTap={isCanvasEditing ? undefined : { scale: 0.985 }}
        onClick={isCanvasEditing ? undefined : handleClick}
      >
        {cakeSource ? (
          <img
            alt=""
            aria-hidden="true"
            className="size-full object-contain"
            draggable={false}
            src={cakeSource}
          />
        ) : (
          <div className="absolute left-[88px] top-[120px] h-[240px] w-[344px] rounded-[36px] border-4 border-[#4e795c] bg-[#9ee1ad]" />
        )}
        <motion.img
          alt=""
          aria-hidden="true"
          animate={{
            opacity: isWishVisible ? 1 : 0.05,
            scale: isWishVisible ? [1, 1.06, 1] : 0.84,
          }}
          className="absolute left-[200px] top-[-28px] h-[150px] w-[120px] object-contain"
          draggable={false}
          src={flameSource}
          transition={{
            duration: isWishVisible ? 1.4 : 0.2,
            repeat: isWishVisible ? Infinity : 0,
            repeatType: "mirror",
          }}
        />
        {isWishVisible ? (
          <span
            aria-hidden="true"
            className="absolute left-[168px] top-[-4px] h-24 w-48 rounded-full bg-[#ffd66b]/35 blur-2xl"
          />
        ) : null}
        <PageDecorationLayer
          anchor={{ type: "mechanismPart", partId: "birthday-cake-base" }}
          page={page}
        />
      </motion.button>

      <MechanismCanvasEditLayer
        editController={editController}
        page={page}
        showEmptyTextHandles
        textNodes={textNodes}
      />
    </MechanismCanvasFrame>
  );
}

function createBirthdayCakeTextNodes(
  page: MechanismRendererProps["page"],
  {
    cakeTitle,
    cakeTitleHidden,
    hintHidden,
    hintText,
    isWishVisible,
    wishHidden,
    wishText,
  }: {
    cakeTitle: string;
    cakeTitleHidden: boolean;
    hintHidden: boolean;
    hintText: string;
    isWishVisible: boolean;
    wishHidden: boolean;
    wishText: string;
  }
): PageTextLayerNode[] {
  return [
    createTextNode(page, {
      binding: mechanismSlotBinding("cakeTitle"),
      hidden: cakeTitleHidden,
      label: "蛋糕标题",
      text: cakeTitle,
      variant: "birthday-cake-title",
    }),
    createTextNode(page, {
      binding: mechanismSlotBinding("wishText"),
      hidden: wishHidden || !isWishVisible,
      label: "祝福短句",
      text: isWishVisible ? wishText : "",
      variant: "birthday-cake-wish",
    }),
    createTextNode(page, {
      binding: mechanismSlotBinding("cakeHint"),
      hidden: hintHidden || isWishVisible,
      label: "点亮提示",
      text: isWishVisible ? "" : hintText,
      variant: "birthday-cake-hint",
    }),
  ];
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

function mechanismSlotBinding(slotId: string): PageTextBinding {
  return {
    type: "mechanismSlot",
    slotId,
  };
}

function limitText(text: string, maxLength: number) {
  const normalized = text.trim();

  return normalized.length > maxLength
    ? `${normalized.slice(0, Math.max(0, maxLength - 1))}…`
    : normalized;
}
