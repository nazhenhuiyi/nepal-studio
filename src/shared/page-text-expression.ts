import {
  PAGE_TEXT_EMPHASIS_TREATMENTS,
  PAGE_TEXT_EXPRESSION_PRESETS,
  type PageTextEmphasis,
  type PageTextExpression,
  type PageTextExpressionPreset,
} from "./types/layout";

const expressionPresetSet = new Set<string>(PAGE_TEXT_EXPRESSION_PRESETS);
const emphasisTreatmentSet = new Set<string>(PAGE_TEXT_EMPHASIS_TREATMENTS);

export function isPageTextExpressionPreset(
  value: string | undefined
): value is PageTextExpressionPreset {
  return Boolean(value && expressionPresetSet.has(value));
}

export function normalizePageTextExpression(
  expression?: PageTextExpression
): PageTextExpression {
  const nextExpression: PageTextExpression = {};

  if (isPageTextExpressionPreset(expression?.preset)) {
    nextExpression.preset = expression.preset;
  }

  const emphasis = normalizePageTextEmphasis(expression?.emphasis);

  if (emphasis.length > 0) {
    nextExpression.emphasis = emphasis;
  }

  return nextExpression;
}

function normalizePageTextEmphasis(value: unknown): PageTextEmphasis[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((entry): PageTextEmphasis | null => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
        return null;
      }

      const candidate = entry as Partial<PageTextEmphasis>;
      const text = typeof candidate.text === "string" ? candidate.text.trim() : "";
      const treatment =
        typeof candidate.treatment === "string" &&
        emphasisTreatmentSet.has(candidate.treatment)
          ? candidate.treatment
          : null;

      if (!text || !treatment) {
        return null;
      }

      const occurrence =
        typeof candidate.occurrence === "number" &&
        Number.isFinite(candidate.occurrence)
          ? Math.max(1, Math.round(candidate.occurrence))
          : undefined;

      return {
        text,
        treatment,
        ...(occurrence && occurrence !== 1 ? { occurrence } : {}),
      };
    })
    .filter((entry): entry is PageTextEmphasis => Boolean(entry));
}
