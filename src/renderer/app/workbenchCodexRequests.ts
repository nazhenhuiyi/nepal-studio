import {
  CHROMA_KEY_CUTOUT_PROMPT,
  CHROMA_KEY_NO_ALPHA_PROMPT,
  CHROMA_KEY_SUBJECT_AVOIDANCE_PROMPT,
  assetCapabilityDefaultsToAlphaOutput,
} from "@shared/asset-recipes";
import type { AssetCapability } from "@shared/types";
import type { WorkbenchContextValue } from "./WorkbenchContext";

export function buildAssetVariantCodexRequest(
  input: Parameters<WorkbenchContextValue["requestProjectAssetVariant"]>[0]
) {
  return [
    "请使用 nepal-memory-asset-variants skill，把项目素材生成机关友好的派生道具。",
    "源图已经作为本轮图片附件提供；具体生成、保存、透明抠图和登记流程以该 skill 为准。",
    "",
    "输入：",
    `- sourceAssetId: ${input.sourceAssetId}`,
    `- recipeId: ${input.recipeId}`,
    input.target
      ? `- target: pageId=${input.target.pageId}, slotId=${input.target.slotId}`
      : "- target: 无，只创建派生素材，不绑定机关",
    input.decorationTarget
      ? [
          `- decorationTarget: pageId=${input.decorationTarget.pageId}, kind=${input.decorationTarget.kind}`,
          input.decorationTarget.anchor
            ? `- decorationAnchor: ${JSON.stringify(input.decorationTarget.anchor)}`
            : "- decorationAnchor: 整页",
          input.decorationTarget.placement
            ? `- decorationPlacement: ${JSON.stringify(input.decorationTarget.placement)}`
            : "- decorationPlacement: 使用登记工具默认位置",
        ].join("\n")
      : "- decorationTarget: 无",
  ].join("\n");
}

export function buildProjectAssetGenerationCodexRequest(
  input: Parameters<WorkbenchContextValue["requestProjectAssetGeneration"]>[0]
) {
  const imagePrompt = buildProjectAssetImagePrompt(input);
  const metadataPlan = buildProjectAssetGenerationMetadataPlan(input);

  return [
    "请使用 nepal-memory-asset-variants skill 的“项目生成素材”流程，为当前记忆书生成一个 AI 派生视觉素材。",
    "本轮已经给出最终 image_gen prompt 和登记 metadata；不要再走准备 lane。",
    "",
    "图片生成 prompt：",
    imagePrompt,
    "",
    "登记 metadata（不含 prompt）：",
    metadataPlan,
    "",
    "流程：直接调用 image_gen；按 skill 的项目生成素材流程保存、后处理和登记。",
    "登记：把上面的图片生成 prompt 原文作为 prompt 字段传入。",
  ].join("\n");
}

function buildProjectAssetImagePrompt(
  input: Parameters<WorkbenchContextValue["requestProjectAssetGeneration"]>[0]
) {
  const outputCapability = input.outputCapability ?? inferProjectAssetCapability(input);
  const wantsAlpha = projectGenerationWantsAlpha(input, outputCapability);
  const sourceGuidance = [
    input.sourceAssetIds?.length
      ? "Use the attached project-asset images as source visuals to preserve the user's selected subject."
      : "",
    input.referenceFiles?.length
      ? "Use the attached reference images for style, palette, material, shape, or portrait guidance."
      : "",
  ]
    .filter(Boolean)
    .join(" ");
  const outputGuidance = wantsAlpha
    ? [
        "For stickers, stamps, postmarks, magnets, paper dolls, portrait characters, and other cutout-like assets: make the object suitable for final alpha PNG registration.",
        CHROMA_KEY_CUTOUT_PROMPT,
        CHROMA_KEY_SUBJECT_AVOIDANCE_PROMPT,
        CHROMA_KEY_NO_ALPHA_PROMPT,
        "Keep the outer contour crisp with generous padding and no busy surroundings.",
      ].join(" ")
    : "For rectangular cards, labels, scenes, textures, and background assets: keep the background intentional and non-transparent; do not create a removable pale square around a small object.";

  return [
    "Create the requested AI-derived visual asset or asset set for a handmade digital memory book.",
    `User request: ${input.userRequest}`,
    input.title ? `Asset title intent: ${input.title}.` : "",
    sourceGuidance ||
      "If images are attached, use them only as visual references for the requested asset.",
    projectAssetCapabilityPromptHint(outputCapability),
    outputGuidance,
    "For page-sized paper, letter paper, cards, labels, and background textures, prefer a clean warm-white paper base aligned with the app's mechanism pages; avoid yellowed kraft paper, aged parchment, or heavy sepia wash unless explicitly requested.",
    "Avoid readable text, dates, names, logos, watermarks, official document marks, UI, and page hardware. Nepal Studio will add editable text later.",
  ]
    .filter(Boolean)
    .join(" ");
}

function buildProjectAssetGenerationMetadataPlan(
  input: Parameters<WorkbenchContextValue["requestProjectAssetGeneration"]>[0]
) {
  const outputCapability = input.outputCapability ?? inferProjectAssetCapability(input);
  const wantsAlpha = projectGenerationWantsAlpha(input, outputCapability);
  const metadata = {
    userRequest: input.userRequest,
    sourceAssetIds: input.sourceAssetIds ?? [],
    ...(input.title ? { title: input.title } : {}),
    outputCapability,
    transparentBackground: wantsAlpha,
  };

  return JSON.stringify(metadata, null, 2);
}

function projectGenerationWantsAlpha(
  input: Parameters<WorkbenchContextValue["requestProjectAssetGeneration"]>[0],
  outputCapability: AssetCapability
) {
  return (
    assetCapabilityDefaultsToAlphaOutput(outputCapability) ||
    input.transparentBackground === true
  );
}

function inferProjectAssetCapability(
  input: Parameters<WorkbenchContextValue["requestProjectAssetGeneration"]>[0]
): AssetCapability {
  const text = `${input.userRequest} ${input.title ?? ""}`.toLowerCase();

  if (/(background|scene|texture|paper|背景|纹理|底纸|信纸|场景)/u.test(text)) {
    return "background-scene";
  }

  if (/(magnet|冰箱贴)/u.test(text)) {
    return "magnet-card";
  }

  if (/(stamp|postmark|postage|邮票|邮戳|纪念章)/u.test(text)) {
    return "stamp";
  }

  if (/(card|label|卡片|标签)/u.test(text)) {
    return "label-card";
  }

  return "transparent-cutout";
}

function projectAssetCapabilityPromptHint(capability: AssetCapability) {
  switch (capability) {
    case "background-scene":
      return "Make it a complete rectangular background or paper texture suitable for page placement, with off-white paper as the default base.";
    case "magnet-card":
      return "Make it feel like a chunky handmade fridge magnet or small framed keepsake.";
    case "stamp":
      return "Make it a fictional decorative stamp, postmark, or postage-inspired keepsake, clearly not an official postal item.";
    case "label-card":
      return "Make it a small handmade label card or decorative paper card.";
    default:
      return "Make it a standalone decorative object with a clear silhouette and handmade paper or marker texture.";
  }
}
