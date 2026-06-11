import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Check, ImagePlus, Plus, Sparkles, Trash2, X } from "lucide-react";
import type { RequestProjectAssetGenerationInput } from "@/app/WorkbenchContext";
import { PageDecorationEditor } from "@/components/workbench/PageDecorationEditor";
import { PageSlotEditor } from "@/components/workbench/PageSlotEditor";
import { PageTextEditor } from "@/components/workbench/PageTextEditor";
import {
  ProjectAssetGenerationDialog,
  quickOptionsForCapabilities,
} from "@/components/workbench/ProjectAssetGenerationDialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { projectAssetImageSource } from "@/lib/project-asset-source";
import { cn } from "@/lib/utils";
import {
  addAssetToMechanismAssetCollection,
  assetCollectionItemsForSlotValue,
  isMechanismAssetSlot,
  moveMechanismAssetCollectionItem,
  projectAssetIdsForSlotValue,
  removeAssetFromMechanismAssetCollection,
  updateMechanismAssetCollectionItemField,
  updateMechanismAssetCollectionItems,
} from "@shared/mechanisms/asset-slots";
import { getMechanismTemplate } from "@shared/mechanisms/templates";
import {
  isSamePageDecorationAnchor,
  pageDecorationAnchor,
  pageDecorationAnchorKey,
} from "@shared/page-decoration-anchor";
import type {
  Asset,
  AssetCapability,
  AssetCollectionItemValue,
  Field,
  MechanismAssetSlot,
  MechanismContentGroupDefinition,
  MechanismContentGroupField,
  MechanismContentSlot,
  MechanismTextSlot,
  NepalProjectDocument,
  Page,
  PageDecorationAnchor,
} from "@shared/types";
import { fieldText } from "./workbench-metrics";

const CONTENT_DECORATION_FIELD_LABEL = "内容装饰";

type PageContentEditorProps = {
  onGenerateAsset: (input: RequestProjectAssetGenerationInput) => Promise<void>;
  onPageChange?: (page: Page) => void;
  page: Page;
  preferredDecorationId?: string;
  preferredGroupId?: string;
  preferredSlotId?: string;
  projectDocument: NepalProjectDocument;
  projectRootPath?: string;
};

