import {
  assetUsesForSlotValue,
  collectPageAssetRefs,
} from "../mechanisms/asset-slots";
import { isBuiltinMechanismAssetId } from "../mechanisms/builtin-assets";
import {
  getMechanismTemplate,
  getMechanismTemplateSlots,
} from "../mechanisms/templates";
import type {
  Asset,
  AssetRef,
  Field,
  MechanismAssetSlot,
  MechanismSlot,
  MechanismVisualSlot,
  NepalProjectDocument,
  Page,
  PageStatus,
  ProjectValidation,
  SlotValue,
} from "../types";

export function validateProjectDocument(
  projectId: string,
  document: NepalProjectDocument
): ProjectValidation {
  const assetById = new Map(document.assets.map((asset) => [asset.id, asset]));
  const pageResults = document.pages.map((page) =>
    validateProjectPage(page, assetById)
  );

  return {
    projectId,
    canPreview:
      pageResults.length > 0 && pageResults.every((result) => result.canPreview),
    pageResults,
    globalWarnings: collectGlobalWarnings(document),
  };
}

export function validateProjectPage(
  page: Page,
  assetById: Map<string, Asset>
) {
  const template = getMechanismTemplate(page.mechanism.templateId);
  const missingSlots: string[] = [];
  const missingAssets = collectMissingAssetReferences(page, assetById);
  const unconfirmedFields: string[] = [];
  const truthWarnings: string[] = [];

  collectUnconfirmedPageFields(page, unconfirmedFields);

  if (!fieldText(page.title)) {
    missingSlots.push("page.title");
  }

  if (!fieldText(page.story)) {
    missingSlots.push("page.story");
  }

  if (!template) {
    missingSlots.push("mechanism.templateId");
  } else {
    const contentSlotById = new Map(
      template.contentSlots.map((slot) => [slot.id, slot])
    );
    const visualSlotById = new Map(
      [...template.skinSlots, ...template.decorationSlots].map((slot) => [
        slot.id,
        slot,
      ])
    );
    const selectedSkin = template.skins.find(
      (skin) => skin.id === page.mechanism.skin.id
    );

    if (!selectedSkin) {
      missingSlots.push("mechanism.skin.id");
    }

    for (const slotId of Object.keys(page.mechanism.content)) {
      if (!contentSlotById.has(slotId)) {
        missingSlots.push(`content.${slotId}.unknown`);
      }
    }

    for (const [slotId, slotValue] of Object.entries(
      page.mechanism.skin.overrides ?? {}
    )) {
      const slot = visualSlotById.get(slotId);

      if (!slot) {
        missingSlots.push(`skin.overrides.${slotId}.unknown`);
      } else {
        validateAssetSlotUse({
          allowBuiltin: true,
          assetById,
          missingSlots,
          path: `skin.overrides.${slotId}`,
          slot,
          slotValue,
        });
      }
    }

    for (const skin of template.skins) {
      for (const slotId of Object.keys(skin.defaultSlots)) {
        const slot = visualSlotById.get(slotId);

        if (!slot) {
          missingSlots.push(`skin.${skin.id}.${slotId}.unknown`);
        } else {
          validateAssetSlotUse({
            allowBuiltin: true,
            assetById,
            missingSlots,
            path: `skin.${skin.id}.${slotId}`,
            slot,
            slotValue: skin.defaultSlots[slotId],
          });
        }

        for (const assetUse of assetUsesForSlotValue(skin.defaultSlots[slotId])) {
          collectMissingAssetReference(
            assetUse.ref,
            assetById,
            missingAssets
          );
        }
      }
    }

    for (const slot of template.contentSlots) {
      const slotValue = page.mechanism.content[slot.id];
      const effectiveTextField =
        slot.type === "text" && slotValue?.type === "text"
          ? slotValue.field
          : undefined;

      if (slot.required && !isSlotComplete(slotValue, effectiveTextField)) {
        missingSlots.push(`slot.${slot.id}`);
      }

      if (slot.type === "text" && effectiveTextField) {
        collectUnconfirmedField(
          effectiveTextField,
          `slot.${slot.id}`,
          unconfirmedFields
        );

        if (
          slot.provenanceRequirement === "user" &&
          !isUserOrConfirmedField(effectiveTextField)
        ) {
          truthWarnings.push(`slot.${slot.id}`);
        }
      }

      if (slot.type === "asset" && slotValue?.type === "asset") {
        validateAssetSlotUse({
          allowBuiltin: false,
          assetById,
          missingSlots,
          path: `slot.${slot.id}`,
          slot,
          slotValue,
        });
        collectAssetOriginWarning(
          slot.provenanceRequirement,
          slotValue.asset.ref,
          assetById,
          `slot.${slot.id}`,
          truthWarnings
        );
      }

      if (slot.type === "assetGroup" && slotValue?.type === "assetGroup") {
        validateAssetGroupSize(slot, slotValue, missingSlots);
        validateAssetSlotUse({
          allowBuiltin: false,
          assetById,
          missingSlots,
          path: `slot.${slot.id}`,
          slot,
          slotValue,
        });
        slotValue.assets.forEach((assetUse) =>
          collectAssetOriginWarning(
            slot.provenanceRequirement,
            assetUse.ref,
            assetById,
            `slot.${slot.id}`,
            truthWarnings
          )
        );
      }

      if (slotValue && slotValue.type !== slot.type) {
        missingSlots.push(`slot.${slot.id}.type`);
      }
    }

    for (const slot of getMechanismTemplateSlots(template)) {
      validateSlotDefinition(slot, missingSlots);
    }
  }

  const computedStatus = computePageStatus({
    missingAssets,
    missingSlots,
    page,
    truthWarnings,
    unconfirmedFields,
  });

  return {
    pageId: page.id,
    canPreview: computedStatus === "preview-ready",
    computedStatus,
    missingSlots,
    missingAssets,
    unconfirmedFields,
    truthWarnings,
  };
}

