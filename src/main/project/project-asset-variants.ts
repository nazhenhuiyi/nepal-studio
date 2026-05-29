import { copyFile, mkdir, rm, stat } from "node:fs/promises";
import path from "node:path";
import {
  getAssetRecipe,
  renderAssetRecipePrompt,
  type AssetRecipe,
} from "@shared/asset-recipes";
import {
  addAssetToMechanismAssetGroup,
  replacePageInProjectDocument,
  updateMechanismAssetSlotIds,
} from "@shared/mechanisms/asset-slots";
import { getMechanismTemplate } from "@shared/mechanisms/templates";
import type {
  Asset,
  AssetCapability,
  AssetSuggestedUse,
  AssetType,
  Field,
  MechanismAssetSlot,
  NepalProjectDocument,
  Page,
} from "@shared/types";
import {
  createTimestampedId,
  normalizeRelativePath,
} from "../common/normalization";
import {
  assertInsideDirectory,
  assertProjectId,
  getProjectDirectory,
} from "./project-paths";
import {
  readProjectDocument,
  writeProjectDocument,
} from "./project-document-store";

const SUPPORTED_SOURCE_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);
const REGISTERED_VARIANT_MIME_TYPE = "image/png";

export async function prepareProjectAssetVariantRecipe(
  dataDirectory: string,
  projectId: unknown,
  input: unknown
): Promise<ProjectAssetVariantRecipePreparation> {
  const normalizedProjectId = normalizeProjectId(projectId);
  const normalizedInput = normalizeVariantInput(input);
  const projectDirectory = getProjectDirectory(dataDirectory, normalizedProjectId);
  const document = await readProjectDocument(dataDirectory, normalizedProjectId);
  const { recipe, sourceAsset, target } = resolveVariantContext(
    document,
    normalizedInput
  );
  const sourceFilePath = resolveProjectAssetFilePath(
    projectDirectory,
    sourceAsset.file?.path ?? ""
  );

  return {
    recipe: {
      id: recipe.id,
      label: recipe.label,
      description: recipe.description,
      outputCapability: recipe.outputCapability,
      output: recipe.output,
      prompt: renderAssetRecipePrompt(recipe, sourceAsset),
      recommendedTemplateIds: recipe.recommendedTemplateIds,
    },
    sourceAsset: {
      id: sourceAsset.id,
      type: sourceAsset.type,
      title: fieldText(sourceAsset.title) || sourceAsset.id,
      description: fieldText(sourceAsset.description),
      filePath: sourceAsset.file?.path ?? "",
      absoluteFilePath: sourceFilePath,
      mimeType: sourceAsset.file?.mimeType ?? "",
      origin: sourceAsset.origin,
    },
    ...(target
      ? {
          target: {
            pageId: target.page.id,
            slotId: target.slot.id,
            slotLabel: target.slot.label,
            templateId: target.page.mechanism.templateId,
            acceptedCapabilities: target.slot.acceptedCapabilities ?? [],
          },
        }
      : {}),
  };
}

