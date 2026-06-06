import type { Asset } from "./types/asset";
import type {
  StampComposition,
  StampImageFit,
  StampTemplateId,
} from "./types/layout";

export const STAMP_TEMPLATE_IDS = [
  "square-commemorative",
  "landscape-classic",
  "portrait-classic",
  "wide-ticket",
  "narrow-portrait",
] as const satisfies StampTemplateId[];

export const STAMP_IMAGE_FITS = [
  "contain",
  "cover",
] as const satisfies StampImageFit[];

export type StampTemplateFamily = "perforated" | "rounded" | "ticket";

export type StampContentWindowSpec = {
  height: number;
  radius?: number;
  width: number;
  x: number;
  y: number;
};

export type StampTemplate = {
  accentColor: string;
  aspectRatioRange: [number, number];
  contentWindow: StampContentWindowSpec;
  defaultLongSide: number;
  fallbackRatio: number;
  family: StampTemplateFamily;
  frameColor: string;
  id: StampTemplateId;
  marginRatio: number;
  paperColor: string;
  title: string;
};

const stampSizeBounds = {
  maxHeight: 220,
  maxWidth: 260,
  minHeight: 72,
  minWidth: 96,
};

export const stampTemplates: StampTemplate[] = [
  {
    accentColor: "#bb6f53",
    aspectRatioRange: [0.86, 1.18],
    contentWindow: { x: 0.14, y: 0.16, width: 0.72, height: 0.62, radius: 0.03 },
    defaultLongSide: 168,
    fallbackRatio: 1,
    family: "perforated",
    frameColor: "#8b6246",
    id: "square-commemorative",
    marginRatio: 0.085,
    paperColor: "#f5efe2",
    title: "方形纪念票",
  },
  {
    accentColor: "#4d7f8d",
    aspectRatioRange: [1.18, 1.9],
    contentWindow: { x: 0.11, y: 0.15, width: 0.78, height: 0.62, radius: 0.025 },
    defaultLongSide: 204,
    fallbackRatio: 4 / 3,
    family: "perforated",
    frameColor: "#536f72",
    id: "landscape-classic",
    marginRatio: 0.075,
    paperColor: "#f3eddf",
    title: "横版经典票",
  },
  {
    accentColor: "#94608a",
    aspectRatioRange: [0.55, 0.86],
    contentWindow: { x: 0.14, y: 0.13, width: 0.72, height: 0.68, radius: 0.026 },
    defaultLongSide: 184,
    fallbackRatio: 3 / 4,
    family: "perforated",
    frameColor: "#725f84",
    id: "portrait-classic",
    marginRatio: 0.082,
    paperColor: "#f6efe6",
    title: "竖版经典票",
  },
  {
    accentColor: "#9b6c33",
    aspectRatioRange: [1.9, Number.POSITIVE_INFINITY],
    contentWindow: { x: 0.09, y: 0.2, width: 0.82, height: 0.58, radius: 0.018 },
    defaultLongSide: 240,
    fallbackRatio: 7 / 3,
    family: "ticket",
    frameColor: "#7f633c",
    id: "wide-ticket",
    marginRatio: 0.06,
    paperColor: "#f4ead8",
    title: "长条票根票",
  },
  {
    accentColor: "#5f7d5b",
    aspectRatioRange: [0, 0.55],
    contentWindow: { x: 0.18, y: 0.1, width: 0.64, height: 0.76, radius: 0.022 },
    defaultLongSide: 198,
    fallbackRatio: 0.44,
    family: "rounded",
    frameColor: "#637653",
    id: "narrow-portrait",
    marginRatio: 0.095,
    paperColor: "#f1eadb",
    title: "窄竖贴票",
  },
];

export const defaultStampTemplateId =
  "square-commemorative" satisfies StampTemplateId;

export function aspectRatioFromAsset(
  asset?: Pick<Asset, "file"> | null
): number | undefined {
  const width = asset?.file?.width;
  const height = asset?.file?.height;

  if (!width || !height || width <= 0 || height <= 0) {
    return undefined;
  }

  return width / height;
}

