import { projectAssetIdsForSlotValue } from "@shared/mechanisms/asset-slots";
import { formatMechanismSurfaceText } from "@shared/mechanisms/surface-text-formatters";
import { getMechanismTemplate } from "@shared/mechanisms/templates";
import { resolveMechanismMaterialPresetId } from "@/components/mechanisms/materials/mechanism-materials";
import type {
  Asset,
  MechanismSurfaceAssetContentItem as MechanismSurfaceAssetContentTemplateItem,
  MechanismSurfaceEditTargetItem as MechanismSurfaceEditTargetTemplateItem,
  MechanismSurfaceItem as MechanismSurfaceTemplateItem,
  MechanismSurfaceTextContentItem as MechanismSurfaceTextContentTemplateItem,
  MechanismMaterialPresetId,
  MechanismContentSlot,
  Page,
  PageDecorationAnchor,
  PageTextBinding,
  SlotValue,
} from "@shared/types";
import type { PageSurfaceItem } from "./PageSurfaceLayer";
import type { PageTextLayerNode } from "./PageTextLayer";
import { createPageTextNode } from "./page-text-node";
import {
  assetImageSource,
  fieldText,
  resolvedMechanismSlots,
  slotAsset,
  slotText,
} from "../data/mechanism-data";

export function buildPageSurfaceItems(
  page: Page,
  assets: Asset[]
): PageSurfaceItem[] {
  const template = getMechanismTemplate(page.mechanism.templateId);
  const surface = template?.surface;

  if (!surface) {
    return [];
  }

  const slots = resolvedMechanismSlots(page.mechanism);
  const contentSlotById = new Map(
    template.contentSlots.map((slot) => [slot.id, slot])
  );
  return surface.items.map((item): PageSurfaceItem =>
    buildTemplateSurfaceItem({ assets, contentSlotById, item, page, slots })
  );
}

export function buildPageTextSurfaceItems({
  anchor,
  editWhenEmpty = false,
  idPrefix,
  nodes,
  page,
}: {
  anchor: PageDecorationAnchor;
  editWhenEmpty?: boolean;
  idPrefix: string;
  nodes: PageTextLayerNode[];
  page: Page;
}): PageSurfaceItem[] {
  return nodes.map((node) => {
    const resolvedNode = createPageTextNode(page, {
      ...node,
      anchor,
      placement: node.placement,
    });

    return {
      anchor,
      binding: node.binding,
      id: `${idPrefix}-${textSurfaceBindingId(node.binding)}`,
      label: node.label,
      placement: resolvedNode.placement,
      renderAs: {
        editWhenEmpty,
        kind: "text-content" as const,
        node: resolvedNode,
      },
      role: "text" as const,
    };
  });
}

function buildTemplateSurfaceItem({
  assets,
  contentSlotById,
  item,
  page,
  slots,
}: {
  assets: Asset[];
  contentSlotById: Map<string, MechanismContentSlot>;
  item: MechanismSurfaceTemplateItem;
  page: Page;
  slots: Record<string, SlotValue>;
}): PageSurfaceItem {
  if ("slotId" in item) {
    return buildMechanismSlotSurfaceItem({
      assets,
      item,
      page,
      slotDefinition: contentSlotById.get(item.slotId),
      slots,
    });
  }

  return buildTextContentSurfaceItem({ item, page });
}

function buildMechanismSlotSurfaceItem({
  assets,
  item,
  page,
  slotDefinition,
  slots,
}: {
  assets: Asset[];
  item:
    | MechanismSurfaceAssetContentTemplateItem
    | MechanismSurfaceEditTargetTemplateItem;
  page: Page;
  slotDefinition?: MechanismContentSlot;
  slots: Record<string, SlotValue>;
}): PageSurfaceItem {
  const assetIds = projectAssetIdsForSlotValue(slots[item.slotId]);
  const slotType =
    slotDefinition?.type === "assetCollection"
      ? "assetCollection"
      : "asset";
  const base = {
    anchor: item.anchor,
    binding: { type: "mechanismSlot" as const, slotId: item.slotId },
    id: item.id,
    label: item.label,
    placement: item.placement,
    role: "primary-content" as const,
  };

  if (item.renderAs === "asset-content") {
    const source = assetImageSource(slotAsset(assets, slots, item.slotId));

    return {
      ...base,
      renderAs: {
        assetIds,
        hasContent: Boolean(source),
        imageFit: item.imageFit,
        kind: "asset-content" as const,
        materialPresetId: resolveSurfaceMaterialPreset(
          item.materialPreset,
          page
        ),
        placeholderLayerName: item.placeholderLayerName,
        slotType,
        source,
      },
    };
  }

  return {
    ...base,
    renderAs: {
      assetIds,
      hasContent: assetIds.length > 0,
      kind: "edit-target" as const,
      slotType,
    },
  };
}

function buildTextContentSurfaceItem({
  item,
  page,
}: {
  item: MechanismSurfaceTextContentTemplateItem;
  page: Page;
}): PageSurfaceItem {
  const text = textForBinding(page, item.binding);
  const node = createPageTextNode(page, {
    anchor: item.anchor,
    binding: item.binding,
    label: item.label,
    placement: item.placement,
    text: formatMechanismSurfaceText(text, item.format),
    variant: item.variant,
  });

  return {
    anchor: item.anchor,
    binding: item.binding,
    id: item.id,
    label: item.label,
    placement: node.placement,
    renderAs: {
      kind: "text-content" as const,
      node,
    },
    role: "text" as const,
  };
}

function textForBinding(page: Page, binding: PageTextBinding) {
  if (binding.type === "pageField") {
    return fieldText(page[binding.field]);
  }

  return slotText(resolvedMechanismSlots(page.mechanism), binding.slotId);
}

function textSurfaceBindingId(binding: PageTextBinding) {
  return binding.type === "pageField"
    ? `pageField-${binding.field}`
    : `mechanismSlot-${binding.slotId}`;
}

function resolveSurfaceMaterialPreset(
  materialPreset: "current" | MechanismMaterialPresetId | undefined,
  page: Page
): MechanismMaterialPresetId | undefined {
  if (!materialPreset) {
    return undefined;
  }

  if (materialPreset !== "current") {
    return materialPreset;
  }

  return resolveMechanismMaterialPresetId(page.mechanism.variantId);
}
