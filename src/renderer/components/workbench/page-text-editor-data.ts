import { getMechanismTemplate } from "@shared/mechanisms/templates";
import type {
  Field,
  MechanismSlot,
  Page,
  PageTextBinding,
  PageTextStyle,
  SlotValue,
} from "@shared/types";
import {
  defaultPageTextPlacement,
  isSameTextBinding,
  textBindingKey,
  textNodeId,
} from "@/components/mechanisms/page-layout";
import { normalizePageTextStyle } from "@/components/mechanisms/page-text-style";

export type PageTextEditorItem = {
  binding: PageTextBinding;
  group: "页面文字" | "机关文字";
  key: string;
  label: string;
  required?: boolean;
  style: PageTextStyle;
  value: string;
};

type PageFieldTextBinding = Extract<PageTextBinding, { type: "pageField" }>;

const pageFieldLabels: Record<PageFieldTextBinding["field"], string> = {
  title: "标题",
  caption: "页面短句",
  hiddenNote: "隐藏文字",
  story: "故事",
};

const editableSlotTypes = new Set<MechanismSlot["type"]>([
  "caption",
  "date",
  "text",
]);

export function collectPageTextEditorItems(page: Page): PageTextEditorItem[] {
  const pageItems = (Object.entries(pageFieldLabels) as Array<
    [PageFieldTextBinding["field"], string]
  >).map(([field, label]) => {
    const binding: PageTextBinding = { type: "pageField", field };

    return {
      binding,
      group: "页面文字" as const,
      key: textBindingKey(binding),
      label,
      required: field === "title" || field === "story",
      style: readPageTextStyle(page, binding),
      value: readPageTextValue(page, binding),
    };
  });
  const template = getMechanismTemplate(page.mechanism.templateId);
  const templateSlots =
    template?.requiredSlots.filter((slot) => editableSlotTypes.has(slot.type)) ?? [];
  const existingTextSlots = Object.entries(page.mechanism.slots)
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
    const slot = page.mechanism.slots[binding.slotId];

    return slot?.type === "text" ? slot.field.value : "";
  }

  return page[binding.field]?.value ?? "";
}

export function readPageTextStyle(
  page: Page,
  binding: PageTextBinding
): PageTextStyle {
  return (
    page.layout?.textNodes?.find((node) => isSameTextBinding(node.binding, binding))
      ?.style ?? {}
  );
}

export function updatePageTextValue(
  page: Page,
  binding: PageTextBinding,
  value: string,
  updatedAt?: string
): Page {
  if (binding.type === "mechanismSlot") {
    const existingSlot = page.mechanism.slots[binding.slotId];
    const existingField = existingSlot?.type === "text" ? existingSlot.field : undefined;
    const nextSlot: SlotValue = {
      type: "text",
      field: createUserTextField(value, existingField),
    };

    return {
      ...page,
      mechanism: {
        ...page.mechanism,
        slots: {
          ...page.mechanism.slots,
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

  if (binding.field === "caption") {
    return { ...page, caption: nextField, updatedAt: updatedAt ?? page.updatedAt };
  }

  return { ...page, hiddenNote: nextField, updatedAt: updatedAt ?? page.updatedAt };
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
