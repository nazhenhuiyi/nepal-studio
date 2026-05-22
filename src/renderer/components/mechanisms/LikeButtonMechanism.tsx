import { useState, type KeyboardEvent } from "react";
import { motion } from "motion/react";
import likeButtonDogWindowImage from "@/assets/mechanisms/like-button/dog-window.png";
import likeButtonPunchHandImage from "@/assets/mechanisms/like-button/like-punch-hand.png";
import likeButtonPaperCardImage from "@/assets/mechanisms/like-button/paper-card.png";
import likeButtonStickerClusterImage from "@/assets/mechanisms/like-button/sticker-cluster.png";
import { hasMechanismSlotDoodle } from "@/components/doodles/doodle-utils";
import { cn } from "@/lib/utils";
import type { PageTextBinding } from "@shared/types";
import { MechanismCanvasFrame } from "./MechanismCanvasFrame";
import type { MechanismRendererProps } from "./MechanismPreview";
import { PageCanvasEditLayer } from "./PageCanvasEditLayer";
import { PageTextLayer, type PageTextLayerNode } from "./PageTextLayer";
import { fieldText, resolvedMechanismSlots, slotText } from "./mechanism-data";
import {
  defaultPageTextPlacement,
  resolvePageTextPlacement,
  resolvePageTextStyle,
} from "./page-layout";

const textLimits = {
  hint: 32,
  prompt: 36,
  response: 46,
  title: 28,
};

