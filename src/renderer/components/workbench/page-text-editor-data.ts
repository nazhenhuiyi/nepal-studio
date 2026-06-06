import { getMechanismTemplate } from "@shared/mechanisms/templates";
import { isEmotionStaticTemplateId } from "@shared/mechanisms/emotion-static/template";
import type {
  Field,
  MechanismContentSlot,
  Page,
  PageDecorationAnchor,
  PageLayoutPlacement,
  PageTextBinding,
  PageTextExpression,
  PageTextStyle,
  PageTextTarget,
  SlotValue,
} from "@shared/types";
import { defaultEmotionStaticTextStyle } from "@shared/mechanisms/emotion-static/variants";
import {
  defaultPageTextPlacement,
  isSameTextTarget,
  resolvePageTextExpression,
  resolvePageTextStyle,
  textNodeId,
  textTargetKey,
} from "@/components/mechanisms/canvas/page-text-layout";
import { normalizePageTextStyle } from "@/components/mechanisms/canvas/page-text-style";
import { normalizePageTextExpression } from "@shared/page-text-expression";
import { persistedPageDecorationAnchor } from "@shared/page-decoration-anchor";

export type PageTextEditorItem = {
  binding: PageTextBinding;
  group: "机关文字";
  expression: PageTextExpression;
  key: string;
  label: string;
  placement: PageLayoutPlacement;
  required?: boolean;
  style: PageTextStyle;
  target: PageTextTarget;
  value: string;
};

export type PageTextEditorDraftCommit = {
  canEditExpression?: boolean;
  expression: PageTextExpression;
  fallbackPlacement: PageLayoutPlacement;
  style: PageTextStyle;
  value: string;
};

export function collectPageTextEditorItems(page: Page): PageTextEditorItem[] {
  const template = getMechanismTemplate(page.mechanism.templateId);
  const templateSlots =
    template?.contentSlots.filter((slot) => slot.type === "text") ?? [];
  const existingTextSlots = Object.entries(page.mechanism.content)
    .filter(([, value]) => value.type === "text")
    .map(([slotId]) => ({
      id: slotId,
      label: templateSlots.find((slot) => slot.id === slotId)?.label ?? slotId,
      required: false,
      type: "text" as const,
    }));
  const slotMap = new Map<
    string,
    Pick<MechanismContentSlot, "id" | "label" | "required">
  >();

  for (const slot of [...templateSlots, ...existingTextSlots]) {
    if (!slotMap.has(slot.id)) {
      slotMap.set(slot.id, slot);
    }
  }

  const surfaceTextItems =
    template?.surface?.items.filter(
      (item) => item.renderAs === "text-content"
    ) ?? [];
  const surfaceMechanismSlotIds = new Set(
    surfaceTextItems.flatMap((item) =>
      item.binding.type === "mechanismSlot" ? [item.binding.slotId] : []
    )
  );
  const slotItems = [...slotMap.values()]
    .filter((slot) => !surfaceMechanismSlotIds.has(slot.id))
    .map((slot) => {
      const binding: PageTextBinding = {
        type: "mechanismSlot",
        slotId: slot.id,
      };

      return createTextEditorItem(page, {
        binding,
        label: slot.label,
        required: slot.required,
      });
    });
  const surfaceItems = surfaceTextItems.map((item) => {
    const slot =
      item.binding.type === "mechanismSlot"
        ? slotMap.get(item.binding.slotId)
        : undefined;

    return createTextEditorItem(page, {
      anchor: item.anchor,
      binding: item.binding,
      label: item.label,
      placement: item.placement,
      required: slot?.required,
    });
  });

  return [...slotItems, ...surfaceItems];
}

function createTextEditorItem(
  page: Page,
  {
    anchor,
    binding,
    label,
    placement,
    required,
  }: {
    anchor?: PageDecorationAnchor;
    binding: PageTextBinding;
    label: string;
    placement?: PageLayoutPlacement;
    required?: boolean;
  }
): PageTextEditorItem {
  const persistedAnchor = persistedPageDecorationAnchor(anchor);
  const target = {
    ...(persistedAnchor ? { anchor: persistedAnchor } : {}),
    binding,
  };
  const fallbackPlacement = placement ?? defaultPageTextPlacement(page, binding);

  return {
    binding,
    group: "机关文字",
    expression: readPageTextExpression(page, target),
    key: textTargetKey(target),
    label,
    placement: fallbackPlacement,
    required,
    style: readPageTextStyle(page, target),
    target,
    value: readPageTextValue(page, binding),
  };
}

