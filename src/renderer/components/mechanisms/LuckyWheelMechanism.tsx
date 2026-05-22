import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { motion } from "motion/react";
import { hasMechanismSlotDoodle } from "@/components/doodles/doodle-utils";
import { cn } from "@/lib/utils";
import type { PageTextBinding } from "@shared/types";
import { MechanismCanvasFrame } from "./MechanismCanvasFrame";
import type { MechanismRendererProps } from "./MechanismPreview";
import { PageCanvasEditLayer } from "./PageCanvasEditLayer";
import { PageTextLayer, type PageTextLayerNode } from "./PageTextLayer";
import {
  fieldText,
  resolvedMechanismSlots,
  slotAssetSource,
  slotText,
} from "./mechanism-data";
import {
  defaultPageTextPlacement,
  resolvePageTextPlacement,
  resolvePageTextStyle,
} from "./page-layout";

type WheelDragState = {
  didDrag: boolean;
  pointerId: number;
  startAngle: number;
  startRotation: number;
};

const wheel = {
  size: 500,
  x: 110,
  y: 226,
};
const wheelCenter = wheel.size / 2;
const pointerAnchor = {
  x: wheel.x + wheel.size / 2,
  y: wheel.y - 22,
};
const pointerVisual = {
  height: 128,
  tipY: 117,
  width: 122,
};
const resultTextLimit = 48;
const wheelTitleLimit = 28;
const wheelHintLimit = 32;
const optionTextLimit = 8;
const spinDurationMs = 5200;
const segmentColors = [
  "#f7d37c",
  "#b95a4d",
  "#f3efc7",
  "#5b9aa0",
  "#e99765",
  "#476f86",
  "#f6c1b2",
  "#89b77a",
];