export function projectValidationByPageId(validation: ProjectValidation) {
  return new Map(validation.pageResults.map((result) => [result.pageId, result]));
}

function collectGlobalWarnings(document: NepalProjectDocument) {
  const warnings: string[] = [];

  if (!document.project) {
    warnings.push("project.missing");
  }

  return warnings;
}

function collectMissingAssetReferences(
  page: Page,
  assetById: Map<string, Asset>
) {
  const missingAssets: string[] = [];

  for (const ref of collectPageAssetRefs(page)) {
    collectMissingAssetReference(ref, assetById, missingAssets);
  }

  return missingAssets;
}

function collectMissingAssetReference(
  ref: AssetRef,
  assetById: Map<string, Asset>,
  missingAssets: string[]
) {
  if (assetRefExists(ref, assetById)) {
    return;
  }

  const formattedRef = formatAssetRef(ref);

  if (!missingAssets.includes(formattedRef)) {
    missingAssets.push(formattedRef);
  }
}

function collectUnconfirmedPageFields(
  page: Page,
  unconfirmedFields: string[]
) {
  collectUnconfirmedField(page.title, "page.title", unconfirmedFields);
  collectUnconfirmedField(page.chapter, "page.chapter", unconfirmedFields);
  collectUnconfirmedField(page.story, "page.story", unconfirmedFields);
  collectUnconfirmedField(page.visualNote, "page.visualNote", unconfirmedFields);
  collectUnconfirmedField(page.creatorNote, "page.creatorNote", unconfirmedFields);

  Object.entries(page.mechanism.content).forEach(([slotId, slot]) => {
    if (slot.type === "text") {
      collectUnconfirmedField(slot.field, `slot.${slotId}`, unconfirmedFields);
    }
  });
}

function collectUnconfirmedField(
  field: Field<unknown> | undefined,
  path: string,
  unconfirmedFields: string[]
) {
  if (
    field?.origin === "ai" &&
    !field.confirmedByUser &&
    !unconfirmedFields.includes(path)
  ) {
    unconfirmedFields.push(path);
  }
}

