import { useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Check, Plus, Sparkles, X } from "lucide-react";
import type { RequestProjectAssetGenerationInput } from "@/app/WorkbenchContext";
import { Button } from "@/components/ui/button";
import {
  ProjectAssetGenerationDialog,
  quickOptionsForCapabilities,
} from "@/components/workbench/ProjectAssetGenerationDialog";
import { projectAssetImageSource } from "@/lib/project-asset-source";
import {
  addAssetToMechanismAssetCollection,
  isMechanismAssetSlot,
  projectAssetIdsForSlotValue,
  removeAssetFromMechanismAssetCollection,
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
  onGenerateAsset: (input: RequestProjectAssetGenerationInput) => Promise<void>;
  onPageChange?: (page: Page) => void;
  page: Page;
  projectDocument: NepalProjectDocument;
  projectRootPath?: string;
  preferredSlotId?: string;
  slotIds?: string[];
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
  onGenerateAsset,
  onPageChange,
  page,
  preferredSlotId,
  projectDocument,
  projectRootPath,
  slotIds: allowedSlotIds,
}: PageSlotEditorProps) {
  const slots = useMemo(
    () => collectContentAssetSlots(page, allowedSlotIds),
    [allowedSlotIds, page]
  );
  const slotKey = useMemo(() => slots.map((slot) => slot.id).join("\u0000"), [
    slots,
  ]);
  const availableSlotIds = useMemo(() => (slotKey ? slotKey.split("\u0000") : []), [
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
  const generationOptions = useMemo(
    () => quickOptionsForCapabilities(generationCapabilities),
    [generationCapabilities]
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
  const [isGenerationDialogOpen, setIsGenerationDialogOpen] = useState(false);
  const selectedSlotIsCollection = selectedSlot?.type === "assetCollection";
  const canAddToSelectedCollection =
    !selectedSlot ||
    selectedSlot.type !== "assetCollection" ||
    selectedSlot.maxItems === undefined ||
    currentAssetIds.length < selectedSlot.maxItems;

  useEffect(() => {
    setSelectedSlotId((currentId) =>
      availableSlotIds.includes(currentId) ? currentId : availableSlotIds[0] ?? ""
    );
  }, [availableSlotIds, page.id, page.mechanism.templateId, slotKey]);

  useEffect(() => {
    if (preferredSlotId && availableSlotIds.includes(preferredSlotId)) {
      setSelectedSlotId(preferredSlotId);
    }
  }, [availableSlotIds, preferredSlotId, slotKey]);

  if (!selectedSlot) {
    return (
      <section className="grid h-full place-items-center bg-card p-8 text-center text-xs text-muted-foreground">
        这一页还没有素材插槽。
      </section>
    );
  }

  function placeExistingAsset(assetId: string) {
    if (!selectedSlot || !onPageChange) {
      return;
    }

    const now = new Date().toISOString();
    if (selectedSlot.type === "asset") {
      onPageChange(
        updateMechanismAssetSlotIds({
          assetIds: [assetId],
          page,
          slot: selectedSlot,
          updatedAt: now,
        })
      );
      return;
    }

    onPageChange(
      addAssetToMechanismAssetCollection({
        assetId,
        page,
        slot: selectedSlot,
        updatedAt: now,
      })
    );
  }

  function removeCurrentAsset(assetId: string) {
    if (!selectedSlot || !onPageChange) {
      return;
    }

    const now = new Date().toISOString();
    if (selectedSlot.type === "asset") {
      onPageChange(
        updateMechanismAssetSlotIds({
          assetIds: [],
          page,
          slot: selectedSlot,
          updatedAt: now,
        })
      );
      return;
    }

    onPageChange(
      removeAssetFromMechanismAssetCollection({
        assetId,
        page,
        slot: selectedSlot,
        updatedAt: now,
      })
    );
  }

  function moveCurrentAsset(assetId: string, direction: -1 | 1) {
    if (
      !selectedSlot ||
      selectedSlot.type !== "assetCollection" ||
      !onPageChange
    ) {
      return;
    }

    const currentIndex = currentAssetIds.indexOf(assetId);
    const nextIndex = currentIndex + direction;

    if (
      currentIndex < 0 ||
      nextIndex < 0 ||
      nextIndex >= currentAssetIds.length
    ) {
      return;
    }

    const nextAssetIds = [...currentAssetIds];
    [nextAssetIds[currentIndex], nextAssetIds[nextIndex]] = [
      nextAssetIds[nextIndex],
      nextAssetIds[currentIndex],
    ];

    onPageChange(
      updateMechanismAssetSlotIds({
        assetIds: nextAssetIds,
        page,
        slot: selectedSlot,
        updatedAt: new Date().toISOString(),
      })
    );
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
              {generationOptions.length > 0 ? (
                <>
                  <div className="grid gap-1">
                    <h5 className="m-0 text-sm font-semibold tracking-normal">
                      AI 生成素材
                    </h5>
                    <p className="m-0 text-xs leading-5 text-muted-foreground">
                      打开项目素材生成弹框；生成完成后，再从右侧放入这个位置。
                    </p>
                  </div>

                  <Button
                    className="w-fit"
                    size="sm"
                    type="button"
                    variant="secondary"
                    onClick={() => setIsGenerationDialogOpen(true)}
                  >
                    <Sparkles aria-hidden="true" />
                    生成可用素材
                  </Button>

                  <ProjectAssetGenerationDialog
                    allowFreeform={false}
                    assets={projectDocument.assets}
                    description={`生成后会进入项目素材库，再从右侧放入“${selectedSlot.label}”。`}
                    generationOptions={generationOptions}
                    isOpen={isGenerationDialogOpen}
                    isRunning={false}
                    isSavingAttachments={false}
                    projectRootPath={projectRootPath}
                    submitLabel="生成到项目素材"
                    title={`生成${selectedSlot.label}`}
                    onGenerateAsset={onGenerateAsset}
                    onOpenChange={setIsGenerationDialogOpen}
                  />
                </>
              ) : (
                <p className="m-0 rounded-md border border-dashed border-border px-3 py-3 text-xs leading-5 text-muted-foreground">
                  这个位置没有指定生成变体类型，可以直接从右侧放入现成素材。
                </p>
              )}
            </section>
          </div>
        </div>

        <aside className="min-h-0 overflow-y-auto p-5">
          <div className="grid gap-4">
            <section className="grid gap-2">
              <h5 className="m-0 text-sm font-semibold tracking-normal">
                当前使用{selectedSlotIsCollection ? ` · ${currentAssetIds.length}` : ""}
              </h5>
              {currentAssetIds.length > 0 ? (
                <div className="grid gap-2">
                  {currentAssetIds.map((assetId, index) => {
                    const asset = projectDocument.assets.find(
                      (candidate) => candidate.id === assetId
                    );

                    return (
                      <SlotAssetRow
                        asset={asset}
                        currentIndex={index}
                        currentTotal={currentAssetIds.length}
                        isCurrent
                        key={assetId}
                        projectRootPath={projectRootPath}
                        onMoveDown={
                          selectedSlotIsCollection &&
                          index < currentAssetIds.length - 1
                            ? () => moveCurrentAsset(assetId, 1)
                            : undefined
                        }
                        onMoveUp={
                          selectedSlotIsCollection && index > 0
                            ? () => moveCurrentAsset(assetId, -1)
                            : undefined
                        }
                        onRemove={() => removeCurrentAsset(assetId)}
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
                      disabled={
                        selectedSlotIsCollection &&
                        !currentAssetIds.includes(asset.id) &&
                        !canAddToSelectedCollection
                      }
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
              {selectedSlotIsCollection && !canAddToSelectedCollection ? (
                <p className="m-0 text-[0.6875rem] leading-4 text-muted-foreground">
                  这个位置最多放 {selectedSlot.maxItems} 个素材；移除一个后可以继续放入。
                </p>
              ) : null}
            </section>
          </div>
        </aside>
      </div>
    </section>
  );
}

function SlotAssetRow({
  asset,
  currentIndex,
  currentTotal,
  disabled = false,
  isCurrent,
  onMoveDown,
  onMoveUp,
  onPlace,
  onRemove,
  projectRootPath,
}: {
  asset?: Asset;
  currentIndex?: number;
  currentTotal?: number;
  disabled?: boolean;
  isCurrent: boolean;
  onMoveDown?: () => void;
  onMoveUp?: () => void;
  onPlace?: () => void;
  onRemove?: () => void;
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
        <span className="flex min-w-0 items-center gap-1.5">
          {typeof currentIndex === "number" ? (
            <span className="shrink-0 rounded-sm bg-primary/10 px-1.5 py-0.5 text-[0.625rem] font-semibold text-primary">
              {currentIndex + 1}
            </span>
          ) : null}
          <span className="truncate text-xs font-medium text-foreground">
            {assetLabel(asset)}
          </span>
        </span>
        <span className="truncate text-[0.6875rem] text-muted-foreground">
          {capabilities.length
            ? capabilities.map((capability) => capabilityLabels[capability]).join(" / ")
            : "未标注能力"}
        </span>
      </div>
      {isCurrent ? (
        <div className="flex items-center gap-1">
          {currentTotal && currentTotal > 1 ? (
            <>
              <Button
                aria-label={`上移：${assetLabel(asset)}`}
                disabled={!onMoveUp}
                size="icon-sm"
                type="button"
                variant="ghost"
                onClick={onMoveUp}
              >
                <ArrowUp aria-hidden="true" />
              </Button>
              <Button
                aria-label={`下移：${assetLabel(asset)}`}
                disabled={!onMoveDown}
                size="icon-sm"
                type="button"
                variant="ghost"
                onClick={onMoveDown}
              >
                <ArrowDown aria-hidden="true" />
              </Button>
            </>
          ) : (
            <span className="inline-flex size-7 items-center justify-center rounded-md bg-primary/10 text-primary">
              <Check className="size-3.5" aria-hidden="true" />
            </span>
          )}
          {onRemove ? (
            <Button
              aria-label={`移除：${assetLabel(asset)}`}
              size="icon-sm"
              type="button"
              variant="ghost"
              onClick={onRemove}
            >
              <X aria-hidden="true" />
            </Button>
          ) : null}
        </div>
      ) : onPlace ? (
        <Button
          aria-label={`放入：${assetLabel(asset)}`}
          disabled={disabled}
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

function collectContentAssetSlots(page: Page, slotIds?: string[]) {
  const template = getMechanismTemplate(page.mechanism.templateId);
  const allowedSlotIds = slotIds?.length ? new Set(slotIds) : null;

  return (template?.contentSlots ?? []).filter(
    (slot): slot is MechanismAssetSlot =>
      isMechanismAssetSlot(slot) && (!allowedSlotIds || allowedSlotIds.has(slot.id))
  );
}

function slotGenerationCapabilities(slot: MechanismAssetSlot) {
  return (slot.acceptedCapabilities ?? []).filter((capability) =>
    generatableSlotCapabilities.has(capability)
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
