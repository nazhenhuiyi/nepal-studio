import { Check } from "lucide-react";
import {
  getMechanismMaterialPreset,
  resolveMechanismMaterialPresetId,
} from "@/components/mechanisms/materials/mechanism-materials";
import { getAccordionVariantConfig } from "@/components/mechanisms/presets/accordion-variants";
import { setMechanismVariant } from "@shared/mechanisms/asset-slots";
import { accordionTemplateId } from "@shared/mechanisms/accordion/anchors";
import { pullTabTemplateId } from "@shared/mechanisms/pull-tab/anchors";
import { getMechanismTemplate } from "@shared/mechanisms/templates";
import type { Page } from "@shared/types";

export function PageMechanismSettings({
  onPageChange,
  page,
}: {
  onPageChange: (page: Page) => void;
  page: Page;
}) {
  return (
    <GenericMechanismVariantSettings
      onPageChange={onPageChange}
      page={page}
    />
  );
}

function GenericMechanismVariantSettings({
  onPageChange,
  page,
}: {
  onPageChange: (page: Page) => void;
  page: Page;
}) {
  const template = getMechanismTemplate(page.mechanism.templateId);
  const variants = template?.variants ?? [];

  if (variants.length <= 1) {
    return (
      <section className="grid h-full place-items-center bg-card p-8 text-center text-xs text-muted-foreground">
        这一页没有额外机关设置。
      </section>
    );
  }

  const selectedVariantId = page.mechanism.variantId;

  return (
    <section className="flex h-full min-h-0 flex-col bg-card">
      <header className="grid gap-1 border-b border-border px-5 py-4 pr-14">
        <p className="m-0 text-xs font-medium text-muted-foreground">
          {template?.name ?? "机关外观"}
        </p>
        <h4 className="m-0 text-base font-semibold tracking-normal">
          选择变体
        </h4>
      </header>
      <div className="grid gap-2 overflow-y-auto px-5 py-4">
        {variants.map((variant) => {
          const isSelected = variant.id === selectedVariantId;
          const swatch = variantSwatchForMechanism(
            page.mechanism.templateId,
            variant.id
          );

          return (
            <button
              key={variant.id}
              aria-pressed={isSelected}
              className={`grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-md border px-3 py-3 text-left transition-colors ${
                isSelected
                  ? "border-primary/35 bg-primary/5"
                  : "border-border bg-background/75 hover:bg-muted/40"
              }`}
              type="button"
              onClick={() => {
                if (isSelected) {
                  return;
                }

                onPageChange(
                  setMechanismVariant(page, variant.id, new Date().toISOString())
                );
              }}
            >
              <span
                aria-hidden="true"
                className="size-8 rounded border border-border shadow-sm"
                style={{ backgroundColor: swatch }}
              />
              <span className="grid min-w-0 gap-0.5">
                <span className="text-sm font-medium text-foreground">
                  {variant.name}
                </span>
                <span className="line-clamp-2 text-xs leading-5 text-muted-foreground">
                  {variant.id}
                </span>
              </span>
              {isSelected ? (
                <Check className="size-4 text-primary" aria-hidden="true" />
              ) : (
                <span className="size-4" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function variantSwatchForMechanism(templateId: string, variantId: string) {
  if (templateId === accordionTemplateId) {
    return getAccordionVariantConfig(variantId).swatch;
  }

  if (templateId === pullTabTemplateId) {
    return getMechanismMaterialPreset(
      resolveMechanismMaterialPresetId(variantId)
    ).swatch;
  }

  return "#d8c49f";
}
