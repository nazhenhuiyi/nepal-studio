import {
  resolveDecorationAnchor,
} from "@/components/decorations/decoration-anchors";
import type {
  Asset,
  MechanismMaterialPresetId,
  Page,
  PageDecorationAnchor,
  PageLayoutPlacement,
  PageTextBinding,
} from "@shared/types";
import type { PageSurfaceItem } from "./PageSurfaceLayer";
import type {
  PageTextLayerNode,
  PageTextLayerVariant,
} from "./PageTextLayer";
import {
  defaultPageTextPlacement,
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

export type PageSurfaceContract = {
  includeLayoutDecorations?: boolean;
  items: PageSurfaceContractItem[];
};

export type PageSurfaceContractItem =
  | PageSurfaceAssetWindowContractItem
  | PageSurfaceTextContractItem;

export type PageSurfaceAssetWindowContractItem = {
  anchor: PageDecorationAnchor;
  imageFit?: "contain" | "cover";
  id: string;
  label: string;
  materialPresetId?: MechanismMaterialPresetId;
  placement: PageLayoutPlacement;
  placeholderLayerName?: string;
  renderAs: "asset-window";
  slotId: string;
};

export type PageSurfaceTextContractItem = {
  anchor: PageDecorationAnchor;
  binding: PageTextBinding;
  formatText?: (text: string) => string;
  id: string;
  label: string;
  renderAs: "text";
  toPagePlacement?: (localPlacement: PageLayoutPlacement) => PageLayoutPlacement;
  toSurfacePlacement?: (pagePlacement: PageLayoutPlacement) => PageLayoutPlacement;
  variant: PageTextLayerVariant;
};

export function buildPageSurfaceItems(
  page: Page,
  assets: Asset[],
  contract: PageSurfaceContract
): PageSurfaceItem[] {
  const slots = resolvedMechanismSlots(page.mechanism);
  const items = contract.items.map((item): PageSurfaceItem => {
    if (item.renderAs === "asset-window") {
      return {
        anchor: item.anchor,
        binding: { type: "mechanismSlot", slotId: item.slotId },
        id: item.id,
        label: item.label,
        placement: item.placement,
        renderAs: {
          imageFit: item.imageFit,
          kind: "asset-window",
          materialPresetId: item.materialPresetId,
          placeholderLayerName: item.placeholderLayerName,
          source: assetImageSource(slotAsset(assets, slots, item.slotId)),
        },
        role: "primary-content",
      };
    }

    const pagePlacement = resolvePageTextPlacement(
      page,
      item.binding,
      defaultPageTextPlacement(page, item.binding)
    );
    const surfacePlacement =
      item.toSurfacePlacement?.(pagePlacement) ?? pagePlacement;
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
          text: item.formatText?.(text) ?? text,
          variant: item.variant,
        }),
        toPagePlacement: item.toPagePlacement,
      },
      role: "text",
    };
  });

  if (!contract.includeLayoutDecorations) {
    return items;
  }

  return [
    ...items,
    ...(page.layout?.decorations ?? []).map((decoration) => ({
      anchor: resolveDecorationAnchor(page, decoration),
      binding: { type: "pageDecoration" as const, decorationId: decoration.id },
      id: `surface-item-${decoration.id}`,
      label: decoration.title || decoration.kind,
      placement: decoration.placement,
      renderAs: { kind: "page-decoration" as const },
      role: "decoration" as const,
    })),
  ];
}

function textForBinding(page: Page, binding: PageTextBinding) {
  if (binding.type === "pageField") {
    return fieldText(page[binding.field]);
  }

  return slotText(resolvedMechanismSlots(page.mechanism), binding.slotId);
}

function createTextNode(
  page: Page,
  {
    binding,
    label,
    placement,
    text,
    variant,
  }: Pick<PageTextLayerNode, "binding" | "label" | "text" | "variant"> & {
    placement: PageLayoutPlacement;
  }
): PageTextLayerNode {
  return {
    binding,
    label,
    placement,
    style: resolvePageTextStyle(page, binding),
    text,
    variant,
  };
}