function collectAssetOriginWarning(
  provenanceRequirement: "user" | "ai" | "any",
  assetRef: AssetRef,
  assetById: Map<string, Asset>,
  path: string,
  truthWarnings: string[]
) {
  if (provenanceRequirement === "any" || assetRef.source !== "project") {
    return;
  }

  const asset = assetById.get(assetRef.assetId);

  if (asset && asset.origin !== provenanceRequirement) {
    if (!truthWarnings.includes(path)) {
      truthWarnings.push(path);
    }
  }
}

function computePageStatus({
  missingAssets,
  missingSlots,
  page,
  truthWarnings,
  unconfirmedFields,
}: {
  missingAssets: string[];
  missingSlots: string[];
  page: Page;
  truthWarnings: string[];
  unconfirmedFields: string[];
}): PageStatus {
  if (!fieldText(page.title) || !fieldText(page.story)) {
    return "draft";
  }

  if (missingSlots.length > 0 || missingAssets.length > 0) {
    return "missing-assets";
  }

  if (unconfirmedFields.length > 0 || truthWarnings.length > 0) {
    return "needs-confirmation";
  }

  return "preview-ready";
}

function isSlotComplete(slot: SlotValue | undefined, textField?: Field<string>) {
  if (textField) {
    return fieldText(textField).length > 0;
  }

  if (!slot) {
    return false;
  }

  if (slot.type === "text") {
    return fieldText(slot.field).length > 0;
  }

  if (slot.type === "asset") {
    return assetUsesForSlotValue(slot).length > 0;
  }

  return assetUsesForSlotValue(slot).length > 0;
}

function isUserOrConfirmedField(field: Field<unknown>) {
  return field.origin === "user" || field.confirmedByUser;
}

function fieldText(field?: Field<string>) {
  return typeof field?.value === "string" ? field.value.trim() : "";
}

function assetRefExists(ref: AssetRef, assetById: Map<string, Asset>) {
  return ref.source === "project"
    ? assetById.has(ref.assetId)
    : isBuiltinMechanismAssetId(ref.id);
}

function formatAssetRef(ref: AssetRef) {
  return ref.source === "project" ? ref.assetId : `builtin:${ref.id}`;
}

function validateAssetSlotUse({
  allowBuiltin,
  assetById,
  missingSlots,
  path,
  slot,
  slotValue,
}: {
  allowBuiltin: boolean;
  assetById: Map<string, Asset>;
  missingSlots: string[];
  path: string;
  slot: MechanismAssetSlot | MechanismVisualSlot;
  slotValue: SlotValue;
}) {
  for (const assetUse of assetUsesForSlotValue(slotValue)) {
    const ref = assetUse.ref;

    if (ref.source === "builtin") {
      if (!allowBuiltin) {
        pushUnique(missingSlots, `${path}.source`);
      }

      continue;
    }

    const asset = assetById.get(ref.assetId);

    if (
      asset &&
      slot.acceptedAssetTypes &&
      !slot.acceptedAssetTypes.includes(asset.type)
    ) {
      pushUnique(missingSlots, `${path}.assetType`);
    }
  }
}

function validateAssetGroupSize(
  slot: MechanismAssetSlot,
  slotValue: SlotValue,
  missingSlots: string[]
) {
  if (slot.type !== "assetGroup" || slotValue.type !== "assetGroup") {
    return;
  }

  if (slot.minItems !== undefined && slotValue.assets.length < slot.minItems) {
    pushUnique(missingSlots, `slot.${slot.id}.minItems`);
  }

  if (slot.maxItems !== undefined && slotValue.assets.length > slot.maxItems) {
    pushUnique(missingSlots, `slot.${slot.id}.maxItems`);
  }
}

function validateSlotDefinition(slot: MechanismSlot, missingSlots: string[]) {
  if (!slot.purpose.trim()) {
    missingSlots.push(`template.${slot.id}.purpose`);
  }

  if (slot.aiRules.length === 0) {
    missingSlots.push(`template.${slot.id}.aiRules`);
  }
}

function pushUnique(values: string[], value: string) {
  if (!values.includes(value)) {
    values.push(value);
  }
}
