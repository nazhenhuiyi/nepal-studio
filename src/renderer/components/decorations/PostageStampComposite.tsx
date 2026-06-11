import {
  getStampTemplate,
  normalizeStampComposition,
  stableStampJitter,
} from "@shared/postage-stamp-composition";
import type { StampComposition } from "@shared/types";
import { cn } from "@/lib/utils";

type PostageStampCompositeProps = {
  className?: string;
  composition?: StampComposition;
  contentSource?: string;
  decorationId: string;
  height: number;
  width: number;
};

type Rect = {
  height: number;
  radius: number;
  width: number;
  x: number;
  y: number;
};

type Circle = {
  cx: number;
  cy: number;
  r: number;
};

const CONTENT_TO_PERFORATION_GUTTER = 6;

export function PostageStampComposite({
  className,
  composition,
  contentSource,
  decorationId,
  height,
  width,
}: PostageStampCompositeProps) {
  const normalizedComposition = normalizeStampComposition(composition);
  const template = getStampTemplate(normalizedComposition.templateId);
  const idPrefix = safeSvgId(`stamp-${decorationId}`);
  const content = contentRect(template.contentWindow, width, height);
  const paperColor =
    normalizedComposition.backgroundColor || template.paperColor;
  const preserveAspectRatio = imagePreserveAspectRatio(
    normalizedComposition.imageFit,
    normalizedComposition.imagePosition
  );
  const holes = perforationHoles({
    height,
    seed: normalizedComposition.seed,
    width,
  });
  const edgeBand = paperEdgeBand(width, height);
  const edgeStrokeWidth = Math.max(0.45, Math.min(width, height) * 0.0026);
  const wearMarks = edgeWearMarks({
    height,
    seed: normalizedComposition.seed,
    width,
  });

  return (
    <svg
      aria-hidden="true"
      className={cn("block size-full overflow-visible", className)}
      data-postage-stamp-template={template.id}
      data-postage-stamp-family={template.family}
      data-postage-stamp-fit={normalizedComposition.imageFit ?? "contain"}
      role="img"
      viewBox={`0 0 ${width} ${height}`}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <mask
          id={`${idPrefix}-outer-mask`}
          maskUnits="userSpaceOnUse"
          x="0"
          y="0"
          width={width}
          height={height}
        >
          <rect
            width={width}
            height={height}
            rx={outerRadius(template.family, width, height)}
            fill="#fff"
          />
          {holes.map((hole, index) => (
            <circle
              key={`${hole.cx}-${hole.cy}-${index}`}
              cx={hole.cx}
              cy={hole.cy}
              r={hole.r}
              fill="#000"
            />
          ))}
        </mask>
        <clipPath id={`${idPrefix}-content-clip`}>
          <rect
            x={content.x}
            y={content.y}
            width={content.width}
            height={content.height}
            rx={content.radius}
          />
        </clipPath>
        <pattern
          id={`${idPrefix}-paper-grain`}
          width="18"
          height="18"
          patternUnits="userSpaceOnUse"
        >
          <rect width="18" height="18" fill="transparent" />
          <circle cx="3.5" cy="5" r="0.7" fill="#7d6754" opacity="0.12" />
          <circle cx="12.5" cy="3" r="0.45" fill="#7d6754" opacity="0.1" />
          <circle cx="9" cy="14" r="0.55" fill="#fffdf5" opacity="0.24" />
          <path
            d="M1 11 C5 10.2 9 11.8 17 10.5"
            fill="none"
            stroke="#8f7257"
            strokeWidth="0.35"
            opacity="0.08"
          />
        </pattern>
        <pattern
          id={`${idPrefix}-print-grain`}
          width="8"
          height="8"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="1.5" cy="2" r="0.45" fill="#3f342d" opacity="0.18" />
          <circle cx="6" cy="6.5" r="0.35" fill="#3f342d" opacity="0.12" />
        </pattern>
        <linearGradient id={`${idPrefix}-edge-top`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={template.frameColor} stopOpacity="0.045" />
          <stop offset="0.78" stopColor={template.frameColor} stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${idPrefix}-edge-bottom`} x1="0" x2="0" y1="1" y2="0">
          <stop offset="0" stopColor={template.frameColor} stopOpacity="0.075" />
          <stop offset="0.78" stopColor={template.frameColor} stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${idPrefix}-edge-left`} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor={template.frameColor} stopOpacity="0.045" />
          <stop offset="0.78" stopColor={template.frameColor} stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${idPrefix}-edge-right`} x1="1" x2="0" y1="0" y2="0">
          <stop offset="0" stopColor={template.frameColor} stopOpacity="0.065" />
          <stop offset="0.78" stopColor={template.frameColor} stopOpacity="0" />
        </linearGradient>
      </defs>

      <g
        data-postage-stamp-layer="outer-paper"
        mask={`url(#${idPrefix}-outer-mask)`}
      >
        <rect width={width} height={height} fill={paperColor} />
        <rect
          width={width}
          height={height}
          fill={`url(#${idPrefix}-paper-grain)`}
          opacity="0.58"
        />
        <g data-postage-stamp-layer="paper-edge">
          <rect
            x="0"
            y="0"
            width={width}
            height={edgeBand}
            fill={`url(#${idPrefix}-edge-top)`}
          />
          <rect
            x="0"
            y={height - edgeBand}
            width={width}
            height={edgeBand}
            fill={`url(#${idPrefix}-edge-bottom)`}
          />
          <rect
            x="0"
            y="0"
            width={edgeBand}
            height={height}
            fill={`url(#${idPrefix}-edge-left)`}
          />
          <rect
            x={width - edgeBand}
            y="0"
            width={edgeBand}
            height={height}
            fill={`url(#${idPrefix}-edge-right)`}
          />
        </g>
        <g
          clipPath={`url(#${idPrefix}-content-clip)`}
          data-postage-stamp-layer="content-window"
        >
          <rect
            x={content.x}
            y={content.y}
            width={content.width}
            height={content.height}
            fill="#efe3d1"
          />
          {contentSource ? (
            <image
              href={contentSource}
              x={content.x}
              y={content.y}
              width={content.width}
              height={content.height}
              preserveAspectRatio={preserveAspectRatio}
              data-postage-stamp-layer="content-image"
              style={{
                filter: "saturate(1.2) contrast(1.16) brightness(0.98)",
              }}
            />
          ) : (
            <PlaceholderContent content={content} accentColor={template.accentColor} />
          )}
          <rect
            x={content.x}
            y={content.y}
            width={content.width}
            height={content.height}
            fill={`url(#${idPrefix}-print-grain)`}
            opacity="0.06"
            data-postage-stamp-layer="print-grain"
          />
          <rect
            x={content.x}
            y={content.y}
            width={content.width}
            height={content.height}
            fill={paperColor}
            opacity="0.015"
            data-postage-stamp-layer="paper-wash"
          />
        </g>
        <g data-postage-stamp-layer="perforation-rim">
          {holes.map((hole, index) => (
            <circle
              key={`${hole.cx}-${hole.cy}-rim-${index}`}
              cx={hole.cx}
              cy={hole.cy}
              r={hole.r}
              fill="none"
              stroke={template.frameColor}
              strokeWidth={edgeStrokeWidth}
              opacity="0.035"
            />
          ))}
        </g>
        <g data-postage-stamp-layer="edge-wear">
          {wearMarks.map((mark, index) => (
            <path
              key={`${mark}-${index}`}
              d={mark}
              fill="none"
              stroke={template.frameColor}
              strokeLinecap="round"
              strokeWidth={edgeStrokeWidth}
              opacity="0.08"
            />
          ))}
        </g>
      </g>
    </svg>
  );
}

function PlaceholderContent({
  accentColor,
  content,
}: {
  accentColor: string;
  content: Rect;
}) {
  return (
    <g data-postage-stamp-layer="placeholder-content">
      <rect
        x={content.x}
        y={content.y}
        width={content.width}
        height={content.height}
        fill="#e8d4bb"
      />
      <path
        d={[
          `M ${content.x + content.width * 0.12} ${content.y + content.height * 0.68}`,
          `C ${content.x + content.width * 0.32} ${content.y + content.height * 0.36}`,
          `${content.x + content.width * 0.52} ${content.y + content.height * 0.76}`,
          `${content.x + content.width * 0.88} ${content.y + content.height * 0.38}`,
        ].join(" ")}
        fill="none"
        stroke={accentColor}
        strokeLinecap="round"
        strokeWidth={Math.max(2, Math.min(content.width, content.height) * 0.035)}
        opacity="0.5"
      />
      <circle
        cx={content.x + content.width * 0.28}
        cy={content.y + content.height * 0.28}
        r={Math.min(content.width, content.height) * 0.08}
        fill={accentColor}
        opacity="0.28"
      />
    </g>
  );
}

function contentRect(
  spec: {
    height: number;
    radius?: number;
    width: number;
    x: number;
    y: number;
  },
  width: number,
  height: number
): Rect {
  const safeInset = perforationSafeContentInset(width, height);
  const rawX = spec.x * width;
  const rawY = spec.y * height;
  const rawRight = rawX + spec.width * width;
  const rawBottom = rawY + spec.height * height;
  const x = Math.min(Math.max(rawX, safeInset), width / 2);
  const y = Math.min(Math.max(rawY, safeInset), height / 2);
  const right = Math.max(Math.min(rawRight, width - safeInset), x);
  const bottom = Math.max(Math.min(rawBottom, height - safeInset), y);

  return {
    height: bottom - y,
    radius: (spec.radius ?? 0) * Math.min(width, height),
    width: right - x,
    x,
    y,
  };
}

function imagePreserveAspectRatio(
  fit: StampComposition["imageFit"],
  position: StampComposition["imagePosition"]
) {
  const x = position?.x ?? 0.5;
  const y = position?.y ?? 0.5;
  const xAlign = x <= 0.33 ? "xMin" : x >= 0.67 ? "xMax" : "xMid";
  const yAlign = y <= 0.33 ? "YMin" : y >= 0.67 ? "YMax" : "YMid";
  const mode = fit === "cover" ? "slice" : "meet";

  return `${xAlign}${yAlign} ${mode}`;
}

function outerRadius(
  family: string,
  width: number,
  height: number
) {
  const shortSide = Math.min(width, height);

  if (family === "rounded") {
    return shortSide * 0.08;
  }

  if (family === "ticket") {
    return shortSide * 0.035;
  }

  return shortSide * 0.018;
}

function paperEdgeBand(width: number, height: number) {
  const shortSide = Math.min(width, height);

  return Math.max(3.5, Math.min(8, shortSide * 0.04));
}

function perforationSafeContentInset(width: number, height: number) {
  const shortSide = Math.min(width, height);
  const radius = perforationBaseRadius(shortSide);
  const maxPerforationRadius = radius * 1.05;
  const maxCutDepth = maxPerforationRadius + 0.95;

  return maxCutDepth + CONTENT_TO_PERFORATION_GUTTER;
}

function perforationBaseRadius(shortSide: number) {
  return Math.max(3.2, Math.min(8.2, shortSide * 0.038));
}

function perforationHoles({
  height,
  seed,
  width,
}: {
  height: number;
  seed?: number;
  width: number;
}): Circle[] {
  const shortSide = Math.min(width, height);
  const radius = perforationBaseRadius(shortSide);
  const targetSpacing = radius * 2.72;
  const holes: Circle[] = [];

  addEdgeHoles({
    crossLength: height,
    edgeLength: width,
    edgeSide: "start",
    horizontal: true,
    holes,
    radius,
    seed,
  });
  addEdgeHoles({
    crossLength: height,
    edgeLength: width,
    edgeSide: "end",
    horizontal: true,
    holes,
    radius,
    seed: (seed ?? 0) + 31,
  });
  addEdgeHoles({
    crossLength: width,
    edgeLength: height,
    edgeSide: "start",
    horizontal: false,
    holes,
    radius,
    seed: (seed ?? 0) + 61,
  });
  addEdgeHoles({
    crossLength: width,
    edgeLength: height,
    edgeSide: "end",
    horizontal: false,
    holes,
    radius,
    seed: (seed ?? 0) + 91,
  });

  return holes;

  function addEdgeHoles({
    crossLength,
    edgeLength,
    edgeSide,
    holes: target,
    horizontal,
    radius: holeRadius,
    seed: edgeSeed,
  }: {
    crossLength: number;
    edgeLength: number;
    edgeSide: "end" | "start";
    holes: Circle[];
    horizontal: boolean;
    radius: number;
    seed?: number;
  }) {
    const cornerInset = Math.min(
      edgeLength * 0.075,
      Math.max(holeRadius * 1.1, targetSpacing * 0.38)
    );
    const usableLength = Math.max(holeRadius * 4, edgeLength - cornerInset * 2);
    const count = Math.max(4, Math.round(usableLength / targetSpacing));
    const spacing = usableLength / count;

    for (let index = 0; index < count; index += 1) {
      const perforationRadius = clampNumber(
        holeRadius + stableStampJitter(edgeSeed, index + 17, holeRadius * 0.04),
        holeRadius * 0.94,
        holeRadius * 1.05
      );
      const cutDepth = clampNumber(
        perforationRadius *
          (0.94 + stableStampJitter(edgeSeed, index + 101, 0.035)) +
          Math.min(0.85, shortSide * 0.004),
        perforationRadius * 0.88,
        perforationRadius + 0.95
      );
      const cutOffset = perforationRadius - cutDepth;
      const fixedCoordinate =
        edgeSide === "start" ? -cutOffset : crossLength + cutOffset;
      const movingCoordinate =
        cornerInset +
        (index + 0.5) * spacing +
        stableStampJitter(edgeSeed, index, Math.min(0.55, spacing * 0.025));

      target.push(
        horizontal
          ? { cx: movingCoordinate, cy: fixedCoordinate, r: perforationRadius }
          : { cx: fixedCoordinate, cy: movingCoordinate, r: perforationRadius }
      );
    }
  }
}

function edgeWearMarks({
  height,
  seed,
  width,
}: {
  height: number;
  seed?: number;
  width: number;
}) {
  const count = 18;
  const marks: string[] = [];

  for (let index = 0; index < count; index += 1) {
    const edge = index % 4;
    const t = (index + 0.5) / count;
    const jitter = stableStampJitter(seed, index, 4);
    const length = 4 + Math.abs(stableStampJitter(seed, index + 23, 5));

    if (edge === 0) {
      const x = width * t;
      marks.push(`M ${x} ${2 + jitter} l ${length} ${stableStampJitter(seed, index + 7, 1.4)}`);
    } else if (edge === 1) {
      const y = height * t;
      marks.push(`M ${width - 2 + jitter} ${y} l ${stableStampJitter(seed, index + 9, 1.4)} ${length}`);
    } else if (edge === 2) {
      const x = width * (1 - t);
      marks.push(`M ${x} ${height - 2 + jitter} l ${-length} ${stableStampJitter(seed, index + 11, 1.4)}`);
    } else {
      const y = height * (1 - t);
      marks.push(`M ${2 + jitter} ${y} l ${stableStampJitter(seed, index + 13, 1.4)} ${-length}`);
    }
  }

  return marks;
}

function safeSvgId(value: string) {
  return value.replace(/[^a-zA-Z0-9_-]+/g, "-");
}

function clampNumber(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}
