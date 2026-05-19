import type {
  CanvasPaperPresetId,
  NepalProjectDocument,
  Page,
} from "@shared/types";

export type CanvasPaperPreset = {
  id: CanvasPaperPresetId;
  description: string;
  label: string;
  swatch: string;
  variables: Record<string, string>;
};

export const canvasPaperPresets: CanvasPaperPreset[] = [
  {
    id: "clean",
    description: "干净浅底，适合照片和文字密集页。",
    label: "纸白",
    swatch: "#f6f2e8",
    variables: {
      "--paper": "oklch(0.99 0.004 88)",
      "--paper-edge-shadow": "rgba(86, 61, 29, 0.07)",
      "--paper-speck-opacity": "0.14",
      "--paper-texture-opacity": "0.26",
      "--paper-texture-size": "430px 430px",
      "--paper-wash-bottom": "rgba(244, 239, 226, 0.5)",
      "--paper-wash-top": "rgba(255, 255, 251, 0.92)",
    },
  },
  {
    id: "warm",
    description: "温暖手账纸感，适合作为默认内页。",
    label: "暖纸",
    swatch: "#efe3c7",
    variables: {
      "--paper": "oklch(0.962 0.02 88)",
      "--paper-edge-shadow": "rgba(86, 61, 29, 0.14)",
      "--paper-speck-opacity": "0.32",
      "--paper-texture-opacity": "0.46",
      "--paper-texture-size": "360px 360px",
      "--paper-wash-bottom": "rgba(232, 215, 185, 0.72)",
      "--paper-wash-top": "rgba(255, 250, 236, 0.82)",
    },
  },
  {
    id: "aged",
    description: "更重的纤维和旧纸色，适合回忆感页面。",
    label: "旧纸",
    swatch: "#d9bf8b",
    variables: {
      "--paper": "oklch(0.84 0.07 80)",
      "--paper-edge-shadow": "rgba(86, 55, 22, 0.3)",
      "--paper-speck-opacity": "0.52",
      "--paper-texture-opacity": "0.68",
      "--paper-texture-size": "320px 320px",
      "--paper-wash-bottom": "rgba(183, 139, 70, 0.4)",
      "--paper-wash-top": "rgba(246, 224, 176, 0.72)",
    },
  },
  {
    id: "plain",
    description: "保留纸色，关闭纤维和颗粒。",
    label: "无纹理",
    swatch: "#f6f2e8",
    variables: {
      "--paper": "oklch(0.985 0.007 88)",
      "--paper-edge-shadow": "rgba(86, 61, 29, 0.08)",
      "--paper-speck-opacity": "0",
      "--paper-texture-opacity": "0",
      "--paper-texture-size": "520px auto",
      "--paper-wash-bottom": "rgba(255, 255, 255, 0)",
      "--paper-wash-top": "rgba(255, 255, 255, 0.65)",
    },
  },
];

export function getCanvasPaperPreset(presetId?: string): CanvasPaperPreset {
  return (
    canvasPaperPresets.find((preset) => preset.id === presetId) ??
    canvasPaperPresets.find((preset) => preset.id === "warm") ??
    canvasPaperPresets[0]
  );
}

export function resolveCanvasPaperPreset(
  page: Page | null,
  projectDocument: NepalProjectDocument | null
): CanvasPaperPreset {
  return getCanvasPaperPreset(
    page?.layout?.paperPresetId ?? projectDocument?.theme?.paperPresetId ?? "warm"
  );
}

export function getProjectPaperPresetId(
  projectDocument: NepalProjectDocument | null
): CanvasPaperPresetId {
  return getCanvasPaperPreset(projectDocument?.theme?.paperPresetId).id;
}

export function getPagePaperPresetId(page: Page): CanvasPaperPresetId | "inherit" {
  return page.layout?.paperPresetId ?? "inherit";
}
