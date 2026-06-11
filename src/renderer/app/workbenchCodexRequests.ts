import type { WorkbenchContextValue } from "./WorkbenchContext";

export function buildAssetVariantCodexRequest(
  input: Parameters<WorkbenchContextValue["requestProjectAssetVariant"]>[0]
) {
  return [
    "请使用 nepal-memory-asset-variants skill，把项目素材生成机关友好的派生道具。",
    "源图已经作为本轮参考图附件提供；按 skill 判断生成方向，生成后用 registerGeneratedAssets 登记。",
    "如果本轮给出 pageDecorationPlacement，先登记生成素材，再用页面草稿或布局工具把返回的 assetId 放到页面装饰层。",
    "",
    "输入：",
    `- referenceImage/sourceAssetIds: ${JSON.stringify([input.sourceAssetId])}`,
    `- outputCapability: ${input.outputCapability}`,
    `- title: ${input.title}`,
    `- userRequest: ${input.userRequest}`,
    input.target
      ? `- target: pageId=${input.target.pageId}, slotId=${input.target.slotId}`
      : "- target: 无，只创建派生素材，不绑定机关",
    input.decorationTarget
      ? [
          `- pageDecorationPlacement: pageId=${input.decorationTarget.pageId}, kind=${input.decorationTarget.kind}`,
          input.decorationTarget.anchor
            ? `- pageDecorationAnchor: ${JSON.stringify(input.decorationTarget.anchor)}`
            : "- pageDecorationAnchor: 整页",
          input.decorationTarget.placement
            ? `- pageDecorationPlacementBox: ${JSON.stringify(input.decorationTarget.placement)}`
            : "- pageDecorationPlacementBox: 由页面布局工具选择",
          input.decorationTarget.kind === "postage-stamp"
            ? "- postageStampComposition: assetRef 指向生成内容图；decorationAssetId 写模板 id；stampComposition 使用内容图比例选择模板。"
            : "",
        ].join("\n")
      : "- pageDecorationPlacement: 无",
  ].join("\n");
}

export function buildProjectAssetGenerationCodexRequest(
  input: Parameters<WorkbenchContextValue["requestProjectAssetGeneration"]>[0]
) {
  const metadataPlan = buildProjectAssetGenerationMetadataPlan(input);
  const metadataScope = input.outputCapability
    ? "本轮已经给出登记 metadata；可直接按 skill 内的统一 generation prompt 参考文档组织 image_gen prompt。"
    : "本轮只给出用户请求和来源；请由你按 skill 判断 outputCapability，并在 registerGeneratedAssets 时显式传入。不要调用工具做文本推断。";

  return [
    "请使用 nepal-memory-asset-variants skill 的统一生成工作流，为当前记忆书生成一个 AI 派生视觉素材。",
    metadataScope,
    "",
    "登记 metadata 草案（不含 prompt）：",
    metadataPlan,
    "",
    "流程：直接调用 image_gen；按 skill 的统一生成工作流保存、后处理，并用 registerGeneratedAssets 登记。",
  ].join("\n");
}

function buildProjectAssetGenerationMetadataPlan(
  input: Parameters<WorkbenchContextValue["requestProjectAssetGeneration"]>[0]
) {
  const metadata = {
    userRequest: input.userRequest,
    sourceAssetIds: input.sourceAssetIds ?? [],
    ...(input.title ? { title: input.title } : {}),
    ...(input.outputCapability
      ? { outputCapability: input.outputCapability }
      : {}),
    ...(typeof input.transparentBackground === "boolean"
      ? { transparentBackground: input.transparentBackground }
      : {}),
  };

  return JSON.stringify(metadata, null, 2);
}
