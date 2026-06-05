import { useEffect, useMemo, useState } from "react";
import { Check, Loader2, Plus, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { projectAssetImageSource } from "@/lib/project-asset-source";
import {
  addAssetToMechanismAssetGroup,
  isMechanismAssetSlot,
  projectAssetIdsForSlotValue,
  updateMechanismAssetSlotIds,
} from "@shared/mechanisms/asset-slots";
import { getMechanismTemplate } from "@shared/mechanisms/templates";
import type {
  Asset,
  AssetCapability,
  MechanismAssetSlot,
  NepalProjectDocument,
  Page,
} from "@shared/types";
import { fieldText } from "./workbench-metrics";

type PageSlotEditorProps = {
  onPageChange?: (page: Page) => void;
  page: Page;
  projectDocument: NepalProjectDocument;
  projectRootPath?: string;
  onGenerateVariant: (input: {
    outputCapability: AssetCapability;
    sourceAssetId: string;
    target: { pageId: string; slotId: string };
    title: string;
    userRequest: string;
  }) => Promise<unknown>;
  preferredSlotId?: string;
};

const capabilityLabels: Record<AssetCapability, string> = {
  "original-photo": "原始照片",
  "transparent-cutout": "透明抠图",
  "portrait-character": "动画角色",
  "paper-doll": "纸偶",
  "paper-cut-silhouette": "剪纸",
  stamp: "邮票卡",
  "comic-panel": "四格漫画",
  "photo-card": "照片卡",
  "label-card": "标注卡",
  "magnet-card": "冰箱贴",
  "background-scene": "场景",
  "mechanism-visual": "机关视觉部件",
};
const generatableSlotCapabilities = new Set<AssetCapability>([
  "background-scene",
  "comic-panel",
  "label-card",
  "magnet-card",
  "paper-cut-silhouette",
  "paper-doll",
  "photo-card",
  "portrait-character",
  "stamp",
  "transparent-cutout",
]);

export function PageSlotEditor({
  onGenerateVariant,
  onPageChange,
  page,
  preferredSlotId,
  projectDocument,
  projectRootPath,
}: PageSlotEditorProps) {
  const slots = useMemo(() => collectContentAssetSlots(page), [page]);
  const slotKey = useMemo(() => slots.map((slot) => slot.id).join("\u0000"), [
    slots,
  ]);
  const slotIds = useMemo(() => (slotKey ? slotKey.split("\u0000") : []), [
    slotKey,
  ]);
  const [selectedSlotId, setSelectedSlotId] = useState(() =>
    preferredSlotId && slots.some((slot) => slot.id === preferredSlotId)
      ? preferredSlotId
      : slots[0]?.id ?? ""
  );
  const selectedSlot = useMemo(
    () => slots.find((slot) => slot.id === selectedSlotId) ?? slots[0] ?? null,
    [selectedSlotId, slots]
  );
  const generationCapabilities = useMemo(
    () => (selectedSlot ? slotGenerationCapabilities(selectedSlot) : []),
    [selectedSlot]
  );
  const sourceAssets = useMemo(
    () =>
      selectedSlot
        ? projectDocument.assets.filter((asset) =>
            canUseAsGenerationSource(asset, projectRootPath)
          )
        : [],
    [projectDocument.assets, projectRootPath, selectedSlot]
  );
  const compatibleAssets = useMemo(
    () =>
      selectedSlot
        ? projectDocument.assets.filter((asset) =>
            isAssetCompatibleWithSlot(asset, selectedSlot, projectRootPath)
          )
        : [],
    [projectDocument.assets, projectRootPath, selectedSlot]
  );
  const currentAssetIds = useMemo(
    () =>
      selectedSlot
        ? projectAssetIdsForSlotValue(page.mechanism.content[selectedSlot.id])
        : [],
    [page.mechanism.content, selectedSlot]
  );
  const [selectedSourceAssetId, setSelectedSourceAssetId] = useState(
    () => sourceAssets[0]?.id ?? ""
  );
  const [generatingCapability, setGeneratingCapability] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    setSelectedSlotId((currentId) =>
      slotIds.includes(currentId) ? currentId : slotIds[0] ?? ""
    );
  }, [page.id, page.mechanism.templateId, slotIds, slotKey]);

  useEffect(() => {
    if (preferredSlotId && slotIds.includes(preferredSlotId)) {
      setSelectedSlotId(preferredSlotId);
    }
  }, [preferredSlotId, slotIds, slotKey]);

  useEffect(() => {
    setSelectedSourceAssetId((currentId) =>
      sourceAssets.some((asset) => asset.id === currentId)
        ? currentId
        : sourceAssets[0]?.id ?? ""
    );
  }, [sourceAssets]);

  if (!selectedSlot) {
    return (
      <section className="grid h-full place-items-center bg-card p-8 text-center text-xs text-muted-foreground">
        这一页还没有素材插槽。
      </section>
    );
  }

  async function generateAndPlace(outputCapability: AssetCapability) {
    if (!selectedSourceAssetId || !selectedSlot) {
      return;
    }

    setGeneratingCapability(outputCapability);
    setErrorMessage("");

    try {
      await onGenerateVariant({
        outputCapability,
        sourceAssetId: selectedSourceAssetId,
        target: {
          pageId: page.id,
          slotId: selectedSlot.id,
        },
        title: `${selectedSlot.label}${capabilityLabels[outputCapability]}`,
        userRequest: `把项目源图生成适合“${selectedSlot.label}”的${capabilityLabels[outputCapability]}素材。`,
      });
    } catch (error) {
      setErrorMessage(formatErrorMessage(error));
    } finally {
      setGeneratingCapability("");
    }
  }

  function placeExistingAsset(assetId: string) {
    if (!selectedSlot || !onPageChange) {
      return;
    }

    const now = new Date().toISOString();
    const nextPage =
      selectedSlot.type === "asset"
        ? updateMechanismAssetSlotIds({
            assetIds: [assetId],
            page,
            slot: selectedSlot,
            updatedAt: now,
          })
        : addAssetToMechanismAssetGroup({
            assetId,
            page,
            slot: selectedSlot,
            updatedAt: now,
          });

    onPageChange(nextPage);
  }

  return (
    <section className="flex h-full min-h-0 flex-col bg-card">
      <header className="grid gap-1 border-b border-border px-5 py-4 pr-14">
        <p className="m-0 text-xs font-medium text-muted-foreground">
          机关插槽
        </p>
        <h4 className="m-0 text-base font-semibold tracking-normal">
          素材变成能装进去的道具
        </h4>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_260px] overflow-hidden">
        <div className="min-h-0 overflow-y-auto border-r border-border p-5">
          <div className="grid gap-5">
            <section className="grid gap-2">
              <h5 className="m-0 text-sm font-semibold tracking-normal">
                选择位置
              </h5>
              <div className="grid gap-2">
                {slots.map((slot) => (
                  <button
                    aria-pressed={slot.id === selectedSlot.id}
                    className={`grid gap-1 rounded-md border px-3 py-3 text-left transition-colors ${
                      slot.id === selectedSlot.id
                        ? "border-primary/35 bg-primary/5"
                        : "border-border bg-background/75 hover:bg-muted/40"
                    }`}
                    key={slot.id}
                    type="button"
                    onClick={() => setSelectedSlotId(slot.id)}
                  >
                    <span className="text-sm font-medium text-foreground">
                      {slot.label}
                    </span>
                    <span className="line-clamp-2 text-xs leading-5 text-muted-foreground">
                      {slot.purpose}
                    </span>
                  </button>
                ))}
              </div>
            </section>

            <section className="grid gap-3 border-t border-border pt-4">
              {generationCapabilities.length > 0 ? (
                <>
                  <div className="grid gap-1">
                    <h5 className="m-0 text-sm font-semibold tracking-normal">
                      让 Codex 生成并放入
                    </h5>
                    <p className="m-0 text-xs leading-5 text-muted-foreground">
                      选择一张原始素材，Codex 会用图片生成工具把它做成可用于页面的视觉变体。
                    </p>
                  </div>

                  <label className="grid gap-1 text-xs text-muted-foreground">
                    原始素材
                    <select
                      className="h-9 rounded-md border border-input bg-background px-2 text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
                      disabled={sourceAssets.length === 0 || Boolean(generatingCapability)}
                      value={selectedSourceAssetId}
                      onChange={(event) => setSelectedSourceAssetId(event.target.value)}
                    >
                      {sourceAssets.length > 0 ? (
                        sourceAssets.map((asset) => (
                          <option key={asset.id} value={asset.id}>
                            {assetLabel(asset)}
                          </option>
                        ))
                      ) : (
                        <option value="">没有可生成的图片素材</option>
                      )}
                    </select>
                  </label>

                  <div className="grid gap-2">
                    {generationCapabilities.map((capability) => (
                      <div
                        className="grid gap-2 rounded-md border border-border bg-background/75 p-3"
                        key={capability}
                      >
                        <div className="grid gap-1">
                          <span className="text-sm font-medium text-foreground">
                            {capabilityLabels[capability]}
                          </span>
                          <span className="text-xs leading-5 text-muted-foreground">
                            生成一个适合此位置的{capabilityLabels[capability]}素材。
                          </span>
                        </div>
                        <Button
                          className="w-fit"
                          disabled={
                            !selectedSourceAssetId || Boolean(generatingCapability)
                          }
                          size="sm"
                          type="button"
                          variant="secondary"
                          onClick={() => void generateAndPlace(capability)}
                        >
                          {generatingCapability === capability ? (
                            <Loader2 className="animate-spin" aria-hidden="true" />
                          ) : (
                            <Sparkles aria-hidden="true" />
                          )}
                          让 Codex 生成并放入
                        </Button>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="m-0 rounded-md border border-dashed border-border px-3 py-3 text-xs leading-5 text-muted-foreground">
                  这个位置没有指定生成变体类型，可以直接从右侧放入现成素材。
                </p>
              )}

              {errorMessage ? (
                <p className="m-0 rounded-md border border-destructive/25 bg-destructive/10 px-3 py-2 text-xs leading-5 text-destructive">
                  {errorMessage}
                </p>
              ) : null}
            </section>
          </div>
        </div>

        <aside className="min-h-0 overflow-y-auto p-5">
          <div className="grid gap-4">
            <section className="grid gap-2">
              <h5 className="m-0 text-sm font-semibold tracking-normal">
                当前使用
              </h5>
              {currentAssetIds.length > 0 ? (
                <div className="grid gap-2">
                  {currentAssetIds.map((assetId) => {
                    const asset = projectDocument.assets.find(
                      (candidate) => candidate.id === assetId
                    );

                    return (
                      <SlotAssetRow
                        asset={asset}
                        isCurrent
                        key={assetId}
                        projectRootPath={projectRootPath}
                      />
                    );
                  })}
                </div>
              ) : (
                <p className="m-0 rounded-md border border-dashed border-border px-3 py-3 text-xs leading-5 text-muted-foreground">
                  这个位置还没有放入素材。
                </p>
              )}
            </section>

            <section className="grid gap-2 border-t border-border pt-4">
              <h5 className="m-0 text-sm font-semibold tracking-normal">
                可直接放入
              </h5>
              {compatibleAssets.length > 0 ? (
                <div className="grid gap-2">
                  {compatibleAssets.slice(0, 12).map((asset) => (
                    <SlotAssetRow
                      asset={asset}
                      isCurrent={currentAssetIds.includes(asset.id)}
                      key={asset.id}
                      projectRootPath={projectRootPath}
                      onPlace={() => placeExistingAsset(asset.id)}
                    />
                  ))}
                </div>
              ) : (
                <p className="m-0 rounded-md border border-dashed border-border px-3 py-3 text-xs leading-5 text-muted-foreground">
                  还没有适合这个位置的现成素材。
                </p>
              )}
            </section>
          </div>
        </aside>
      </div>
    </section>
  );
}

function SlotAssetRow({
  asset,
  isCurrent,
  onPlace,
  projectRootPath,
}: {
  asset?: Asset;
  isCurrent: boolean;
  onPlace?: () => void;
  projectRootPath?: string;
}) {
  if (!asset) {
    return (
      <div className="rounded-md border border-border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
        素材已丢失
      </div>
    );
  }

  const source = projectAssetImageSource(asset, projectRootPath);
  const capabilities = resolveAssetCapabilities(asset);

  return (
    <div className="grid grid-cols-[48px_minmax(0,1fr)_auto] items-center gap-2 rounded-md border border-border bg-background/75 p-2">
      <div className="size-12 overflow-hidden rounded-sm bg-muted">
        {source ? (
          <img
            alt=""
            className="size-full object-cover"
            draggable={false}
            src={source}
          />
        ) : null}
      </div>
      <div className="grid min-w-0 gap-1">
        <span className="truncate text-xs font-medium text-foreground">
          {assetLabel(asset)}
        </span>
        <span className="truncate text-[0.6875rem] text-muted-foreground">
          {capabilities.length
            ? capabilities.map((capability) => capabilityLabels[capability]).join(" / ")
            : "未标注能力"}
        </span>
      </div>
      {isCurrent ? (
        <span className="inline-flex size-7 items-center justify-center rounded-md bg-primary/10 text-primary">
          <Check className="size-3.5" aria-hidden="true" />
        </span>
      ) : onPlace ? (
        <Button
          aria-label={`放入：${assetLabel(asset)}`}
          size="icon-sm"
          type="button"
          variant="ghost"
          onClick={onPlace}
        >
          <Plus aria-hidden="true" />
        </Button>
      ) : null}
    </div>
  );
}

function collectContentAssetSlots(page: Page) {
  const template = getMechanismTemplate(page.mechanism.templateId);

  return (template?.contentSlots ?? []).filter(
    (slot): slot is MechanismAssetSlot => isMechanismAssetSlot(slot)
  );
}

function slotGenerationCapabilities(slot: MechanismAssetSlot) {
  return (slot.acceptedCapabilities ?? []).filter((capability) =>
    generatableSlotCapabilities.has(capability)
  );
}

function canUseAsGenerationSource(
  asset: Asset,
  projectRootPath?: string
) {
  const mimeType = asset.file?.mimeType ?? "";

  return (
    asset.origin !== "ai" &&
    Boolean(projectAssetImageSource(asset, projectRootPath)) &&
    (mimeType === "image/jpeg" ||
      mimeType === "image/png" ||
      mimeType === "image/webp")
  );
}

function isAssetCompatibleWithSlot(
  asset: Asset,
  slot: MechanismAssetSlot,
  projectRootPath?: string
) {
  if (!projectAssetImageSource(asset, projectRootPath)) {
    return false;
  }

  const capabilities = resolveAssetCapabilities(asset);
  const matchesCapability =
    Boolean(slot.acceptedCapabilities?.length) &&
    capabilities.some((capability) => slot.acceptedCapabilities?.includes(capability));
  const matchesAssetType =
    !slot.acceptedAssetTypes?.length ||
    slot.acceptedAssetTypes.includes(asset.type);

  return matchesCapability || (!slot.acceptedCapabilities?.length && matchesAssetType);
}

function resolveAssetCapabilities(asset: Asset): AssetCapability[] {
  if (asset.capabilities?.length) {
    return asset.capabilities;
  }

  if (asset.type === "photo") {
    return ["original-photo"];
  }

  return [];
}

function assetLabel(asset: Asset) {
  return fieldText(asset.title) || fieldText(asset.description) || asset.id;
}

function formatErrorMessage(error: unknown) {
  if (error instanceof Error && error.message.trim()) {
    return error.message.trim();
  }

  return "生成素材变体失败。";
}
