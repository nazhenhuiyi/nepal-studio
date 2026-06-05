import { projectAssetIdsForSlotValue } from "@shared/mechanisms/asset-slots";
import { formatMechanismSurfaceText } from "@shared/mechanisms/surface-text-formatters";
import { getMechanismTemplate } from "@shared/mechanisms/templates";
import { pageDecorationAnchor } from "@shared/page-decoration-anchor";
import type {
  Asset,
  MechanismSurfaceAssetContentItem as MechanismSurfaceAssetContentTemplateItem,
  MechanismSurfaceEditTargetItem as MechanismSurfaceEditTargetTemplateItem,
  MechanismSurfaceItem as MechanismSurfaceTemplateItem,
  MechanismSurfaceTextContentItem as MechanismSurfaceTextContentTemplateItem,
  MechanismMaterialPresetId,
  Page,
  PageDecorationAnchor,
  PageLayoutPlacement,
  PageTextBinding,
  SlotValue,
} from "@shared/types";
import type { PageSurfaceItem } from "./PageSurfaceLayer";
import type { PageTextLayerNode } from "./PageTextLayer";
import {
  defaultPageTextPlacement,
  resolvePageTextExpression,
  resolvePageTextPlacement,
  resolvePageTextStyle,
} from "./page-layout";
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
  const items = surface.items.map((item): PageSurfaceItem =>
    buildTemplateSurfaceItem({ assets, item, page, slots })
  );

  if (!surface.includeLayoutDecorations) {
    return items;
  }

  return [
    ...items,
    ...(page.layout?.decorations ?? []).map((decoration) => ({
      anchor: decoration.anchor ?? pageDecorationAnchor,
      binding: { type: "pageDecoration" as const, decorationId: decoration.id },
      id: `surface-item-${decoration.id}`,
      label: decoration.title || decoration.kind,
      placement: decoration.placement,
      renderAs: { kind: "page-decoration" as const },
      role: "decoration" as const,
    })),
  ];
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
    const placement = resolvePageTextPlacement(
      page,
      node.binding,
      node.placement,
      anchor
    );

    return {
      anchor,
      binding: node.binding,
      id: `${idPrefix}-${textSurfaceBindingId(node.binding)}`,
      label: node.label,
      placement,
      renderAs: {
        editWhenEmpty,
        kind: "text-content" as const,
        node: {
          ...node,
          expression: resolvePageTextExpression(
            page,
            node.binding,
            node.expression,
            anchor
          ),
          placement,
          style: resolvePageTextStyle(page, node.binding, node.style, anchor),
        },
      },
      role: "text" as const,
    };
  });
}

function buildTemplateSurfaceItem({
  assets,
  item,
  page,
  slots,
}: {
  assets: Asset[];
  item: MechanismSurfaceTemplateItem;
  page: Page;
  slots: Record<string, SlotValue>;
}): PageSurfaceItem {
  if ("slotId" in item) {
    return buildMechanismSlotSurfaceItem({ assets, item, page, slots });
  }

  return buildTextContentSurfaceItem({ item, page });
}

function buildMechanismSlotSurfaceItem({
  assets,
  item,
  page,
  slots,
}: {
  assets: Asset[];
  item:
    | MechanismSurfaceAssetContentTemplateItem
    | MechanismSurfaceEditTargetTemplateItem;
  page: Page;
  slots: Record<string, SlotValue>;
}): PageSurfaceItem {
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
        hasContent: Boolean(source),
        imageFit: item.imageFit,
        kind: "asset-content" as const,
        materialPresetId: resolveSurfaceMaterialPreset(
          item.materialPreset,
          page
        ),
        placeholderLayerName: item.placeholderLayerName,
        source,
      },
    };
  }

  return {
    ...base,
    renderAs: {
      hasContent: projectAssetIdsForSlotValue(slots[item.slotId]).length > 0,
      kind: "edit-target" as const,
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
  const fallbackPlacement =
    item.placement ?? defaultPageTextPlacement(page, item.binding);
  const surfacePlacement = resolvePageTextPlacement(
    page,
    item.binding,
    fallbackPlacement,
    item.anchor
  );
  const text = textForBinding(page, item.binding);

  return {
    anchor: item.anchor,
    binding: item.binding,
    id: item.id,
    label: item.label,
    placement: surfacePlacement,
    renderAs: {
      kind: "text-content" as const,
      node: createTextNode(page, {
        binding: item.binding,
        label: item.label,
        placement: surfacePlacement,
        text: formatMechanismSurfaceText(text, item.format),
        variant: item.variant,
        anchor: item.anchor,
      }),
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

  return page.mechanism.skin.id === "soft-fiber" ||
    page.mechanism.skin.id === "printed-ticket"
    ? page.mechanism.skin.id
    : "warm-paper";
}

function createTextNode(
  page: Page,
  {
    anchor,
    binding,
    label,
    placement,
    text,
    variant,
  }: Pick<PageTextLayerNode, "binding" | "label" | "text" | "variant"> & {
    anchor: PageDecorationAnchor;
    placement: PageLayoutPlacement;
  }
): PageTextLayerNode {
  return {
    binding,
    expression: resolvePageTextExpression(page, binding, {}, anchor),
    label,
    placement,
    style: resolvePageTextStyle(page, binding, {}, anchor),
    text,
    variant,
  };
}
