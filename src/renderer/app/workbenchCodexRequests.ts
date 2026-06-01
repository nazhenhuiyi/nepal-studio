import { assetCapabilityDefaultsToAlphaOutput } from "@shared/asset-recipes";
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
  const metadataPlan = buildProjectAssetGenerationMetadataPlan(input);

  return [
    "请使用 nepal-memory-asset-variants skill 的“项目生成素材”流程，为当前记忆书生成一个 AI 派生视觉素材。",
    "本轮已经给出登记 metadata；不要再走准备流程。请按 skill 内的项目生成 prompt 参考文档组织 image_gen prompt。",
    "",
    "登记 metadata（不含 prompt）：",
    metadataPlan,
    "",
    "流程：直接调用 image_gen；按 skill 的项目生成素材流程保存、后处理和登记。",
  ].join("\n");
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

  if (/(scene|landscape|sky|window view|场景|风景|窗后|夜景|星空)/u.test(text)) {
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