export function preferredPageTextTarget(page: Page): PageTextTarget | undefined {
  return collectPageTextEditorItems(page).find((item) => item.value.trim())?.target;
}

export function readPageTextValue(page: Page, binding: PageTextBinding) {
  if (binding.type === "mechanismSlot") {
    const slot = page.mechanism.content[binding.slotId];

    if (slot?.type === "text") {
      return slot.field.value;
    }

    return "";
  }

  if (binding.type === "mechanismCollectionField") {
    const slot = page.mechanism.content[binding.slotId];

    if (slot?.type !== "assetCollection") {
      return "";
    }

    return slot.items
      .map((item) => item.fields?.[binding.fieldId]?.value ?? "")
      .join("\n")
      .trim();
  }

  return page[binding.field]?.value ?? "";
}

export function readPageTextStyle(
  page: Page,
  targetInput: PageTextBinding | PageTextTarget
): PageTextStyle {
  const target = normalizeTextTarget(targetInput);

  return resolvePageTextStyle(
    page,
    target.binding,
    defaultEditorTextStyle(page, target.binding),
    target.anchor
  );
}

export function readPageTextExpression(
  page: Page,
  targetInput: PageTextBinding | PageTextTarget
): PageTextExpression {
  const target = normalizeTextTarget(targetInput);

  return resolvePageTextExpression(page, target.binding, {}, target.anchor);
}

export function updatePageTextValue(
  page: Page,
  binding: PageTextBinding,
  value: string,
  updatedAt?: string
): Page {
  if (binding.type === "mechanismSlot") {
    const existingSlot = page.mechanism.content[binding.slotId];
    const existingField =
      existingSlot?.type === "text" ? existingSlot.field : undefined;
    const nextSlot: SlotValue = {
      type: "text",
      field: createUserTextField(value, existingField),
    };

    return {
      ...page,
      mechanism: {
        ...page.mechanism,
        content: {
          ...page.mechanism.content,
          [binding.slotId]: nextSlot,
        },
      },
      updatedAt: updatedAt ?? page.updatedAt,
    };
  }

  if (binding.type === "mechanismCollectionField") {
    const existingSlot = page.mechanism.content[binding.slotId];
    const existingItems =
      existingSlot?.type === "assetCollection" ? existingSlot.items : [];
    const lines = value
      .replace(/\r\n/g, "\n")
      .split("\n")
      .map((line) => line.trim());
    const itemCount = Math.max(existingItems.length, lines.length);
    const nextSlot: SlotValue = {
      items: Array.from({ length: itemCount }, (_, index) => {
        const existingItem = existingItems[index];
        const line = lines[index] ?? "";
        const existingField = existingItem?.fields?.[binding.fieldId];

        return {
          ...(existingItem ?? { id: `item-${index + 1}` }),
          fields: {
            ...existingItem?.fields,
            [binding.fieldId]: createUserTextField(line, existingField),
          },
        };
      }).filter(
        (item) =>
          item.asset ||
          Object.values(item.fields ?? {}).some((field) => field.value.trim())
      ),
      type: "assetCollection",
    };

    return {
      ...page,
      mechanism: {
        ...page.mechanism,
        content: {
          ...page.mechanism.content,
          [binding.slotId]: nextSlot,
        },
      },
      updatedAt: updatedAt ?? page.updatedAt,
    };
  }

  const nextField = createUserTextField(value, page[binding.field]);

  if (binding.field === "title") {
    return { ...page, title: nextField, updatedAt: updatedAt ?? page.updatedAt };
  }

  if (binding.field === "story") {
    return { ...page, story: nextField, updatedAt: updatedAt ?? page.updatedAt };
  }

  return { ...page, story: nextField, updatedAt: updatedAt ?? page.updatedAt };
}

