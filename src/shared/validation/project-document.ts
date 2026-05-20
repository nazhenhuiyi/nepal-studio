import { getMechanismTemplate } from "../mechanisms/templates";
import type {
  Asset,
  Field,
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
    for (const slot of template.requiredSlots) {
      const slotValue = page.mechanism.slots[slot.id];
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
          slot.originRequirement === "user" &&
          !isUserOrConfirmedField(effectiveTextField)
        ) {
          truthWarnings.push(`slot.${slot.id}`);
        }
      }

      if (slot.type === "asset" && slotValue?.type === "asset") {
        collectAssetOriginWarning(
          slot.originRequirement,
          slotValue.assetId,
          assetById,
          `slot.${slot.id}`,
          truthWarnings
        );
      }

      if (slot.type === "assetGroup" && slotValue?.type === "assetGroup") {
        slotValue.assetIds.forEach((assetId) =>
          collectAssetOriginWarning(
            slot.originRequirement,
            assetId,
            assetById,
            `slot.${slot.id}`,
            truthWarnings
          )
        );
      }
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
  const references = new Set<string>();

  page.assetIds.forEach((assetId) => references.add(assetId));
  Object.values(page.mechanism.slots).forEach((slot) => {
    if (slot.type === "asset") {
      references.add(slot.assetId);
    }

    if (slot.type === "assetGroup") {
      slot.assetIds.forEach((assetId) => references.add(assetId));
    }
  });

  return Array.from(references).filter((assetId) => !assetById.has(assetId));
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

  Object.entries(page.mechanism.slots).forEach(([slotId, slot]) => {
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
  originRequirement: "user" | "ai" | "any",
  assetId: string,
  assetById: Map<string, Asset>,
  path: string,
  truthWarnings: string[]
) {
  if (originRequirement === "any") {
    return;
  }

  const asset = assetById.get(assetId);

  if (asset && asset.origin !== originRequirement) {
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
    return slot.assetId.trim().length > 0;
  }

  return slot.assetIds.length > 0;
}

function isUserOrConfirmedField(field: Field<unknown>) {
  return field.origin === "user" || field.confirmedByUser;
}

function fieldText(field?: Field<string>) {
  return typeof field?.value === "string" ? field.value.trim() : "";
}