export function LikeButtonMechanism({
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
  const [isLiked, setIsLiked] = useState(false);
  const isCanvasEditing = canvasMode === "edit";
  const canEditCanvas = isCanvasEditing && onCommitPageChange && onDraftPageChange;
  const likedVisible = isCanvasEditing || isLiked;
  const impactActive = !isCanvasEditing && isLiked;
  const slots = resolvedMechanismSlots(page.mechanism);

  const likeTitleText = formatShortText(
    slotText(slots, "likeTitle") || fieldText(page.title) || "给这一刻点赞",
    textLimits.title
  );
  const likeTitleBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "likeTitle",
  };
  const likePromptText = formatShortText(
    slotText(slots, "likePrompt") || "这一刻值得一个赞",
    textLimits.prompt
  );
  const likePromptBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "likePrompt",
  };
  const likeResponseText = formatShortText(
    slotText(slots, "likeResponse") || "已点赞：你真的很棒。",
    textLimits.response
  );
  const likeResponseBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "likeResponse",
  };
  const likeHintText = formatShortText(
    slotText(slots, "likeHint") || "点一下，送出这个赞",
    textLimits.hint
  );
  const likeHintBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "likeHint",
  };

  const { allTextNodes, responseTextNodes, stageTextNodes } =
    createLikeButtonTextNodes(page, {
      hintHidden: hasMechanismSlotDoodle(page, "likeHint"),
      likeHintBinding,
      likeHintText,
      likePromptBinding,
      likePromptText,
      likeResponseBinding,
      likeResponseText,
      likeTitleBinding,
      likeTitleText,
      promptHidden: hasMechanismSlotDoodle(page, "likePrompt"),
      responseHidden: hasMechanismSlotDoodle(page, "likeResponse"),
      titleHidden: hasMechanismSlotDoodle(page, "likeTitle"),
    });

  function revealLike() {
    setIsLiked(true);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (isCanvasEditing) {
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      revealLike();
    }
  }

  return (
    <MechanismCanvasFrame
      page={page}
      aria-label={`${fieldText(page.title) || "点赞机关页"}，点击送出点赞`}
      className={cn(
        "select-none bg-[#f5e4c9] outline-none",
        isCanvasEditing ? "cursor-default" : "cursor-pointer"
      )}
      doodles={page.doodles}
      outerClassName={canvasOuterClassName}
      paperPreset={paperPreset}
      role={isCanvasEditing ? "img" : "button"}
      tabIndex={isCanvasEditing ? -1 : 0}
      aria-disabled={!isCanvasEditing && isLiked ? true : undefined}
      onClick={isCanvasEditing || isLiked ? undefined : revealLike}
      onKeyDown={isCanvasEditing || isLiked ? undefined : handleKeyDown}
    >
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_25%,rgba(255,255,255,0.36),transparent_38%),linear-gradient(180deg,rgba(196,111,56,0.07),rgba(73,42,23,0.05))]" />

      <motion.div
        aria-hidden="true"
        animate={
          impactActive
            ? {
                rotate: [0, -0.7, 0.5, 0],
                x: [0, -8, 5, 0],
                y: [0, 3, -2, 0],
              }
            : { rotate: 0, x: 0, y: 0 }
        }
        className="absolute left-[34px] top-[210px] z-10 h-[456px] w-[652px] overflow-hidden rounded-[7px] shadow-[0_24px_34px_rgba(111,64,26,0.14)]"
        data-like-button="paper"
        initial={false}
        transition={
          impactActive
            ? { duration: 0.34, ease: "easeOut", times: [0, 0.34, 0.66, 1] }
            : { duration: 0.18 }
        }
      >
        <img
          alt=""
          aria-hidden="true"
          className="size-full object-cover"
          data-like-button="paper-art"
          draggable={false}
          src={likeButtonPaperCardImage}
        />
      </motion.div>

      <img
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute left-[458px] top-[596px] z-[16] h-[88px] w-[132px] rotate-[5deg] object-cover object-right-bottom opacity-70"
        data-like-button="sticker-accent"
        draggable={false}
        src={likeButtonStickerClusterImage}
      />

      <PageTextLayer layerName="like-button" nodes={stageTextNodes} />

      <motion.div
        aria-hidden="true"
        animate={{
          opacity: likedVisible ? 0 : 0.92,
          scale: likedVisible ? 0.88 : 1,
        }}
        className="absolute left-[142px] top-[334px] z-20 grid h-[108px] w-[108px] place-items-center rounded-full border-[5px] border-dashed border-[#b94134]/70 bg-[#fff0ba]/64 text-[2.25rem] font-extrabold leading-none text-[#b13931] shadow-[0_10px_18px_rgba(91,51,20,0.12)]"
        data-like-button="stamp-target"
        initial={false}
        transition={{ type: "spring", stiffness: 190, damping: 18 }}
      >
        赞
      </motion.div>

      <motion.svg
        aria-hidden="true"
        animate={
          impactActive
            ? {
                opacity: [0, 0.92, 0],
                scale: [0.72, 1.05, 1.18],
                x: [34, -10, -28],
                y: [30, -18, -34],
              }
            : { opacity: 0, scale: 0.7, x: 30, y: 22 }
        }
        className="pointer-events-none absolute left-[54px] top-[230px] z-[44] h-[314px] w-[516px] overflow-visible"
        data-like-button="manga-impact"
        initial={false}
        transition={{
          duration: 0.42,
          ease: [0.16, 1, 0.3, 1],
          times: [0, 0.36, 1],
        }}
        viewBox="0 0 516 314"
      >
        <path
          d="M492 12 206 120M478 50 218 134M508 92 224 150M462 132 230 163M512 182 234 178M472 226 222 190M498 292 206 208"
          fill="none"
          stroke="#33231c"
          strokeLinecap="round"
          strokeWidth="5"
        />
        <path
          d="M448 18 200 116M430 78 212 140M456 160 226 174M424 246 206 204"
          fill="none"
          stroke="#fff1a8"
          strokeLinecap="round"
          strokeWidth="4"
        />
        <path
          d="M194 88 170 126 126 118 150 154 112 180 158 184 150 232 188 198 228 232 220 184 268 176 226 152 242 106 202 126Z"
          fill="rgba(255,247,189,0.72)"
          stroke="#c64035"
          strokeLinejoin="round"
          strokeWidth="5"
        />
      </motion.svg>

      <motion.svg
        aria-hidden="true"
        animate={
          likedVisible
            ? {
                opacity: [0, 0.74, 0],
                rotate: [9, -12, -13],
                scale: [0.66, 1.18, 1.28],
                scaleX: [0.18, 1.18, 1.34],
                x: [76, -28, -58],
                y: [42, -24, -42],
              }
            : { opacity: 0, rotate: 8, scale: 0.7, scaleX: 0.18, x: 58, y: 30 }
        }
        className="pointer-events-none absolute left-[232px] top-[386px] z-[45] h-[70px] w-[274px] overflow-visible"
        data-like-button="speed-lines"
        initial={false}
        style={{ transformOrigin: "100% 50%" }}
        transition={{
          duration: 0.34,
          ease: [0.16, 1, 0.3, 1],
          times: [0, 0.42, 1],
        }}
        viewBox="0 0 274 70"
      >
        <path
          d="M20 20c58-10 126-10 226 2"
          fill="none"
          stroke="#fff7b8"
          strokeLinecap="round"
          strokeWidth="5"
        />
        <path
          d="M0 40c70-8 152-7 264 5"
          fill="none"
          stroke="#ffe08a"
          strokeLinecap="round"
          strokeWidth="4"
        />
        <path
          d="M42 57c54-3 112-2 194 7"
          fill="none"
          stroke="#c86a2b"
          strokeLinecap="round"
          strokeWidth="3"
        />
      </motion.svg>

      <motion.img
        alt=""
        aria-hidden="true"
        animate={
          likedVisible
            ? {
                opacity: [0, 1, 1],
                rotate: [15, -17, -10, -11],
                scale: [0.1, 1.28, 0.86, 0.9],
                x: [390, -42, 10, 0],
                y: [78, -48, 4, 0],
              }
            : {
                opacity: 0,
                rotate: 14,
                scale: 0.08,
                x: 390,
                y: 78,
              }
        }
        className="absolute left-[82px] top-[288px] z-[64] h-[286px] w-[430px] object-contain drop-shadow-[0_22px_15px_rgba(66,38,20,0.25)]"
        data-like-button="arm"
        draggable={false}
        initial={false}
        src={likeButtonPunchHandImage}
        style={{ transformOrigin: "88% 58%" }}
        transition={
          likedVisible
            ? {
                duration: 0.58,
                ease: [0.16, 1, 0.3, 1],
                times: [0, 0.44, 0.75, 1],
              }
            : { type: "spring", stiffness: 220, damping: 24 }
        }
      />

      <LikeCharacter liked={likedVisible} />

      <motion.div
        animate={{
          opacity: likedVisible ? 1 : 0,
          scale: likedVisible ? 1 : 0.94,
          y: likedVisible ? 0 : 20,
        }}
        aria-hidden={!likedVisible}
        className="pointer-events-none absolute inset-0 z-[60]"
        data-like-button="response-paper"
        initial={false}
        transition={{ type: "spring", stiffness: 170, damping: 20 }}
      >
        <svg
          aria-hidden="true"
          className="absolute inset-0 size-full"
          viewBox="0 0 720 960"
        >
          <path
            d="M132 650c67-16 398-14 456 4 7 24 3 51-9 73-92 15-352 13-438-5-12-22-17-49-9-72Z"
            fill="rgba(82,45,20,0.16)"
          />
          <path
            d="M122 628c71-20 416-18 475 4 11 33 6 68-12 92-98 18-365 15-456-7-16-25-21-59-7-89Z"
            fill="#fff7df"
            stroke="#c6843a"
            strokeLinejoin="round"
            strokeWidth="3"
          />
          <path
            d="M168 652c88 8 300 8 386-4"
            fill="none"
            stroke="#e3b565"
            strokeDasharray="6 8"
            strokeLinecap="round"
            strokeWidth="2"
          />
        </svg>
        <PageTextLayer
          className="z-[70]"
          layerName="like-button-response"
          nodes={responseTextNodes}
        />
      </motion.div>

      <motion.svg
        aria-hidden="true"
        animate={
          likedVisible
            ? {
                opacity: [0, 0.82, 0],
                rotate: [-8, -8, -8],
                scale: [0.4, 1.1, 1.72],
                x: [22, -5, -9],
                y: [18, -8, -12],
              }
            : { opacity: 0, scale: 0.4, x: 18, y: 10 }
        }
        className="pointer-events-none absolute left-[122px] top-[314px] z-[61] h-[146px] w-[146px] overflow-visible"
        data-like-button="impact-burst"
        initial={false}
        transition={{
          delay: likedVisible ? 0.1 : 0,
          duration: 0.34,
          ease: "easeOut",
          times: [0, 0.38, 1],
        }}
        viewBox="0 0 146 146"
      >
        <path
          d="M73 10v25M73 111v25M10 73h25M111 73h25M28 28l18 18M100 100l18 18M118 28l-18 18M46 100l-18 18"
          fill="none"
          stroke="#c64638"
          strokeLinecap="round"
          strokeWidth="5"
        />
        <circle
          cx="73"
          cy="73"
          fill="none"
          opacity="0.72"
          r="38"
          stroke="#fff0ad"
          strokeDasharray="7 9"
          strokeWidth="4"
        />
      </motion.svg>

      <motion.svg
        aria-hidden="true"
        animate={
          likedVisible
            ? {
                opacity: [0, 1, 1],
                rotate: [16, -10, -13, -10],
                scale: [1.76, 0.82, 1.1, 1],
                x: [58, -10, 3, 0],
                y: [22, -44, 4, 0],
              }
            : {
                opacity: 0,
                rotate: 0,
                scale: 0.68,
                x: 24,
                y: -12,
              }
        }
        className="absolute left-[142px] top-[334px] z-[62] h-[108px] w-[108px] overflow-visible"
        data-like-button="stamp"
        initial={false}
        transition={
          likedVisible
            ? {
                delay: 0.08,
                duration: 0.42,
                ease: [0.17, 0.84, 0.44, 1],
                times: [0, 0.48, 0.76, 1],
              }
            : { type: "spring", stiffness: 210, damping: 16 }
        }
        viewBox="0 0 104 104"
      >
        <circle cx="52" cy="52" fill="rgba(98,52,20,0.14)" r="47" />
        <circle
          cx="49"
          cy="48"
          fill="#fff2be"
          r="42"
          stroke="#c34637"
          strokeDasharray="5 7"
          strokeWidth="4"
        />
        <text
          fill="#b3362e"
          fontSize="38"
          fontWeight="800"
          textAnchor="middle"
          x="49"
          y="61"
        >
          赞
        </text>
      </motion.svg>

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