export function LuckyWheelMechanism({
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
  const [rotation, setRotation] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);
  const [resultVisible, setResultVisible] = useState(false);
  const animationFrameRef = useRef<number | null>(null);
  const dragStateRef = useRef<WheelDragState | null>(null);
  const spinCountRef = useRef(0);
  const rotationRef = useRef(0);
  const isCanvasEditing = canvasMode === "edit";
  const canEditCanvas = isCanvasEditing && onCommitPageChange && onDraftPageChange;
  const slots = resolvedMechanismSlots(page.mechanism);
  const clipId = useMemo(
    () => `lucky-wheel-clip-${page.id.replace(/[^a-zA-Z0-9_-]/g, "-")}`,
    [page.id]
  );
  const wheelShadeId = useMemo(
    () => `lucky-wheel-shade-${page.id.replace(/[^a-zA-Z0-9_-]/g, "-")}`,
    [page.id]
  );
  const rimGradientId = useMemo(
    () => `lucky-wheel-rim-${page.id.replace(/[^a-zA-Z0-9_-]/g, "-")}`,
    [page.id]
  );
  const hubGradientId = useMemo(
    () => `lucky-wheel-hub-${page.id.replace(/[^a-zA-Z0-9_-]/g, "-")}`,
    [page.id]
  );

  const wheelTitleText = formatShortText(slotText(slots, "wheelTitle"), wheelTitleLimit);
  const wheelTitleBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "wheelTitle",
  };
  const spinHintText = formatShortText(slotText(slots, "spinHint"), wheelHintLimit);
  const spinHintBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "spinHint",
  };
  const wheelOptionsText = slotText(slots, "wheelOptions");
  const wheelOptionsBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "wheelOptions",
  };
  const resultText = formatShortText(slotText(slots, "resultText"), resultTextLimit);
  const resultTextBinding: PageTextBinding = {
    type: "mechanismSlot",
    slotId: "resultText",
  };
  const titleHidden = hasMechanismSlotDoodle(page, "wheelTitle");
  const hintHidden = hasMechanismSlotDoodle(page, "spinHint");
  const optionsHidden = hasMechanismSlotDoodle(page, "wheelOptions");
  const resultHidden = hasMechanismSlotDoodle(page, "resultText");
  const options = parseWheelOptions(wheelOptionsText, resultText);
  const selectedOptionIndex = selectedIndexForResult(options, resultText);
  const { allTextNodes, resultTextNodes, stageTextNodes } =
    createLuckyWheelTextNodes(page, {
      hintHidden,
      optionsHidden,
      resultHidden,
      resultText,
      resultTextBinding,
      spinHintBinding,
      spinHintText,
      titleHidden,
      wheelOptionsBinding,
      wheelOptionsText,
      wheelTitleBinding,
      wheelTitleText,
    });

  const backgroundSource = slotAssetSource(assets, slots, "backgroundAsset");
  const wheelTextureSource = slotAssetSource(assets, slots, "wheelTexture");
  const boundedResultVisible = isCanvasEditing || resultVisible;

  useEffect(() => {
    return () => {
      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, []);

  function updateRotation(nextRotation: number) {
    rotationRef.current = nextRotation;
    setRotation(nextRotation);
  }

  function playSpin() {
    if (isCanvasEditing) {
      return;
    }

    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
    }

    setResultVisible(false);
    setIsSpinning(true);

    const startRotation = rotationRef.current;
    const targetAlignment = targetRotationForIndex(
      selectedOptionIndex,
      options.length
    );
    const alignmentDelta = positiveDelta(startRotation, targetAlignment);
    const fullTurns = 4 + (spinCountRef.current % 2);
    const targetRotation = startRotation + fullTurns * 360 + alignmentDelta;
    const startTime = Date.now();
    spinCountRef.current += 1;

    function tick() {
      const elapsed = Date.now() - startTime;
      const progress = clamp(elapsed / spinDurationMs, 0, 1);
      const eased = spinEase(progress);
      updateRotation(startRotation + (targetRotation - startRotation) * eased);

      if (progress < 1) {
        animationFrameRef.current = requestAnimationFrame(tick);
        return;
      }

      animationFrameRef.current = null;
      updateRotation(targetRotation);
      setIsSpinning(false);
      window.setTimeout(() => setResultVisible(true), 180);
    }

    animationFrameRef.current = requestAnimationFrame(tick);
  }

  function handlePointerDown(event: PointerEvent<HTMLDivElement>) {
    if (isCanvasEditing) {
      return;
    }

    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStateRef.current = {
      didDrag: false,
      pointerId: event.pointerId,
      startAngle: angleFromEvent(event, event.currentTarget),
      startRotation: rotationRef.current,
    };
  }

  function handlePointerMove(event: PointerEvent<HTMLDivElement>) {
    const dragState = dragStateRef.current;

    if (!dragState || dragState.pointerId !== event.pointerId || isSpinning) {
      return;
    }

    event.preventDefault();

    const nextAngle = angleFromEvent(event, event.currentTarget);
    const delta = normalizeAngleDelta(nextAngle - dragState.startAngle);

    if (Math.abs(delta) > 4) {
      dragState.didDrag = true;
      setResultVisible(false);
      updateRotation(dragState.startRotation + delta);
    }
  }

  function handlePointerUp(event: PointerEvent<HTMLDivElement>) {
    const dragState = dragStateRef.current;

    if (!dragState || dragState.pointerId !== event.pointerId) {
      return;
    }

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    dragStateRef.current = null;
    playSpin();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (isCanvasEditing) {
      return;
    }

    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      playSpin();
      return;
    }

    if (event.key === "ArrowLeft") {
      event.preventDefault();
      setResultVisible(false);
      updateRotation(rotationRef.current - 18);
      return;
    }

    if (event.key === "ArrowRight") {
      event.preventDefault();
      setResultVisible(false);
      updateRotation(rotationRef.current + 18);
    }
  }

  return (
    <MechanismCanvasFrame
      page={page}
      aria-label={`${fieldText(page.title) || "幸运转盘"}，点击或拖动转动转盘`}
      className={cn(
        "select-none bg-[#f6eddd] outline-none",
        isCanvasEditing ? "cursor-default" : "cursor-pointer active:cursor-grabbing"
      )}
      doodles={page.doodles}
      outerClassName={canvasOuterClassName}
      paperPreset={paperPreset}
      role={isCanvasEditing ? "img" : "application"}
      style={{ touchAction: isCanvasEditing ? "auto" : "none" }}
      tabIndex={isCanvasEditing ? -1 : 0}
      onKeyDown={isCanvasEditing ? undefined : handleKeyDown}
      onPointerCancel={isCanvasEditing ? undefined : handlePointerUp}
      onPointerDown={isCanvasEditing ? undefined : handlePointerDown}
      onPointerMove={isCanvasEditing ? undefined : handlePointerMove}
      onPointerUp={isCanvasEditing ? undefined : handlePointerUp}
    >
      <img
        alt=""
        aria-hidden="true"
        className="absolute inset-0 size-full object-cover"
        draggable={false}
        src={backgroundSource}
      />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_28%,rgba(255,255,255,0.34),transparent_42%),linear-gradient(180deg,rgba(151,72,54,0.045),rgba(42,101,112,0.055))]" />

      <PageTextLayer layerName="lucky-wheel" nodes={stageTextNodes} />

      <div
        className="absolute z-30"
        data-lucky-wheel="stage"
        style={{ height: wheel.size, left: wheel.x, top: wheel.y, width: wheel.size }}
      >
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 overflow-visible"
          viewBox={`0 0 ${wheel.size} ${wheel.size}`}
        >
          <ellipse
            cx={wheelCenter + 12}
            cy={wheelCenter + 36}
            fill="rgba(76,47,25,0.22)"
            rx="222"
            ry="214"
          />
          <circle
            cx={wheelCenter}
            cy={wheelCenter + 10}
            fill="#6f392f"
            r="245"
          />
          <circle
            cx={wheelCenter}
            cy={wheelCenter + 6}
            fill="none"
            opacity="0.5"
            r="238"
            stroke="#c18754"
            strokeWidth="5"
          />
        </svg>
        <motion.div
          animate={{ rotate: rotation }}
          className="absolute inset-0 z-10"
          data-lucky-wheel="wheel"
          initial={false}
          transition={isSpinning ? { duration: 0 } : { type: "spring", stiffness: 260, damping: 28 }}
        >
          <svg
            aria-hidden="true"
            className="size-full drop-shadow-[0_22px_24px_rgba(76,47,25,0.2)]"
            viewBox={`0 0 ${wheel.size} ${wheel.size}`}
          >
            <defs>
              <clipPath id={clipId}>
                <circle cx={wheelCenter} cy={wheelCenter} r="236" />
              </clipPath>
              <linearGradient
                gradientUnits="userSpaceOnUse"
                id={rimGradientId}
                x1="140"
                x2="365"
                y1="32"
                y2="468"
              >
                <stop offset="0" stopColor="#9c5145" />
                <stop offset="0.48" stopColor="#7e3f35" />
                <stop offset="1" stopColor="#5c302b" />
              </linearGradient>
              <radialGradient
                cx="34%"
                cy="28%"
                id={wheelShadeId}
                r="74%"
              >
                <stop offset="0" stopColor="#fff7dc" stopOpacity="0.28" />
                <stop offset="0.5" stopColor="#fff7dc" stopOpacity="0.03" />
                <stop offset="0.78" stopColor="#5a2f2a" stopOpacity="0.05" />
                <stop offset="1" stopColor="#4d2a25" stopOpacity="0.18" />
              </radialGradient>
            </defs>
            <circle
              cx={wheelCenter}
              cy={wheelCenter}
              fill={`url(#${rimGradientId})`}
              r="245"
            />
            {options.map((option, index) => (
              <path
                key={`${option}-${index}`}
                d={segmentPath(index, options.length)}
                fill={segmentColors[index % segmentColors.length]}
                stroke="#fff2cf"
                strokeLinejoin="round"
                strokeWidth="4"
              />
            ))}
            <image
              clipPath={`url(#${clipId})`}
              height={wheel.size}
              href={wheelTextureSource}
              opacity="0.24"
              preserveAspectRatio="xMidYMid slice"
              width={wheel.size}
              x="0"
              y="0"
            />
            {optionsHidden
              ? null
              : options.map((option, index) => (
                  <WheelOptionLabel
                    key={`${option}-label-${index}`}
                    index={index}
                    option={option}
                    total={options.length}
                  />
                ))}
            <circle
              clipPath={`url(#${clipId})`}
              cx={wheelCenter}
              cy={wheelCenter}
              fill={`url(#${wheelShadeId})`}
              r="236"
            />
            <circle
              cx={wheelCenter}
              cy={wheelCenter}
              fill="none"
              opacity="0.72"
              r="236"
              stroke="#fff4d1"
              strokeWidth="4"
            />
            <circle
              cx={wheelCenter}
              cy={wheelCenter}
              fill="none"
              opacity="0.55"
              r="245"
              stroke="#5d2f2a"
              strokeWidth="5"
            />
          </svg>
        </motion.div>
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-20 overflow-visible"
          data-lucky-wheel="hub"
          viewBox={`0 0 ${wheel.size} ${wheel.size}`}
        >
          <defs>
            <radialGradient cx="34%" cy="28%" id={hubGradientId} r="70%">
              <stop offset="0" stopColor="#fff7dc" />
              <stop offset="0.58" stopColor="#e9c77c" />
              <stop offset="1" stopColor="#b37a35" />
            </radialGradient>
          </defs>
          <ellipse
            cx={wheelCenter + 8}
            cy={wheelCenter + 10}
            fill="rgba(77,47,22,0.22)"
            rx="72"
            ry="66"
          />
          <circle cx={wheelCenter} cy={wheelCenter} fill="#fff7dc" r="72" />
          <circle
            cx={wheelCenter}
            cy={wheelCenter}
            fill="none"
            opacity="0.9"
            r="57"
            stroke="#b75646"
            strokeDasharray="5 7"
            strokeWidth="4"
          />
          <circle
            cx={wheelCenter}
            cy={wheelCenter}
            fill={`url(#${hubGradientId})`}
            r="31"
          />
          <circle
            cx={wheelCenter}
            cy={wheelCenter}
            fill="none"
            r="20"
            stroke="#fff0b8"
            strokeWidth="5"
          />
          <path
            d="M236 232c11-14 31-17 45-7"
            fill="none"
            opacity="0.62"
            stroke="#fff6d6"
            strokeLinecap="round"
            strokeWidth="4"
          />
        </svg>
      </div>

      <svg
        aria-hidden="true"
        className="pointer-events-none absolute z-[49] h-[38px] w-[126px]"
        data-lucky-wheel="pointer-stand"
        style={{
          left: pointerAnchor.x - 63,
          top: pointerAnchor.y + 94,
        }}
        viewBox="0 0 126 38"
      >
        <ellipse cx="63" cy="23" fill="rgba(71,42,22,0.15)" rx="28" ry="6" />
        <path
          d="M43 18c10-7 30-7 40 0l-6 9c-8-4-20-4-28 0Z"
          fill="#fff2cf"
          stroke="#9a5747"
          strokeLinejoin="round"
          strokeWidth="3"
        />
      </svg>

      <motion.svg
        aria-hidden="true"
        animate={
          isSpinning
            ? { rotate: [0, -2.2, 1.4, -0.8, 0] }
            : { rotate: boundedResultVisible ? -1.4 : 0 }
        }
        className="pointer-events-none absolute z-50 h-[128px] w-[122px]"
        data-lucky-wheel="pointer"
        initial={false}
        style={{
          left: pointerAnchor.x - pointerVisual.width / 2,
          top: pointerAnchor.y,
          transformOrigin: `50% ${(pointerVisual.tipY / pointerVisual.height) * 100}%`,
        }}
        transition={
          isSpinning
            ? { duration: 0.42, ease: "easeInOut", repeat: Infinity }
            : { type: "spring", stiffness: 260, damping: 24 }
        }
        viewBox="0 0 122 128"
      >
        <path
          d="M63 15c22 0 39 16 39 37 0 31-39 68-39 68S24 83 24 52c0-21 17-37 39-37Z"
          fill="rgba(72,41,25,0.18)"
        />
        <path
          d="M61 12c22 0 39 16 39 37 0 31-39 68-39 68S22 80 22 49c0-21 17-37 39-37Z"
          fill="#b74f43"
          stroke="#fff1cf"
          strokeLinejoin="round"
          strokeWidth="7"
        />
        <circle cx="61" cy="47" fill="#fff3d1" r="14" />
        <path
          d="M44 32c9-8 25-10 37-3"
          fill="none"
          opacity="0.5"
          stroke="#ffd7bd"
          strokeLinecap="round"
          strokeWidth="5"
        />
      </motion.svg>

      <motion.div
        animate={{
          opacity: boundedResultVisible ? 1 : 0,
          scale: boundedResultVisible ? 1 : 0.92,
          y: boundedResultVisible ? 0 : 42,
        }}
        className="pointer-events-none absolute inset-0 z-[60]"
        data-lucky-wheel-result="paper"
        initial={false}
        transition={{ type: "spring", stiffness: 170, damping: 21 }}
      >
        <svg
          aria-hidden="true"
          className="absolute inset-0 size-full"
          viewBox="0 0 720 960"
        >
          <path
            d="M172 506c43-18 333-17 381 2 10 42 8 84-7 123-64 17-306 14-372-4-15-36-17-80-2-121Z"
            fill="rgba(75,43,20,0.16)"
          />
          <path
            d="M164 490c42-18 342-18 392 2 14 48 12 94-6 139-64 18-315 15-383-4-17-41-19-90-3-137Z"
            fill="#fff7df"
            stroke="#c99255"
            strokeWidth="3"
          />
          <path
            d="M194 518c64 9 249 8 332-3"
            fill="none"
            stroke="#e8c58d"
            strokeDasharray="6 8"
            strokeLinecap="round"
            strokeWidth="2"
          />
        </svg>
        <PageTextLayer
          className="z-[70]"
          layerName="lucky-wheel-result"
          nodes={resultTextNodes}
        />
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