export async function registerProjectAssetVariantFromFile(
  dataDirectory: string,
  projectId: unknown,
  input: unknown
) {
  const normalizedProjectId = normalizeProjectId(projectId);
  const normalizedInput = normalizeRegisterVariantInput(input);
  const projectDirectory = getProjectDirectory(dataDirectory, normalizedProjectId);
  const sourcePath = resolveGeneratedVariantSourcePath(
    projectDirectory,
    normalizedInput.generatedFilePath
  );

  assertInsideDirectory(sourcePath, projectDirectory);

  const document = await readProjectDocument(dataDirectory, normalizedProjectId);
  const { recipe, sourceAsset } = resolveVariantContext(document, normalizedInput);
  const fileStats = await stat(sourcePath);
  const now = new Date().toISOString();
  const prompt =
    normalizedInput.prompt || renderAssetRecipePrompt(recipe, sourceAsset);
  const variantId = createVariantAssetId(sourceAsset.id, recipe.id, now);
  const relativePath = path.posix.join(
    "assets",
    "generated",
    safeIdSegment(sourceAsset.id),
    `${variantId}.png`
  );
  const targetPath = path.join(projectDirectory, ...relativePath.split("/"));
  const variantAsset = createVariantAsset({
    filePath: relativePath,
    fileSize: fileStats.size,
    model: normalizedInput.model || "codex-image_gen",
    now,
    outputCapability: recipe.outputCapability,
    prompt,
    recipeId: recipe.id,
    sourceAsset,
    transparentBackground: recipe.output.transparentBackground,
    variantId,
  });

  assertInsideDirectory(targetPath, projectDirectory);
  await mkdir(path.dirname(targetPath), { recursive: true });

  let didCopyFile = false;

  try {
    await copyFile(sourcePath, targetPath);
    didCopyFile = true;

    const latestDocument = await readProjectDocument(
      dataDirectory,
      normalizedProjectId
    );
    const latestContext = resolveVariantContext(latestDocument, normalizedInput);
    const nextDocument = attachVariantToDocument({
      asset: variantAsset,
      document: latestDocument,
      target: latestContext.target,
      updatedAt: now,
    });
    const result = await writeProjectDocument(
      dataDirectory,
      normalizedProjectId,
      nextDocument
    );

    return {
      asset: variantAsset,
      copiedTo: relativePath,
      validation: result.validation,
    };
  } catch (error) {
    if (didCopyFile) {
      await rm(targetPath, { force: true }).catch(() => undefined);
    }

    throw error;
  }
}

type VariantInput = {
  sourceAssetId: string;
  recipeId: string;
  target?: {
    pageId: string;
    slotId: string;
  };
};

type RegisterVariantInput = VariantInput & {
  generatedFilePath: string;
  model?: string;
  prompt?: string;
};

type ProjectAssetVariantRecipePreparation = {
  recipe: {
    id: AssetRecipe["id"];
    label: string;
    description: string;
    outputCapability: AssetCapability;
    output: AssetRecipe["output"];
    prompt: string;
    recommendedTemplateIds: AssetRecipe["recommendedTemplateIds"];
  };
  sourceAsset: {
    absoluteFilePath: string;
    description: string;
    filePath: string;
    id: string;
    mimeType: string;
    origin: Asset["origin"];
    title: string;
    type: AssetType;
  };
  target?: {
    acceptedCapabilities: AssetCapability[];
    pageId: string;
    slotId: string;
    slotLabel: string;
    templateId: string;
  };
};

function normalizeVariantInput(input: unknown): VariantInput {
  if (!isRecord(input)) {
    throw new TypeError("Asset variant input must be an object.");
  }

  const sourceAssetId = normalizeId(input.sourceAssetId);
  const recipeId = normalizeId(input.recipeId);
  const target = normalizeTarget(input.target);

  if (!sourceAssetId || !recipeId) {
    throw new TypeError("Asset variant input requires sourceAssetId and recipeId.");
  }

  return {
    sourceAssetId,
    recipeId,
    ...(target ? { target } : {}),
  };
}

function normalizeRegisterVariantInput(input: unknown): RegisterVariantInput {
  const normalizedInput = normalizeVariantInput(input);

  if (!isRecord(input)) {
    throw new TypeError("Asset variant input must be an object.");
  }

  const generatedFilePath = normalizeRequiredString(input.generatedFilePath);
  const model = normalizeOptionalString(input.model);
  const prompt = normalizeOptionalString(input.prompt, 30_000);

  if (!generatedFilePath) {
    throw new TypeError("registerGeneratedAssetVariant requires generatedFilePath.");
  }

  return {
    ...normalizedInput,
    generatedFilePath,
    ...(model ? { model } : {}),
    ...(prompt ? { prompt } : {}),
  };
}

