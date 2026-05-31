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
    "源图已经作为本轮图片附件提供；具体生成、保存、透明抠图和登记流程以该 skill 为准。recipe 是通用视觉变体建议，不要因为 target 是某个 slot 就把该 slot 的外观或硬件生成进图片。",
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
    "",
    "边界：不要在 Electron 或 Node 里直接调用 OpenAI Images API；生成图只作为视觉道具，不作为事实来源。",
    "保存：image_gen 输出必须先复制或移动到项目内 tmp/imagegen/；登记时 generatedFilePath 只能传 tmp/imagegen/...，不要直接写 assets/generated。",
    "长命令：如果 exec_command 返回 process running with session ID，必须继续 poll 到命令退出，不能停在半路。",
    "完成标准：必须拿到登记工具返回的 asset id；没有登记成功前，不要说已经加入当前项目素材库。",
    "页面：如果传入 decorationTarget，请在登记时一并传入，让登记工具把生成素材作为页面装饰贴上；不要手改 project.json。",
    "如确实需要额外改页面文案或结构，必须使用 app tools 的页面写入流程。",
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
    "流程：直接调用 image_gen；把最终文件保存到当前项目 tmp/imagegen/；按 skill 的素材生成登记 lane 判断单张或批量登记。",
    "登记：把上面的图片生成 prompt 原文作为 prompt 字段传入。未拿到登记工具返回的 asset id 前，不要说已经加入当前项目素材库。",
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
      ? "Use the attached reference images only for style, palette, material, shape, or portrait guidance; do not treat them as memory evidence."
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
    "Avoid readable text, dates, names, logos, watermarks, official document marks, UI, page hardware, and invented private memory facts. Nepal Studio will add editable text later.",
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
    referenceFiles:
      input.referenceFiles?.map((file) => file.name || "image") ?? [],
    title: input.title || "由登记工具推断",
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