export function chooseStampTemplateId(
  ratio: number | undefined
): StampTemplateId {
  if (!ratio || !Number.isFinite(ratio) || ratio <= 0) {
    return defaultStampTemplateId;
  }

  if (ratio >= 1.9) {
    return "wide-ticket";
  }

  if (ratio >= 1.18) {
    return "landscape-classic";
  }

  if (ratio >= 0.86) {
    return "square-commemorative";
  }

  if (ratio >= 0.55) {
    return "portrait-classic";
  }

  return "narrow-portrait";
}

export function defaultStampSizeForAsset(
  asset?: Pick<Asset, "file"> | null
) {
  const ratio = aspectRatioFromAsset(asset);
  const template = getStampTemplate(chooseStampTemplateId(ratio));

  return defaultStampSize(template, ratio);
}

export function defaultStampSizeForTemplate(templateId: StampTemplateId) {
  const template = getStampTemplate(templateId);

  return defaultStampSize(template, template.fallbackRatio);
}

export function defaultStampSize(
  template: StampTemplate,
  ratio: number | undefined
) {
  const safeRatio =
    ratio && Number.isFinite(ratio) && ratio > 0 ? ratio : template.fallbackRatio;
  const longSide = template.defaultLongSide;
  const rawSize =
    safeRatio >= 1
      ? {
          height: Math.round(longSide / safeRatio),
          width: longSide,
        }
      : {
          height: longSide,
          width: Math.round(longSide * safeRatio),
        };

  return {
    height: clampNumber(rawSize.height, stampSizeBounds.minHeight, stampSizeBounds.maxHeight),
    width: clampNumber(rawSize.width, stampSizeBounds.minWidth, stampSizeBounds.maxWidth),
  };
}

export function createDefaultStampComposition(
  asset?: Pick<Asset, "file" | "id"> | null
): StampComposition {
  const ratio = aspectRatioFromAsset(asset);
  const templateId = chooseStampTemplateId(ratio);
  const template = getStampTemplate(templateId);

  return {
    backgroundColor: template.paperColor,
    imageFit: "contain",
    imagePosition: { x: 0.5, y: 0.5 },
    seed: stampSeedFromString(asset?.id ?? templateId),
    templateId,
  };
}

export function normalizeStampComposition(
  value: unknown,
  asset?: Pick<Asset, "file" | "id"> | null
): StampComposition {
  const fallback = createDefaultStampComposition(asset);
  const record = isRecord(value) ? value : {};
  const templateId = isStampTemplateId(record.templateId)
    ? record.templateId
    : fallback.templateId;
  const template = getStampTemplate(templateId);
  const imageFit = record.imageFit === "cover" ? "cover" : "contain";
  const imagePosition = isRecord(record.imagePosition)
    ? {
        x: clampNumber(numberOrFallback(record.imagePosition.x, 0.5), 0, 1),
        y: clampNumber(numberOrFallback(record.imagePosition.y, 0.5), 0, 1),
      }
    : fallback.imagePosition;
  const seed = Number.isFinite(record.seed)
    ? Math.max(0, Math.round(Number(record.seed)))
    : fallback.seed;
  const backgroundColor =
    typeof record.backgroundColor === "string" && record.backgroundColor.trim()
      ? record.backgroundColor.trim()
      : template.paperColor;

  return {
    backgroundColor,
    imageFit,
    imagePosition,
    seed,
    templateId,
  };
}

export function getStampTemplate(templateId: string | undefined) {
  return (
    stampTemplates.find((template) => template.id === templateId) ??
    stampTemplates[0]
  );
}

export function isStampTemplateId(value: unknown): value is StampTemplateId {
  return (
    typeof value === "string" &&
    STAMP_TEMPLATE_IDS.includes(value as StampTemplateId)
  );
}

export function stampSeedFromString(value: string) {
  let hash = 2166136261;

  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
}

export function stableStampJitter(
  seed: number | undefined,
  index: number,
  amount: number
) {
  const safeSeed = seed ?? 0;
  const mixed = Math.imul(safeSeed ^ Math.imul(index + 1, 2654435761), 2246822519);
  const normalized = ((mixed >>> 0) % 1000) / 999;

  return (normalized - 0.5) * amount * 2;
}

function clampNumber(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function numberOrFallback(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