function resolveVariantContext(document: NepalProjectDocument, input: VariantInput) {
  const sourceAsset = document.assets.find(
    (asset) => asset.id === input.sourceAssetId
  );

  if (!sourceAsset) {
    throw new Error("找不到用于生成变体的原始素材。");
  }

  const recipe = getAssetRecipe(input.recipeId);

  if (!recipe) {
    throw new Error(`未知素材生成方式：${input.recipeId}`);
  }

  if (!recipe.inputAssetTypes.includes(sourceAsset.type)) {
    throw new Error("这个生成方式不适合当前素材类型。");
  }

  if (!sourceAsset.file) {
    throw new Error("这个素材没有可用于图像生成的文件。");
  }

  if (!SUPPORTED_SOURCE_IMAGE_MIME_TYPES.has(sourceAsset.file.mimeType)) {
    throw new Error("暂时只支持 JPG、PNG 和 WebP 图片生成变体。");
  }

  return {
    recipe,
    sourceAsset,
    target: input.target ? resolveTargetSlot(document, input.target) : null,
  };
}

function resolveTargetSlot(
  document: NepalProjectDocument,
  target: NonNullable<VariantInput["target"]>
) {
  const page = document.pages.find((candidate) => candidate.id === target.pageId);

  if (!page) {
    throw new Error("找不到要填入的页面。");
  }

  const template = getMechanismTemplate(page.mechanism.templateId);
  const slot = template?.contentSlots.find(
    (candidate): candidate is MechanismAssetSlot =>
      candidate.id === target.slotId &&
      (candidate.type === "asset" || candidate.type === "assetGroup")
  );

  if (!slot) {
    throw new Error("这个页面没有可填入素材的目标位置。");
  }

  return { page, slot };
}

function resolveProjectAssetFilePath(projectDirectory: string, filePath: string) {
  const normalizedPath = normalizeRelativePath(filePath);

  if (!path.isAbsolute(filePath) && !normalizedPath) {
    throw new Error("素材文件路径无效。");
  }

  const absolutePath = path.isAbsolute(filePath)
    ? filePath
    : path.join(projectDirectory, ...normalizedPath.split("/"));

  assertInsideDirectory(absolutePath, projectDirectory);
  return absolutePath;
}

function resolveGeneratedVariantSourcePath(
  projectDirectory: string,
  generatedFilePath: string
) {
  const imagegenTempDirectory = path.join(projectDirectory, "tmp", "imagegen");
  const absolutePath = path.isAbsolute(generatedFilePath)
    ? path.resolve(generatedFilePath)
    : path.join(
        projectDirectory,
        ...normalizeRelativePath(generatedFilePath).split("/")
      );
  const extension = path.extname(absolutePath).toLowerCase();

  if (extension !== ".png") {
    throw new Error("生成后的机关素材必须是 PNG 文件。");
  }

  assertGeneratedVariantTempPath(absolutePath, imagegenTempDirectory);

  return absolutePath;
}

function assertGeneratedVariantTempPath(filePath: string, directory: string) {
  try {
    assertInsideDirectory(filePath, directory);
  } catch {
    throw new Error("生成后的机关素材必须先保存到 tmp/imagegen/ 再登记。");
  }
}

function createVariantAsset({
  filePath,
  fileSize,
  model,
  now,
  outputCapability,
  prompt,
  recipeId,
  sourceAsset,
  transparentBackground,
  variantId,
}: {
  filePath: string;
  fileSize: number;
  model: string;
  now: string;
  outputCapability: AssetCapability;
  prompt: string;
  recipeId: string;
  sourceAsset: Asset;
  transparentBackground: boolean;
  variantId: string;
}): Asset {
  const capabilities = uniqueCapabilities([
    outputCapability,
    ...(transparentBackground ? ["transparent-cutout" as const] : []),
  ]);
  const sourceTitle = fieldText(sourceAsset.title) || sourceAsset.id;

  return {
    id: variantId,
    type: assetTypeForCapability(outputCapability),
    origin: "ai",
    title: field(`${sourceTitle} · ${recipeId}`, "ai", true, [sourceAsset.id]),
    description: field(
      `由素材“${sourceTitle}”生成的机关道具。`,
      "ai",
      true,
      [sourceAsset.id]
    ),
    file: {
      path: filePath,
      mimeType: REGISTERED_VARIANT_MIME_TYPE,
      sizeBytes: fileSize,
    },
    people: field<string[]>([], "ai", true, [sourceAsset.id]),
    tags: field(["AI变体", outputCapability], "ai", true, [sourceAsset.id]),
    suggestedUses: field(
      suggestedUsesForCapability(outputCapability),
      "ai",
      true,
      [sourceAsset.id]
    ),
    capabilities,
    derivation: {
      sourceAssetIds: [sourceAsset.id],
      recipeId,
      model,
      prompt,
      outputCapability,
      createdAt: now,
    },
    createdAt: now,
    updatedAt: now,
  };
}

