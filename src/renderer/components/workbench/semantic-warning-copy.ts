import type {
  Field,
  NepalProjectDocument,
  ProjectValidation,
} from "@shared/types";

export type SemanticWarningCopy = {
  code: string;
  detail: string;
  title: string;
};

export function describeSemanticWarnings(
  codes: string[],
  projectDocument: NepalProjectDocument | null
): SemanticWarningCopy[] {
  return codes.map((code) => describeSemanticWarning(code, projectDocument));
}

export function describeSemanticWarning(
  code: string,
  projectDocument: NepalProjectDocument | null
): SemanticWarningCopy {
  const assetTitleMatch = /^asset\.([^.]+)\.title\.generic$/u.exec(code);

  if (assetTitleMatch) {
    return {
      code,
      title: `素材标题像占位词：${assetLabel(assetTitleMatch[1], projectDocument)}`,
      detail: "把素材标题改成可直接展示的具体画面或记忆短句。",
    };
  }

  if (code.startsWith("text.duplicate:")) {
    return {
      code,
      title: "页面里有重复可见文字",
      detail: `重复位置：${formatDuplicateTextPaths(code)}。改成各自有信息量的句子。`,
    };
  }

  switch (code) {
    case "page.title.generic":
      return {
        code,
        title: "页面标题像占位词",
        detail: "把页面标题改成能表达这一页记忆角色的短句。",
      };
    case "slot.accordionItems.emptyFolds":
      return {
        code,
        title: "风琴页可能出现空折页",
        detail: "补足 5 张素材或 5 段折页文案，避免展开后留白。",
      };
    case "slot.cardNote.repeatedAcrossPocketItems":
      return {
        code,
        title: "口袋卡片会重复同一句",
        detail: "如果每张照片需要不同文字，改用风琴页或换成只适合共享文案的口袋页。",
      };
    case "project.missing":
      return {
        code,
        title: "项目信息缺失",
        detail: "检查 project.json 的 project 字段是否仍然存在。",
      };
    default:
      return {
        code,
        title: "未识别的质检提示",
        detail: `质检代码：${code}`,
      };
  }
}

export function countSemanticQualityWarnings(
  validation: ProjectValidation | null
) {
  if (!validation) {
    return 0;
  }

  return (
    validation.globalWarnings.length +
    validation.pageResults.reduce(
      (count, pageResult) => count + pageResult.semanticWarnings.length,
      0
    )
  );
}

function assetLabel(
  assetId: string,
  projectDocument: NepalProjectDocument | null
) {
  const asset = projectDocument?.assets.find((candidate) => candidate.id === assetId);
  const title = asset ? fieldText(asset.title) : "";

  return title || asset?.file?.path || assetId;
}

function fieldText(field?: Field<string>) {
  return typeof field?.value === "string" ? field.value.trim() : "";
}

function formatDuplicateTextPaths(code: string) {
  const paths = code
    .slice("text.duplicate:".length)
    .split(",")
    .map((path) => formatWarningPath(path.trim()))
    .filter(Boolean);

  return paths.length > 0 ? paths.join(" / ") : "页面可见文案";
}

function formatWarningPath(path: string) {
  if (path === "page.title") {
    return "页面标题";
  }

  const slotMatch = /^slot\.(.+)$/u.exec(path);

  if (slotMatch) {
    return `${slotMatch[1]} 文案`;
  }

  return path;
}