const capabilityLabels: Record<AssetCapability, string> = {
  "background-scene": "场景",
  "comic-panel": "四格漫画",
  "label-card": "标注卡",
  "magnet-card": "冰箱贴",
  "original-photo": "原始照片",
  "paper-cut-silhouette": "剪纸",
  "paper-doll": "纸偶",
  "photo-card": "照片卡",
  "portrait-character": "动画角色",
  stamp: "邮票卡",
  "transparent-cutout": "透明抠图",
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

export function PageContentEditor({
  onGenerateAsset,
  onPageChange,
  page,
  preferredDecorationId,
  preferredGroupId,
  preferredSlotId,
  projectDocument,
  projectRootPath,
}: PageContentEditorProps) {
  const template = getMechanismTemplate(page.mechanism.templateId);
  const groups = useMemo(() => contentGroupsForTemplate(template), [template]);
  const groupKey = groups.map((group) => group.id).join("\u0000");
  const [activeGroupId, setActiveGroupId] = useState(
    () => preferredGroupId || groups[0]?.id || ""
  );
  const activeGroup =
    groups.find((group) => group.id === activeGroupId) ?? groups[0] ?? null;
  const groupFields = useMemo(
    () => activeGroup ? fieldsForGroup(activeGroup, template) : [],
    [activeGroup, template]
  );
  const fieldKey = groupFields.map((field) => contentFieldKey(field)).join("\u0000");
  const [activeFieldKey, setActiveFieldKey] = useState(
    () => groupFields[0] ? contentFieldKey(groupFields[0]) : ""
  );
  const activeField =
    groupFields.find((field) => contentFieldKey(field) === activeFieldKey) ??
    groupFields[0] ??
    null;
  const preferredDecorationAnchor = useMemo(() => {
    if (!preferredDecorationId) {
      return undefined;
    }

    const preferredDecoration = page.layout?.decorations?.find(
      (decoration) => decoration.id === preferredDecorationId
    );

    return preferredDecoration
      ? preferredDecoration.anchor ?? pageDecorationAnchor
      : undefined;
  }, [page.layout?.decorations, preferredDecorationId]);
  const preferredTargetKey = useMemo(() => {
    if (preferredSlotId) {
      return `slot:${preferredSlotId}`;
    }

    if (preferredDecorationId && preferredDecorationAnchor) {
      return `decoration:${preferredDecorationId}:${pageDecorationAnchorKey(
        preferredDecorationAnchor
      )}`;
    }

    return "";
  }, [preferredDecorationAnchor, preferredDecorationId, preferredSlotId]);
  const appliedPreferredTargetKeyRef = useRef("");

  useEffect(() => {
    setActiveGroupId((currentId) =>
      groups.some((group) => group.id === currentId)
        ? currentId
        : groups[0]?.id ?? ""
    );
  }, [groupKey, groups]);

  useEffect(() => {
    if (preferredGroupId && groups.some((group) => group.id === preferredGroupId)) {
      setActiveGroupId(preferredGroupId);
    }
  }, [groupKey, groups, preferredGroupId]);

  useEffect(() => {
    if (
      preferredTargetKey &&
      appliedPreferredTargetKeyRef.current !== preferredTargetKey
    ) {
      const preferredField = preferredContentFieldForTarget({
        fields: groupFields,
        preferredDecorationAnchor,
        preferredDecorationId,
        preferredSlotId,
      });

      if (preferredField) {
        appliedPreferredTargetKeyRef.current = preferredTargetKey;
        setActiveFieldKey(contentFieldKey(preferredField));
        return;
      }
    }

    setActiveFieldKey((currentKey) =>
      groupFields.some((field) => contentFieldKey(field) === currentKey)
          ? currentKey
          : groupFields[0]
            ? contentFieldKey(groupFields[0])
            : ""
    );
  }, [
    fieldKey,
    groupFields,
    preferredDecorationAnchor,
    preferredDecorationId,
    preferredTargetKey,
    preferredSlotId,
  ]);

  if (!template || !activeGroup) {
    return (
      <section className="grid h-full place-items-center bg-card p-8 text-center text-xs text-muted-foreground">
        这一页还没有可编辑内容。
      </section>
    );
  }

  return (
    <section className="flex h-full min-h-0 flex-col bg-card">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <header className="border-b border-border bg-card px-5 py-3 pr-14">
          <div className="grid gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <ContentGroupSwitcher
                activeGroupId={activeGroup.id}
                groups={groups}
                template={template}
                onSelect={setActiveGroupId}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border/70 bg-muted/35 px-2.5 py-2">
              <ContentFieldSwitcher
                activeFieldKey={activeFieldKey}
                fields={groupFields}
                template={template}
                onSelect={setActiveFieldKey}
              />
              {activeGroup.purpose ? (
                <p className="m-0 min-w-[14rem] flex-1 text-xs leading-5 text-muted-foreground">
                  {activeGroup.purpose}
                </p>
              ) : null}
            </div>
          </div>
        </header>
        {activeField ? (
          <div className="min-h-0 flex-1 overflow-hidden bg-background/25">
            <ContentFieldEditor
              field={activeField}
              onGenerateAsset={onGenerateAsset}
              onPageChange={onPageChange}
              page={page}
              preferredDecorationId={preferredDecorationId}
              projectDocument={projectDocument}
              projectRootPath={projectRootPath}
              templateSlots={template.contentSlots}
            />
          </div>
          ) : null}
      </div>
    </section>
  );
}

function ContentGroupSwitcher({
  activeGroupId,
  groups,
  onSelect,
  template,
}: {
  activeGroupId: string;
  groups: MechanismContentGroupDefinition[];
  onSelect: (groupId: string) => void;
  template: ReturnType<typeof getMechanismTemplate>;
}) {
  if (groups.length <= 1) {
    return null;
  }

  return (
    <div className="flex max-w-full flex-wrap gap-2">
      {groups.map((group) => (
        <button
          aria-pressed={group.id === activeGroupId}
          className={cn(
            "inline-flex min-h-9 max-w-[15rem] items-center gap-2 rounded-md border px-3 py-1.5 text-sm transition-colors",
            group.id === activeGroupId
              ? "border-primary/45 bg-primary/10 text-foreground"
              : "border-border bg-background text-muted-foreground hover:bg-muted/55"
          )}
          key={group.id}
          type="button"
          onClick={() => onSelect(group.id)}
        >
          <span className="truncate font-medium">{group.label}</span>
          <span className="shrink-0 rounded-sm bg-muted px-1.5 py-0.5 text-[0.625rem] font-medium text-muted-foreground">
            {fieldsForGroup(group, template).length}
          </span>
        </button>
      ))}
    </div>
  );
}

function ContentFieldSwitcher({
  activeFieldKey,
  fields,
  onSelect,
  template,
}: {
  activeFieldKey: string;
  fields: MechanismContentGroupField[];
  onSelect: (key: string) => void;
  template: ReturnType<typeof getMechanismTemplate>;
}) {
  if (fields.length <= 1) {
    return null;
  }

  return (
    <div className="flex max-w-full flex-wrap gap-2">
      {fields.map((field) => {
        const key = contentFieldKey(field);

        return (
          <button
            aria-pressed={key === activeFieldKey}
            className={cn(
              "min-h-8 rounded-md border px-2.5 py-1 text-xs transition-colors",
              key === activeFieldKey
                ? "border-primary/35 bg-primary/5 text-foreground"
                : "border-transparent bg-muted/45 text-muted-foreground hover:bg-muted"
            )}
            key={key}
            type="button"
            onClick={() => onSelect(key)}
          >
            {contentFieldLabel(field, template)}
          </button>
        );
      })}
    </div>
  );
}

function ContentFieldEditor({
  field,
  onGenerateAsset,
  onPageChange,
  page,
  preferredDecorationId,
  projectDocument,
  projectRootPath,
  templateSlots,
}: {
  field: MechanismContentGroupField;
  onGenerateAsset: (input: RequestProjectAssetGenerationInput) => Promise<void>;
  onPageChange?: (page: Page) => void;
  page: Page;
  preferredDecorationId?: string;
  projectDocument: NepalProjectDocument;
  projectRootPath?: string;
  templateSlots: MechanismContentSlot[];
}) {
  if (field.kind === "decorations") {
    const isFlexibleDecorations = isFlexibleDecorationField(field);

    return (
      <PageDecorationEditor
        anchorFilter={isFlexibleDecorations ? undefined : field.anchors}
        hideHeader
        headingLabel="内容装饰"
        headingTitle={
          field.label ??
          (isFlexibleDecorations
            ? "贴纸、邮戳、邮票和胶带"
            : "贴纸、邮戳和胶带")
        }
        page={page}
        preferredDecorationId={preferredDecorationId}
        projectDocument={projectDocument}
        projectRootPath={projectRootPath}
        onPageChange={onPageChange}
      />
    );
  }

  const slot = templateSlots.find((candidate) => candidate.id === field.slotId);

  if (!slot) {
    return (
      <section className="grid h-full place-items-center p-8 text-xs text-muted-foreground">
        内容字段已不可用。
      </section>
    );
  }

  if (slot.type === "text") {
    return (
      <TextSlotFieldEditor
        onPageChange={onPageChange}
        page={page}
        slot={slot}
      />
    );
  }

  if (slot.type === "assetCollection") {
    return (
      <AssetCollectionFieldEditor
        onGenerateAsset={onGenerateAsset}
        onPageChange={onPageChange}
        page={page}
        projectDocument={projectDocument}
        projectRootPath={projectRootPath}
        slot={slot}
      />
    );
  }

  if (isMechanismAssetSlot(slot)) {
    return (
      <PageSlotEditor
        onGenerateAsset={onGenerateAsset}
        onPageChange={onPageChange}
        page={page}
        preferredSlotId={slot.id}
        projectDocument={projectDocument}
        projectRootPath={projectRootPath}
        slotIds={[slot.id]}
      />
    );
  }

  return null;
}

function TextSlotFieldEditor({
  onPageChange,
  page,
  slot,
}: {
  onPageChange?: (page: Page) => void;
  page: Page;
  slot: MechanismTextSlot;
}) {
  return (
    <PageTextEditor
      hideHeader
      hideItemSelector
      onPageChange={onPageChange}
      page={page}
      slotIds={[slot.id]}
    />
  );
}

function AssetCollectionFieldEditor({
  onGenerateAsset,
  onPageChange,
  page,
  projectDocument,
  projectRootPath,
  slot,
}: {
  onGenerateAsset: (input: RequestProjectAssetGenerationInput) => Promise<void>;
  onPageChange?: (page: Page) => void;
  page: Page;
  projectDocument: NepalProjectDocument;
  projectRootPath?: string;
  slot: Extract<MechanismAssetSlot, { type: "assetCollection" }>;
}) {
  const slotValue = page.mechanism.content[slot.id];
  const items = assetCollectionItemsForSlotValue(slotValue);
  const compatibleAssets = projectDocument.assets.filter((asset) =>
    isAssetCompatibleWithSlot(asset, slot, projectRootPath)
  );
  const currentAssetIds = projectAssetIdsForSlotValue(slotValue);
  const canAddAsset =
    items.some((item) => !item.asset) ||
    slot.maxItems === undefined ||
    items.length < slot.maxItems;
  const generationCapabilities = (slot.acceptedCapabilities ?? []).filter(
    (capability) => generatableSlotCapabilities.has(capability)
  );
  const generationOptions = quickOptionsForCapabilities(generationCapabilities);
  const [isGenerationDialogOpen, setIsGenerationDialogOpen] = useState(false);

  function writeItems(nextItems: AssetCollectionItemValue[]) {
    if (!onPageChange) {
      return;
    }

    onPageChange(
      updateMechanismAssetCollectionItems({
        items: nextItems,
        page,
        slot,
        updatedAt: new Date().toISOString(),
      })
    );
  }

  function addEmptyItem() {
    writeItems([
      ...items,
      {
        id: `item-${Date.now().toString(36)}`,
      },
    ]);
  }

  function addAsset(assetId: string) {
    if (!onPageChange || !canAddAsset) {
      return;
    }

    onPageChange(
      addAssetToMechanismAssetCollection({
        assetId,
        page,
        slot,
        updatedAt: new Date().toISOString(),
      })
    );
  }

  function removeItem(itemId: string) {
    writeItems(items.filter((item) => item.id !== itemId));
  }

  function moveItem(itemId: string, direction: -1 | 1) {
    if (!onPageChange) {
      return;
    }

    onPageChange(
      moveMechanismAssetCollectionItem({
        direction,
        itemId,
        page,
        slot,
        updatedAt: new Date().toISOString(),
      })
    );
  }

  function removeAsset(assetId: string) {
    if (!onPageChange) {
      return;
    }

    onPageChange(
      removeAssetFromMechanismAssetCollection({
        assetId,
        page,
        slot,
        updatedAt: new Date().toISOString(),
      })
    );
  }

  function updateItemField(
    item: AssetCollectionItemValue,
    fieldId: string,
    value: string
  ) {
    if (!onPageChange) {
      return;
    }

    onPageChange(
      updateMechanismAssetCollectionItemField({
        fieldId,
        itemId: item.id,
        page,
        slot,
        updatedAt: new Date().toISOString(),
        value: createUserTextField(value, item.fields?.[fieldId]),
      })
    );
  }

  return (
    <section className="h-full min-h-0 overflow-y-auto p-6">
      <div className="grid gap-5">
        <section className="grid gap-4 rounded-md border border-border bg-card p-4 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="grid gap-1">
              <h5 className="m-0 text-sm font-semibold tracking-normal">
                添加内容
              </h5>
              <p className="m-0 text-xs leading-5 text-muted-foreground">
                可以先添加空项写文字，也可以把项目素材直接放进这个数组。
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={slot.maxItems !== undefined && items.length >= slot.maxItems}
                size="sm"
                type="button"
                variant="outline"
                onClick={addEmptyItem}
              >
                <Plus aria-hidden="true" />
                添加空项
              </Button>
              {generationOptions.length > 0 ? (
                <Button
                  size="sm"
                  type="button"
                  variant="secondary"
                  onClick={() => setIsGenerationDialogOpen(true)}
                >
                  <Sparkles aria-hidden="true" />
                  生成可用素材
                </Button>
              ) : null}
            </div>
          </div>

          <ProjectAssetGenerationDialog
            allowFreeform={false}
            assets={projectDocument.assets}
            description={`生成后会进入项目素材库，再放入“${slot.label}”。`}
            generationOptions={generationOptions}
            isOpen={isGenerationDialogOpen}
            isRunning={false}
            isSavingAttachments={false}
            projectRootPath={projectRootPath}
            submitLabel="生成到项目素材"
            title={`生成${slot.label}`}
            onGenerateAsset={onGenerateAsset}
            onOpenChange={setIsGenerationDialogOpen}
          />

          <div className="grid gap-2 border-t border-border pt-4">
            <p className="m-0 text-xs font-medium text-muted-foreground">
              从项目素材放入
            </p>
            {compatibleAssets.length > 0 ? (
              <div className="grid gap-2 lg:grid-cols-2">
                {compatibleAssets.slice(0, 12).map((asset) => (
                  <AssetPickRow
                    asset={asset}
                    disabled={currentAssetIds.includes(asset.id) || !canAddAsset}
                    isCurrent={currentAssetIds.includes(asset.id)}
                    key={asset.id}
                    projectRootPath={projectRootPath}
                    onPlace={() => addAsset(asset.id)}
                  />
                ))}
              </div>
            ) : (
              <p className="m-0 rounded-md border border-dashed border-border px-3 py-3 text-xs leading-5 text-muted-foreground">
                没有适合这个内容的现成素材。
              </p>
            )}
          </div>
        </section>

        <section className="grid gap-4">
          <div className="flex items-center justify-between gap-3">
            <div className="grid gap-1">
              <h5 className="m-0 text-sm font-semibold tracking-normal">
                当前内容
              </h5>
              <p className="m-0 text-xs leading-5 text-muted-foreground">
                {items.length}
                {slot.maxItems ? `/${slot.maxItems}` : ""} 项，顺序就是页面里的展示顺序。
              </p>
            </div>
          </div>

          {items.length > 0 ? (
            <div className="grid gap-3">
              {items.map((item, index) => (
                <CollectionItemEditor
                  assets={projectDocument.assets}
                  item={item}
                  itemFields={slot.itemFields ?? []}
                  itemIndex={index}
                  itemTotal={items.length}
                  key={item.id}
                  projectRootPath={projectRootPath}
                  onFieldChange={updateItemField}
                  onMoveDown={
                    index < items.length - 1
                      ? () => moveItem(item.id, 1)
                      : undefined
                  }
                  onMoveUp={index > 0 ? () => moveItem(item.id, -1) : undefined}
                  onRemove={() => removeItem(item.id)}
                  onRemoveAsset={removeAssetHandler(item, removeAsset)}
                />
              ))}
            </div>
          ) : (
            <p className="m-0 rounded-md border border-dashed border-border px-3 py-3 text-xs leading-5 text-muted-foreground">
              还没有内容项。
            </p>
          )}
        </section>
      </div>
    </section>
  );
}

function CollectionItemEditor({
  assets,
  item,
  itemFields,
  itemIndex,
  itemTotal,
  onFieldChange,
  onMoveDown,
  onMoveUp,
  onRemove,
  onRemoveAsset,
  projectRootPath,
}: {
  assets: Asset[];
  item: AssetCollectionItemValue;
  itemFields: Extract<MechanismAssetSlot, { type: "assetCollection" }>["itemFields"];
  itemIndex: number;
  itemTotal: number;
  onFieldChange: (
    item: AssetCollectionItemValue,
    fieldId: string,
    value: string
  ) => void;
  onMoveDown?: () => void;
  onMoveUp?: () => void;
  onRemove: () => void;
  onRemoveAsset?: () => void;
  projectRootPath?: string;
}) {
  const projectAssetId =
    item.asset?.ref.source === "project" ? item.asset.ref.assetId : "";
  const asset =
    projectAssetId
      ? assets.find((candidate) => candidate.id === projectAssetId)
      : undefined;
  const source = asset ? projectAssetImageSource(asset, projectRootPath) : "";

  return (
    <article className="overflow-hidden rounded-md border border-border bg-card shadow-sm">
      <div className="grid grid-cols-[72px_minmax(0,1fr)_auto] items-center gap-3 p-3">
        <div className="grid size-[72px] place-items-center overflow-hidden rounded-sm bg-muted">
          {source ? (
            <img
              alt=""
              className="size-full object-cover"
              draggable={false}
              src={source}
            />
          ) : (
            <ImagePlus className="size-4 text-muted-foreground" aria-hidden="true" />
          )}
        </div>
        <div className="grid min-w-0 gap-1">
          <span className="flex items-center gap-1.5 text-xs font-medium text-foreground">
            <span className="rounded-sm bg-primary/10 px-1.5 py-0.5 text-[0.625rem] font-semibold text-primary">
              {itemIndex + 1}
            </span>
            <span className="truncate">
              {asset ? assetLabel(asset) : "未放入素材"}
            </span>
          </span>
          <span className="truncate text-[0.6875rem] text-muted-foreground">
            {asset ? assetCapabilityText(asset) : "可以先写文字，之后再放素材"}
          </span>
        </div>
        <div className="flex items-center gap-1">
          {itemTotal > 1 ? (
            <>
              <Button
                aria-label={`将第 ${itemIndex + 1} 项上移`}
                disabled={!onMoveUp}
                size="icon-sm"
                type="button"
                variant="ghost"
                onClick={onMoveUp}
              >
                <ArrowUp aria-hidden="true" />
              </Button>
              <Button
                aria-label={`将第 ${itemIndex + 1} 项下移`}
                disabled={!onMoveDown}
                size="icon-sm"
                type="button"
                variant="ghost"
                onClick={onMoveDown}
              >
                <ArrowDown aria-hidden="true" />
              </Button>
            </>
          ) : null}
          {onRemoveAsset ? (
            <Button
              aria-label={`移除第 ${itemIndex + 1} 项素材`}
              size="icon-sm"
              type="button"
              variant="ghost"
              onClick={onRemoveAsset}
            >
              <X aria-hidden="true" />
            </Button>
          ) : null}
          <Button
            aria-label={`删除第 ${itemIndex + 1} 项`}
            size="icon-sm"
            type="button"
            variant="ghost"
            onClick={onRemove}
          >
            <Trash2 aria-hidden="true" />
          </Button>
        </div>
      </div>

      {(itemFields ?? []).length > 0 ? (
        <div className="grid gap-3 border-t border-border bg-background/35 p-3">
          {(itemFields ?? []).map((field) => (
            <label
              className="grid gap-1 text-xs font-medium text-muted-foreground"
              key={field.id}
            >
              {field.label}
              <Textarea
                className="min-h-[84px] resize-y bg-card text-sm leading-6"
                value={item.fields?.[field.id]?.value ?? ""}
                onChange={(event) =>
                  onFieldChange(item, field.id, event.target.value)
                }
              />
            </label>
          ))}
        </div>
      ) : null}
    </article>
  );
}

function removeAssetHandler(
  item: AssetCollectionItemValue,
  removeAsset: (assetId: string) => void
) {
  if (item.asset?.ref.source !== "project") {
    return undefined;
  }

  const { assetId } = item.asset.ref;
  return () => removeAsset(assetId);
}

function AssetPickRow({
  asset,
  disabled,
  isCurrent,
  onPlace,
  projectRootPath,
}: {
  asset: Asset;
  disabled?: boolean;
  isCurrent?: boolean;
  onPlace: () => void;
  projectRootPath?: string;
}) {
  const source = projectAssetImageSource(asset, projectRootPath);

  return (
    <div className="grid grid-cols-[44px_minmax(0,1fr)_auto] items-center gap-2 rounded-md border border-border bg-background/75 p-2">
      <div className="size-11 overflow-hidden rounded-sm bg-muted">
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
          {assetCapabilityText(asset)}
        </span>
      </div>
      <Button
        disabled={disabled}
        size="icon-sm"
        type="button"
        variant="ghost"
        onClick={onPlace}
      >
        {isCurrent ? <Check aria-hidden="true" /> : <Plus aria-hidden="true" />}
      </Button>
    </div>
  );
}

export function contentGroupIdForSlot(
  groups: MechanismContentGroupDefinition[],
  slotId: string
) {
  return groups.find((group) =>
    group.fields.some((field) => field.kind === "slot" && field.slotId === slotId)
  )?.id;
}

export function contentGroupIdForDecorationAnchor(
  groups: MechanismContentGroupDefinition[],
  isSameAnchor: (left: PageDecorationAnchor, right: PageDecorationAnchor) => boolean,
  anchor: PageDecorationAnchor
) {
  return (
    groups.find((group) =>
      group.fields.some(
        (field) =>
          field.kind === "decorations" &&
          field.anchors.some((candidate) => isSameAnchor(candidate, anchor))
      )
    )?.id ??
    groups.find((group) =>
      group.fields.some((field) => isFlexibleDecorationField(field))
    )?.id
  );
}

export function preferredContentFieldForTarget({
  fields,
  preferredDecorationAnchor,
  preferredDecorationId,
  preferredSlotId,
}: {
  fields: MechanismContentGroupField[];
  preferredDecorationAnchor?: PageDecorationAnchor;
  preferredDecorationId?: string;
  preferredSlotId?: string;
}) {
  if (preferredSlotId) {
    const preferredSlotField = fields.find(
      (field) => field.kind === "slot" && field.slotId === preferredSlotId
    );

    if (preferredSlotField) {
      return preferredSlotField;
    }
  }

  if (!preferredDecorationId || !preferredDecorationAnchor) {
    return undefined;
  }

  return (
    fields.find(
      (field) =>
        field.kind === "decorations" &&
        field.anchors.some((anchor) =>
          isSamePageDecorationAnchor(anchor, preferredDecorationAnchor)
        )
    ) ?? fields.find((field) => isFlexibleDecorationField(field))
  );
}

function isFlexibleDecorationField(field: MechanismContentGroupField) {
  return field.kind === "decorations" && field.anchorScope === "all";
}

export function contentGroupsForTemplate(
  template: ReturnType<typeof getMechanismTemplate>
): MechanismContentGroupDefinition[] {
  if (!template) {
    return [];
  }

  const explicitGroups = template.contentGroups ?? [];
  const hasExplicitGroups = explicitGroups.length > 0;
  const baseGroups: MechanismContentGroupDefinition[] = hasExplicitGroups
    ? explicitGroups
    : [
        {
          fields: template.contentSlots.map((slot) => ({
            kind: "slot",
            slotId: slot.id,
          })),
          id: "content",
          label: "页面内容",
          primarySlotId: template.contentSlots[0]?.id,
          purpose: "管理这一页的文字、素材和可贴到任意位置的内容装饰。",
        },
      ];
  const groupedSlotIds = new Set(
    baseGroups.flatMap((group) =>
      group.fields.flatMap((field) =>
        field.kind === "slot" ? [field.slotId] : []
      )
    )
  );
  const groupedDecorationAnchorKeys = new Set(
    baseGroups.flatMap((group) =>
      group.fields.flatMap((field) =>
        field.kind === "decorations"
          ? field.anchors.map((anchor) => pageDecorationAnchorKey(anchor))
          : []
      )
    )
  );
  const defaultFields: MechanismContentGroupField[] = [];

  if (hasExplicitGroups) {
    defaultFields.push(
      ...template.contentSlots
        .filter((slot) => !groupedSlotIds.has(slot.id))
        .map((slot) => ({
          kind: "slot" as const,
          slotId: slot.id,
        }))
    );
  }

  if (!groupedDecorationAnchorKeys.has(pageDecorationAnchorKey(pageDecorationAnchor))) {
    defaultFields.push({
      anchorScope: "all",
      anchors: [pageDecorationAnchor],
      kind: "decorations",
      label: CONTENT_DECORATION_FIELD_LABEL,
    });
  }

  if (defaultFields.length === 0) {
    return baseGroups;
  }

  if (!hasExplicitGroups) {
    const [fallbackGroup] = baseGroups;

    return [
      {
        ...fallbackGroup,
        fields: [...fallbackGroup.fields, ...defaultFields],
      },
    ];
  }

  return [
    ...baseGroups,
    {
      fields: defaultFields,
      id: uniqueContentGroupId(baseGroups, "pageContent"),
      label: "页面内容",
      primarySlotId:
        defaultFields.find((field) => field.kind === "slot")?.slotId,
      purpose: "管理不属于具体机关部件的文字、素材和可贴到任意位置的内容装饰。",
    },
  ];
}

function uniqueContentGroupId(
  groups: MechanismContentGroupDefinition[],
  preferredId: string
) {
  if (!groups.some((group) => group.id === preferredId)) {
    return preferredId;
  }

  let index = 2;

  while (groups.some((group) => group.id === `${preferredId}-${index}`)) {
    index += 1;
  }

  return `${preferredId}-${index}`;
}

function fieldsForGroup(
  group: MechanismContentGroupDefinition,
  template: ReturnType<typeof getMechanismTemplate>
) {
  const slotIds = new Set(template?.contentSlots.map((slot) => slot.id) ?? []);

  return group.fields.filter(
    (field) => field.kind === "decorations" || slotIds.has(field.slotId)
  );
}

function contentFieldKey(field: MechanismContentGroupField) {
  return field.kind === "slot"
    ? `slot:${field.slotId}`
    : `decorations:${field.anchors.map((anchor) => JSON.stringify(anchor)).join("|")}`;
}

function contentFieldLabel(
  field: MechanismContentGroupField,
  template: ReturnType<typeof getMechanismTemplate>
) {
  if (field.kind === "decorations") {
    return field.label ?? "装饰";
  }

  return (
    template?.contentSlots.find((slot) => slot.id === field.slotId)?.label ??
    field.slotId
  );
}

function createUserTextField(
  value: string,
  existingField?: Field<string>
): Field<string> {
  return {
    confirmedByUser: true,
    origin: "user",
    ...(existingField?.sourceIds ? { sourceIds: existingField.sourceIds } : {}),
    value,
  };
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

function assetCapabilityText(asset: Asset) {
  const capabilities = resolveAssetCapabilities(asset);

  return capabilities.length
    ? capabilities.map((capability) => capabilityLabels[capability]).join(" / ")
    : "未标注能力";
}