function attachVariantToDocument({
  asset,
  document,
  target,
  updatedAt,
}: {
  asset: Asset;
  document: NepalProjectDocument;
  target: ReturnType<typeof resolveTargetSlot> | null;
  updatedAt: string;
}) {
  const documentWithAsset: NepalProjectDocument = {
    ...document,
    assets: [...document.assets, asset],
    updatedAt,
  };

  if (!target) {
    return documentWithAsset;
  }

  const nextPage = bindAssetToSlot(target.page, target.slot, asset.id, updatedAt);

  return replacePageInProjectDocument(documentWithAsset, nextPage, updatedAt);
}

function bindAssetToSlot(
  page: Page,
  slot: MechanismAssetSlot,
  assetId: string,
  updatedAt: string
): Page {
  if (slot.type === "asset") {
    return updateMechanismAssetSlotIds({
      assetIds: [assetId],
      page,
      slot,
      updatedAt,
    });
  }

  return addAssetToMechanismAssetGroup({
    assetId,
    page,
    slot,
    updatedAt,
  });
}

function assetTypeForCapability(capability: AssetCapability): AssetType {
  if (capability === "background-scene" || capability === "comic-panel") {
    return "photo";
  }

  return "other";
}

function suggestedUsesForCapability(
  capability: AssetCapability
): AssetSuggestedUse[] {
  if (
    capability === "paper-doll" ||
    capability === "paper-cut-silhouette" ||
    capability === "portrait-character"
  ) {
    return ["pull-tab", "pocket", "open-window"];
  }

  if (capability === "background-scene" || capability === "comic-panel") {
    return ["open-window"];
  }

  return ["pocket"];
}

function createVariantAssetId(
  sourceAssetId: string,
  recipeId: string,
  now: string
) {
  const timestampId = createTimestampedId("variant");
  const safeSource = safeIdSegment(sourceAssetId).slice(0, 48);
  const safeRecipe = safeIdSegment(recipeId).slice(0, 40);
  const fallbackTime = now.replace(/\D/gu, "").slice(0, 14);

  return `asset_${safeSource}_${safeRecipe}_${safeIdSegment(timestampId || fallbackTime)}`;
}

function normalizeProjectId(value: unknown) {
  assertProjectId(value);
  return value;
}

function normalizeTarget(value: unknown) {
  if (!isRecord(value)) {
    return null;
  }

  const pageId = normalizeId(value.pageId);
  const slotId = normalizeId(value.slotId);

  return pageId && slotId ? { pageId, slotId } : null;
}

function normalizeId(value: unknown) {
  return typeof value === "string" ? value.trim().slice(0, 180) : "";
}

function normalizeRequiredString(value: unknown) {
  return typeof value === "string" ? value.trim().slice(0, 2_000) : "";
}

function normalizeOptionalString(value: unknown, maxLength = 240) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

function uniqueCapabilities(capabilities: AssetCapability[]) {
  return Array.from(new Set(capabilities));
}

function field<T>(
  value: T,
  origin: "ai" | "user" | "metadata",
  confirmedByUser: boolean,
  sourceIds?: string[]
): Field<T> {
  return {
    value,
    origin,
    confirmedByUser,
    ...(sourceIds?.length ? { sourceIds } : {}),
  };
}

function fieldText(field?: Field<string>) {
  return typeof field?.value === "string" ? field.value.trim() : "";
}

function safeIdSegment(value: string) {
  return (
    value.replace(/[^a-zA-Z0-9_-]+/gu, "_").replace(/^_+|_+$/gu, "") || "item"
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