export function commitPageTextEditorDraft(
  page: Page,
  targetInput: PageTextBinding | PageTextTarget,
  draft: PageTextEditorDraftCommit,
  updatedAt?: string
): Page {
  const target = normalizeTextTarget(targetInput);
  const { binding } = target;
  let nextPage = page;
  const normalizedDraftStyle = normalizePageTextStyle(draft.style);
  const normalizedCurrentStyle = normalizePageTextStyle(
    readPageTextStyle(page, target)
  );
  const normalizedDraftExpression = normalizePageTextExpression(draft.expression);
  const normalizedCurrentExpression = normalizePageTextExpression(
    readPageTextExpression(page, target)
  );

  if (draft.value !== readPageTextValue(page, binding)) {
    nextPage = updatePageTextValue(nextPage, binding, draft.value, updatedAt);
  }

  if (!sameJson(normalizedDraftStyle, normalizedCurrentStyle)) {
    nextPage = updatePageTextStyle(
      nextPage,
      target,
      normalizedDraftStyle,
      updatedAt,
      draft.fallbackPlacement
    );
  }

  if (
    draft.canEditExpression &&
    !sameJson(normalizedDraftExpression, normalizedCurrentExpression)
  ) {
    nextPage = updatePageTextExpression(
      nextPage,
      target,
      normalizedDraftExpression,
      updatedAt,
      draft.fallbackPlacement
    );
  }

  return nextPage;
}

export function updatePageTextStyle(
  page: Page,
  targetInput: PageTextBinding | PageTextTarget,
  style: PageTextStyle,
  updatedAt?: string,
  fallbackPlacement?: PageLayoutPlacement
): Page {
  const target = normalizeTextTarget(targetInput);
  const textNodes = page.layout?.textNodes ?? [];
  const normalizedStyle = normalizePageTextStyle(style);
  let didReplace = false;
  const nextTextNodes = textNodes.map((node) => {
    if (!isSameTextTarget(node, target)) {
      return node;
    }

    didReplace = true;

    return {
      ...node,
      style: Object.keys(normalizedStyle).length > 0 ? normalizedStyle : undefined,
    };
  });

  if (!didReplace && Object.keys(normalizedStyle).length > 0) {
    nextTextNodes.push({
      ...(target.anchor ? { anchor: target.anchor } : {}),
      binding: target.binding,
      id: textNodeId(target.binding, target.anchor),
      placement: fallbackPlacement ?? defaultPageTextPlacement(page, target.binding),
      style: normalizedStyle,
    });
  }

  if (!didReplace && Object.keys(normalizedStyle).length === 0) {
    return updatedAt ? { ...page, updatedAt } : page;
  }

  return {
    ...page,
    layout: {
      ...page.layout,
      textNodes: nextTextNodes,
    },
    updatedAt: updatedAt ?? page.updatedAt,
  };
}

export function updatePageTextExpression(
  page: Page,
  targetInput: PageTextBinding | PageTextTarget,
  expression: PageTextExpression,
  updatedAt?: string,
  fallbackPlacement?: PageLayoutPlacement
): Page {
  const target = normalizeTextTarget(targetInput);
  const textNodes = page.layout?.textNodes ?? [];
  const normalizedExpression = normalizePageTextExpression(expression);
  let didReplace = false;
  const nextTextNodes = textNodes.map((node) => {
    if (!isSameTextTarget(node, target)) {
      return node;
    }

    didReplace = true;

    return {
      ...node,
      expression:
        Object.keys(normalizedExpression).length > 0
          ? normalizedExpression
          : undefined,
    };
  });

  if (!didReplace && Object.keys(normalizedExpression).length > 0) {
    nextTextNodes.push({
      ...(target.anchor ? { anchor: target.anchor } : {}),
      binding: target.binding,
      expression: normalizedExpression,
      id: textNodeId(target.binding, target.anchor),
      placement: fallbackPlacement ?? defaultPageTextPlacement(page, target.binding),
    });
  }

  if (!didReplace && Object.keys(normalizedExpression).length === 0) {
    return updatedAt ? { ...page, updatedAt } : page;
  }

  return {
    ...page,
    layout: {
      ...page.layout,
      textNodes: nextTextNodes,
    },
    updatedAt: updatedAt ?? page.updatedAt,
  };
}

function normalizeTextTarget(
  targetInput: PageTextBinding | PageTextTarget
): PageTextTarget {
  return "binding" in targetInput ? targetInput : { binding: targetInput };
}

function defaultEditorTextStyle(page: Page, binding: PageTextBinding): PageTextStyle {
  if (isEmotionStaticTemplateId(page.mechanism.templateId)) {
    return defaultEmotionStaticTextStyle(page, binding);
  }

  return {};
}

function sameJson(first: unknown, second: unknown) {
  return JSON.stringify(first) === JSON.stringify(second);
}

function createUserTextField(value: string, existingField?: Field<string>) {
  const nextField: Field<string> = {
    confirmedByUser: true,
    origin: "user",
    value,
  };

  if (existingField?.sourceIds) {
    nextField.sourceIds = existingField.sourceIds;
  }

  return nextField;
}
