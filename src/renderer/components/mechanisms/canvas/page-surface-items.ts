import {
  isMechanismAssetSlot,
  projectAssetIdsForSlotValue,
} from "@shared/mechanisms/asset-slots";
import { formatMechanismSurfaceText } from "@shared/mechanisms/surface-text-formatters";
import { getMechanismTemplate } from "@shared/mechanisms/templates";
import { pageDecorationAnchor } from "@shared/page-decoration-anchor";
import type {
  Asset,
  MechanismMaterialPresetId,
  Page,
  PageDecorationAnchor,
  PageLayoutPlacement,
  PageTextBinding,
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
  const items = surface.items.map((item): PageSurfaceItem => {
    if (item.renderAs === "asset-window") {
      return {
        anchor: item.anchor,
        binding: { type: "mechanismSlot", slotId: item.slotId },
        id: item.id,
        label: item.label,
        placement: item.placement,
        renderAs: {
          hasContent: Boolean(assetImageSource(slotAsset(assets, slots, item.slotId))),
          imageFit: item.imageFit,
          kind: "asset-window",
          materialPresetId: resolveSurfaceMaterialPreset(
            item.materialPreset,
            page
          ),
          placeholderLayerName: item.placeholderLayerName,
          source: assetImageSource(slotAsset(assets, slots, item.slotId)),
        },
        role: "primary-content",
      };
    }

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
        kind: "text",
        node: createTextNode(page, {
          binding: item.binding,
          label: item.label,
          placement: surfacePlacement,
          text: formatMechanismSurfaceText(text, item.format),
          variant: item.variant,
          anchor: item.anchor,
        }),
      },
      role: "text",
    };
  });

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
        kind: "text" as const,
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

export function buildMechanismSlotSurfaceItems({
  page,
  surfaceItems = [],
}: {
  page: Page;
  surfaceItems?: PageSurfaceItem[];
}): PageSurfaceItem[] {
  const template = getMechanismTemplate(page.mechanism.templateId);
  const surfaceBoundAssetSlotIds = new Set(
    surfaceItems.flatMap((item) =>
      item.binding.type === "mechanismSlot" &&
      item.renderAs.kind === "asset-window"
        ? [item.binding.slotId]
        : []
    )
  );

  return (template?.contentSlots ?? [])
    .filter(isMechanismAssetSlot)
    .filter(
      (slot) => Boolean(slot.editBounds) && !surfaceBoundAssetSlotIds.has(slot.id)
    )
    .map((slot): PageSurfaceItem => {
      const bounds = slot.editBounds;

      if (!bounds) {
        throw new Error("Expected mechanism asset slot edit bounds.");
      }

      const slotValue = page.mechanism.content[slot.id];

      return {
        anchor: { type: "page" },
        binding: { type: "mechanismSlot", slotId: slot.id },
        id: `surface-slot-${page.mechanism.templateId}-${slot.id}`,
        label: slot.label,
        placement: {
          height: bounds.height,
          rotation: bounds.rotation,
          width: bounds.width,
          x: bounds.x,
          y: bounds.y,
          zIndex: 900,
        },
        renderAs: {
          contentVisible: false,
          hasContent: projectAssetIdsForSlotValue(slotValue).length > 0,
          kind: "asset-window",
          source: "",
        },
        role: "primary-content",
      };
    });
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