function LikeCharacter({ liked }: { liked: boolean }) {
  return (
    <motion.img
      alt=""
      aria-hidden="true"
      animate={{
        rotate: liked ? [0, 1.2, -0.6, 0] : 0,
        scale: liked ? [1, 0.98, 1.02, 1] : 1,
        y: liked ? [0, -4, 1, 0] : 0,
      }}
      className="absolute left-[510px] top-[330px] z-40 h-[144px] w-[144px] object-contain drop-shadow-[0_10px_12px_rgba(83,47,18,0.16)]"
      data-like-button="character"
      draggable={false}
      initial={false}
      src={likeButtonDogWindowImage}
      transition={{ type: "spring", stiffness: 180, damping: 18 }}
    />
  );
}

function createLikeButtonTextNodes(
  page: MechanismRendererProps["page"],
  {
    hintHidden,
    likeHintBinding,
    likeHintText,
    likePromptBinding,
    likePromptText,
    likeResponseBinding,
    likeResponseText,
    likeTitleBinding,
    likeTitleText,
    promptHidden,
    responseHidden,
    titleHidden,
  }: {
    hintHidden: boolean;
    likeHintBinding: PageTextBinding;
    likeHintText: string;
    likePromptBinding: PageTextBinding;
    likePromptText: string;
    likeResponseBinding: PageTextBinding;
    likeResponseText: string;
    likeTitleBinding: PageTextBinding;
    likeTitleText: string;
    promptHidden: boolean;
    responseHidden: boolean;
    titleHidden: boolean;
  }
): {
  allTextNodes: PageTextLayerNode[];
  responseTextNodes: PageTextLayerNode[];
  stageTextNodes: PageTextLayerNode[];
} {
  const stageTextNodes: PageTextLayerNode[] = [
    createTextNode(page, {
      binding: likeTitleBinding,
      hidden: titleHidden,
      label: "点赞标题",
      text: likeTitleText,
      variant: "like-title",
    }),
    createTextNode(page, {
      binding: likePromptBinding,
      hidden: promptHidden,
      label: "点赞前短句",
      text: likePromptText,
      variant: "like-prompt",
    }),
    createTextNode(page, {
      binding: likeHintBinding,
      hidden: hintHidden,
      label: "点赞提示",
      text: likeHintText,
      variant: "like-hint",
    }),
  ];
  const responseTextNodes: PageTextLayerNode[] = [
    createTextNode(page, {
      binding: likeResponseBinding,
      hidden: responseHidden,
      label: "点赞回应",
      text: likeResponseText,
      variant: "like-response",
    }),
  ];

  return {
    allTextNodes: [...stageTextNodes, ...responseTextNodes],
    responseTextNodes,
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

function formatShortText(text: string, limit: number) {
  return Array.from(text.replace(/\s+/g, " ").trim()).slice(0, limit).join("");
}
