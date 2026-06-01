import { getMechanismTemplate } from "@shared/mechanisms/templates";
import type {
  Field,
  MechanismSlot,
  Page,
  PageTextBinding,
  PageTextExpression,
  PageTextStyle,
  SlotValue,
} from "@shared/types";
import {
  defaultEmotionStaticTextStyle,
  defaultPageTextPlacement,
  isSameTextBinding,
  resolvePageTextStyle,
  textBindingKey,
  textNodeId,
} from "@/components/mechanisms/canvas/page-layout";
import { normalizePageTextStyle } from "@/components/mechanisms/canvas/page-text-style";
import { normalizePageTextExpression } from "@shared/page-text-expression";

export type PageTextEditorItem = {
  binding: PageTextBinding;
  group: "页面文字" | "机关文字";
  expression: PageTextExpression;
  key: string;
  label: string;
  required?: boolean;
  style: PageTextStyle;
  value: string;
};

export type PageTextEditorDraftCommit = {
  canEditExpression?: boolean;
  expression: PageTextExpression;
  style: PageTextStyle;
  value: string;
};

type PageFieldTextBinding = Extract<PageTextBinding, { type: "pageField" }>;
type PrimaryPageTextField = Extract<PageFieldTextBinding["field"], "title" | "story">;

const pageFieldLabels: Record<PrimaryPageTextField, string> = {
  title: "标题",
  story: "故事",
};

export function collectPageTextEditorItems(page: Page): PageTextEditorItem[] {
  const pageItems = (Object.entries(pageFieldLabels) as Array<
    [PrimaryPageTextField, string]
  >).map(([field, label]) => {
    const binding: PageTextBinding = { type: "pageField", field };

    return {
      binding,
      group: "页面文字" as const,
      expression: readPageTextExpression(page, binding),
      key: textBindingKey(binding),
      label,
      required: field === "title" || field === "story",
      style: readPageTextStyle(page, binding),
      value: readPageTextValue(page, binding),
    };
  });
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
  const slotMap = new Map<string, Pick<MechanismSlot, "id" | "label" | "required">>();

  for (const slot of [...templateSlots, ...existingTextSlots]) {
    if (!slotMap.has(slot.id)) {
      slotMap.set(slot.id, slot);
    }
  }

  const slotItems = [...slotMap.values()].map((slot) => {
    const binding: PageTextBinding = {
      type: "mechanismSlot",
      slotId: slot.id,
    };

    return {
      binding,
      group: "机关文字" as const,
      expression: readPageTextExpression(page, binding),
      key: textBindingKey(binding),
      label: slot.label,
      required: slot.required,
      style: readPageTextStyle(page, binding),
      value: readPageTextValue(page, binding),
    };
  });

  return [...pageItems, ...slotItems];
}

export function preferredPageTextBinding(page: Page): PageTextBinding | undefined {
  return collectPageTextEditorItems(page).find((item) => item.value.trim())?.binding;
}

export function readPageTextValue(page: Page, binding: PageTextBinding) {
  if (binding.type === "mechanismSlot") {
    const slot = page.mechanism.content[binding.slotId];

    if (slot?.type === "text") {
      return slot.field.value;
    }

    return "";
  }

  return page[binding.field]?.value ?? "";
}

export function readPageTextStyle(
  page: Page,
  binding: PageTextBinding
): PageTextStyle {
  return resolvePageTextStyle(page, binding, defaultEditorTextStyle(page, binding));
}

export function readPageTextExpression(
  page: Page,
  binding: PageTextBinding
): PageTextExpression {
  return (
    page.layout?.textNodes?.find((node) => isSameTextBinding(node.binding, binding))
      ?.expression ?? {}
  );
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
  binding: PageTextBinding,
  draft: PageTextEditorDraftCommit,
  updatedAt?: string
): Page {
  let nextPage = page;
  const normalizedDraftStyle = normalizePageTextStyle(draft.style);
  const normalizedCurrentStyle = normalizePageTextStyle(
    readPageTextStyle(page, binding)
  );
  const normalizedDraftExpression = normalizePageTextExpression(draft.expression);
  const normalizedCurrentExpression = normalizePageTextExpression(
    readPageTextExpression(page, binding)
  );

  if (draft.value !== readPageTextValue(page, binding)) {
    nextPage = updatePageTextValue(nextPage, binding, draft.value, updatedAt);
  }

  if (!sameJson(normalizedDraftStyle, normalizedCurrentStyle)) {
    nextPage = updatePageTextStyle(
      nextPage,
      binding,
      normalizedDraftStyle,
      updatedAt
    );
  }

  if (
    draft.canEditExpression &&
    !sameJson(normalizedDraftExpression, normalizedCurrentExpression)
  ) {
    nextPage = updatePageTextExpression(
      nextPage,
      binding,
      normalizedDraftExpression,
      updatedAt
    );
  }

  return nextPage;
}

export function updatePageTextStyle(
  page: Page,
  binding: PageTextBinding,
  style: PageTextStyle,
  updatedAt?: string
): Page {
  const textNodes = page.layout?.textNodes ?? [];
  const normalizedStyle = normalizePageTextStyle(style);
  let didReplace = false;
  const nextTextNodes = textNodes.map((node) => {
    if (!isSameTextBinding(node.binding, binding)) {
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
      binding,
      id: textNodeId(binding),
      placement: defaultPageTextPlacement(page, binding),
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
  binding: PageTextBinding,
  expression: PageTextExpression,
  updatedAt?: string
): Page {
  const textNodes = page.layout?.textNodes ?? [];
  const normalizedExpression = normalizePageTextExpression(expression);
  let didReplace = false;
  const nextTextNodes = textNodes.map((node) => {
    if (!isSameTextBinding(node.binding, binding)) {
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
      binding,
      expression: normalizedExpression,
      id: textNodeId(binding),
      placement: defaultPageTextPlacement(page, binding),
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

function defaultEditorTextStyle(page: Page, binding: PageTextBinding): PageTextStyle {
  if (page.mechanism.templateId === "emotion-static") {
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
