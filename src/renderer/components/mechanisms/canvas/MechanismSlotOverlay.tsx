import {
  isMechanismAssetSlot,
  projectAssetIdsForSlotValue,
} from "@shared/mechanisms/asset-slots";
import { getMechanismTemplate } from "@shared/mechanisms/templates";
import type { Page } from "@shared/types";
import type { MechanismEditController } from "../registry/mechanism-renderer-types";

type MechanismSlotOverlayProps = {
  editController?: MechanismEditController;
  page: Page;
};

export function MechanismSlotOverlay({
  editController,
  page,
}: MechanismSlotOverlayProps) {
  if (!editController?.canEditCanvas || !editController.onEditSlot) {
    return null;
  }

  const template = getMechanismTemplate(page.mechanism.templateId);
  const slots = (template?.contentSlots ?? []).filter(
    (slot) =>
      isMechanismAssetSlot(slot) &&
      Boolean(slot.editBounds) &&
      Boolean(
        slot.acceptedCapabilities?.some(
          (capability) => capability !== "original-photo"
        )
      )
  );

  if (slots.length === 0) {
    return null;
  }

  return (
    <div className="pointer-events-none absolute inset-0 z-[520]">
      {slots.map((slot) => {
        const bounds = slot.editBounds;

        if (!bounds) {
          return null;
        }

        const hasAsset =
          projectAssetIdsForSlotValue(page.mechanism.content[slot.id]).length > 0;

        return (
          <div
            className={`absolute rounded-md border border-dashed ${
              hasAsset
                ? "border-primary/55 bg-primary/5"
                : "border-amber-500/75 bg-amber-100/25"
            }`}
            key={slot.id}
            style={{
              height: bounds.height,
              left: bounds.x,
              top: bounds.y,
              transform: `rotate(${bounds.rotation}deg)`,
              width: bounds.width,
            }}
          >
            <button
              aria-label={`编辑插槽：${slot.label}`}
              className={`pointer-events-auto absolute left-2 top-2 max-w-[calc(100%-16px)] truncate rounded-sm px-2 py-1 text-left text-[0.625rem] font-medium shadow-sm outline-none transition focus-visible:ring-2 focus-visible:ring-ring/40 ${
                hasAsset
                  ? "bg-primary text-primary-foreground"
                  : "bg-amber-500 text-white"
              }`}
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                editController.onEditSlot?.(slot.id);
              }}
            >
              {hasAsset ? slot.label : `空位 · ${slot.label}`}
            </button>
          </div>
        );
      })}
    </div>
  );
}