function WheelOptionLabel({
  index,
  option,
  total,
}: {
  index: number;
  option: string;
  total: number;
}) {
  const slice = 360 / total;
  const angle = -90 + slice * (index + 0.5);
  const position = polar(wheelCenter, wheelCenter, 150, angle);
  const flip = angle > 90 && angle < 270;
  const textRotation = angle + (flip ? -90 : 90);

  return (
    <text
      dominantBaseline="middle"
      fill="#3b2b21"
      fontSize="20"
      fontWeight="700"
      textAnchor="middle"
      transform={`rotate(${textRotation} ${position.x} ${position.y})`}
      x={position.x}
      y={position.y}
    >
      {formatShortText(option, optionTextLimit)}
    </text>
  );
}

function createLuckyWheelTextNodes(
  page: MechanismRendererProps["page"],
  {
    hintHidden,
    optionsHidden,
    resultHidden,
    resultText,
    resultTextBinding,
    spinHintBinding,
    spinHintText,
    titleHidden,
    wheelOptionsBinding,
    wheelOptionsText,
    wheelTitleBinding,
    wheelTitleText,
  }: {
    hintHidden: boolean;
    optionsHidden: boolean;
    resultHidden: boolean;
    resultText: string;
    resultTextBinding: PageTextBinding;
    spinHintBinding: PageTextBinding;
    spinHintText: string;
    titleHidden: boolean;
    wheelOptionsBinding: PageTextBinding;
    wheelOptionsText: string;
    wheelTitleBinding: PageTextBinding;
    wheelTitleText: string;
  }
): {
  allTextNodes: PageTextLayerNode[];
  resultTextNodes: PageTextLayerNode[];
  stageTextNodes: PageTextLayerNode[];
} {
  const wheelOptionsNode = createTextNode(page, {
    binding: wheelOptionsBinding,
    hidden: optionsHidden,
    label: "转盘选项",
    text: wheelOptionsText,
    variant: "wheel-options",
  });
  const stageTextNodes: PageTextLayerNode[] = [
    createTextNode(page, {
      binding: wheelTitleBinding,
      hidden: titleHidden,
      label: "转盘标题",
      text: wheelTitleText,
      variant: "wheel-title",
    }),
    createTextNode(page, {
      binding: spinHintBinding,
      hidden: hintHidden,
      label: "转动提示",
      text: spinHintText,
      variant: "wheel-hint",
    }),
  ];
  const resultTextNodes: PageTextLayerNode[] = [
    createTextNode(page, {
      binding: resultTextBinding,
      hidden: resultHidden,
      label: "中奖纸条",
      text: resultText,
      variant: "wheel-result",
    }),
  ];

  return {
    allTextNodes: [...stageTextNodes, wheelOptionsNode, ...resultTextNodes],
    resultTextNodes,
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

function parseWheelOptions(text: string, resultText: string) {
  const options = text
    .split(/[\n,，、;；]/)
    .map((option) => option.trim())
    .filter(Boolean)
    .slice(0, 8);

  if (options.length >= 3) {
    return options;
  }

  return [
    resultText || "今日幸运",
    "小小奖励",
    "再近一点",
    "一起出发",
    "甜味补给",
    "秘密暗号",
  ];
}

function selectedIndexForResult(options: string[], resultText: string) {
  const normalizedResult = resultText.trim();

  if (!normalizedResult) {
    return 0;
  }

  const exactIndex = options.findIndex((option) => option === normalizedResult);

  if (exactIndex >= 0) {
    return exactIndex;
  }

  const fuzzyIndex = options.findIndex(
    (option) => normalizedResult.includes(option) || option.includes(normalizedResult)
  );

  return fuzzyIndex >= 0 ? fuzzyIndex : 0;
}

function angleFromEvent(
  event: PointerEvent<HTMLDivElement>,
  element: HTMLDivElement
) {
  const rect = element.getBoundingClientRect();
  const scaleX = 720 / rect.width;
  const scaleY = 960 / rect.height;
  const x = (event.clientX - rect.left) * scaleX - (wheel.x + wheelCenter);
  const y = (event.clientY - rect.top) * scaleY - (wheel.y + wheelCenter);

  return (Math.atan2(y, x) * 180) / Math.PI;
}

function segmentPath(index: number, total: number) {
  const slice = 360 / total;
  const startAngle = -90 + index * slice;
  const endAngle = startAngle + slice;
  const start = polar(wheelCenter, wheelCenter, 236, startAngle);
  const end = polar(wheelCenter, wheelCenter, 236, endAngle);
  const largeArcFlag = slice > 180 ? 1 : 0;

  return [
    `M ${wheelCenter} ${wheelCenter}`,
    `L ${start.x} ${start.y}`,
    `A 236 236 0 ${largeArcFlag} 1 ${end.x} ${end.y}`,
    "Z",
  ].join(" ");
}

function polar(cx: number, cy: number, radius: number, angle: number) {
  const radians = (angle * Math.PI) / 180;

  return {
    x: cx + Math.cos(radians) * radius,
    y: cy + Math.sin(radians) * radius,
  };
}

function targetRotationForIndex(index: number, total: number) {
  return -((index + 0.5) * (360 / total));
}

function positiveDelta(fromRotation: number, targetRotation: number) {
  const from = modulo(fromRotation, 360);
  const target = modulo(targetRotation, 360);
  return modulo(target - from, 360);
}

function normalizeAngleDelta(value: number) {
  return ((value + 540) % 360) - 180;
}

function modulo(value: number, divisor: number) {
  return ((value % divisor) + divisor) % divisor;
}

function spinEase(progress: number) {
  if (progress < 0.28) {
    return 0.16 * easeInCubic(progress / 0.28);
  }

  return 0.16 + 0.84 * easeOutCubic((progress - 0.28) / 0.72);
}

function easeInCubic(value: number) {
  return value * value * value;
}

function easeOutCubic(value: number) {
  return 1 - Math.pow(1 - value, 3);
}

function formatShortText(text: string, limit: number) {
  return Array.from(text.replace(/\s+/g, " ").trim()).slice(0, limit).join("");
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}
