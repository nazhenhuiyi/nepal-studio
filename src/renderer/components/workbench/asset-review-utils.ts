import type { Asset, Field, ProjectValidation } from "@shared/types";
import {
  countValidationItems,
  fieldText,
  getMemoryEvidenceAssets,
} from "./workbench-metrics";

export type AssetReviewFieldKey = "title" | "description" | "text" | "dateHint";

export type AssetReviewItem = {
  assetId: string;
  assetLabel: string;
  fieldKey: AssetReviewFieldKey;
  fieldLabel: string;
  id: string;
  value: string;
};

const assetReviewFieldLabels: Record<AssetReviewFieldKey, string> = {
  title: "标题",
  description: "描述",
  text: "文字",
  dateHint: "日期线索",
};

export function getAssetReviewItems(assets: Asset[]): AssetReviewItem[] {
  return assets.flatMap((asset, assetIndex) => {
    const assetLabel =
      fieldText(asset.title) || `素材 ${assetIndex + 1}`;

    return ([
      "title",
      "description",
      "text",
      "dateHint",
    ] satisfies AssetReviewFieldKey[])
      .map((fieldKey) => {
        const field = assetField(asset, fieldKey);

        if (!field || field.origin !== "ai" || field.confirmedByUser) {
          return null;
        }

        return {
          assetId: asset.id,
          assetLabel,
          fieldKey,
          fieldLabel: assetReviewFieldLabels[fieldKey],
          id: `${asset.id}:${fieldKey}`,
          value: field.value,
        } satisfies AssetReviewItem;
      })
      .filter((item): item is AssetReviewItem => Boolean(item));
  });
}

export function reviewTextareaRows(fieldKey: AssetReviewFieldKey) {
  return fieldKey === "description" || fieldKey === "text" ? 4 : 2;
}

export function confirmAssetField(
  asset: Asset,
  key: AssetReviewFieldKey,
  value: string
): Asset {
  const field = assetField(asset, key);

  if (!field) {
    return asset;
  }

  const nextField: Field<string> = {
    ...field,
    value,
    origin: value === field.value ? field.origin : "user",
    confirmedByUser: true,
  };

  return {
    ...asset,
    [key]: nextField,
  };
}

export function getAssetNextStep(
  assets: Asset[],
  validation: ProjectValidation | null
) {
  const memoryAssets = getMemoryEvidenceAssets(assets);
  const userAssetCount = assets.filter((asset) => asset.origin === "user").length;
  const missingAssetCount = countValidationItems(validation, "missingAssets");
  const reviewCount = getAssetReviewItems(assets).length;

  if (assets.length < 5) {
    return {
      title: "补充：真实素材",
      body: `${assets.length}/5 条素材，可包含照片、聊天、票据、地点或文字。`,
      prompt: "先给 3-5 个素材，哪怕不完整也可以。",
    };
  }

  if (userAssetCount === 0) {
    return {
      title: "确认素材来源",
      body: "当前素材还没有明确标记为用户来源。",
      prompt: "确认哪些素材来自用户，哪些只是 AI 的整理或装饰建议。",
    };
  }

  if (memoryAssets.length < 3) {
    return {
      title: "补充：记忆片段",
      body: `${memoryAssets.length}/3 条可引用的真实记忆线索。`,
      prompt: "补一段小事：当时发生了什么、谁在场、为什么你记得？",
    };
  }

  if (missingAssetCount > 0) {
    return {
      title: "处理素材引用异常",
      body: `还有 ${missingAssetCount} 个页面素材引用需要修正。`,
      prompt: "检查页面中缺失或失效的素材引用，换成现有素材或重新绑定。",
    };
  }

  if (reviewCount > 0) {
    return {
      title: "确认素材文案",
      body: `还有 ${reviewCount} 个 AI 整理字段需要确认。`,
      prompt: "逐条确认标题、描述、文字和日期线索是否符合真实记忆。",
    };
  }

  return {
    title: "素材已经够进入编排",
    body: "现在可以重点检查来源、标签和建议用途是否符合真实记忆。",
    prompt: "确认哪些素材来自用户，哪些只是 AI 的整理或装饰建议。",
  };
}

function assetField(asset: Asset, key: AssetReviewFieldKey) {
  return asset[key] as Field<string> | undefined;
}
