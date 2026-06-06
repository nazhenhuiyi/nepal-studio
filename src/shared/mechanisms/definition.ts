import type {
  MechanismContentSlot,
  PageDecorationAnchor,
  PageTextBinding,
} from "@shared/types";

type WithoutId<T> = T extends { id: string } ? Omit<T, "id"> : never;

type MechanismSlotInput = WithoutId<MechanismContentSlot>;

type MechanismPartInput = {
  height: number;
  label: string;
  width: number;
};

type MechanismPartAnchor = Extract<
  PageDecorationAnchor,
  { type: "mechanismPart" }
>;

export function defineMechanismSlots<
  const Slots extends Record<string, MechanismSlotInput>,
>(slots: Slots) {
  return Object.fromEntries(
    Object.entries(slots).map(([id, slot]) => [id, { ...slot, id }])
  ) as unknown as {
    [Key in keyof Slots]: Slots[Key] & { id: Key & string };
  };
}

export function defineMechanismParts<
  const Parts extends Record<string, MechanismPartInput>,
>(parts: Parts) {
  return Object.fromEntries(
    Object.entries(parts).map(([partId, part]) => [
      partId,
      {
        ...part,
        anchor: {
          type: "mechanismPart",
          partId,
        },
      },
    ])
  ) as {
    [Key in keyof Parts]: Parts[Key] & {
      anchor: MechanismPartAnchor & { partId: Key & string };
    };
  };
}

export function mechanismSlotBinding(
  slot: Pick<MechanismContentSlot, "id">
): PageTextBinding {
  return {
    type: "mechanismSlot",
    slotId: slot.id,
  };
}

export function surfaceItemIdForSlot(slot: Pick<MechanismContentSlot, "id">) {
  return `surface-item-${kebabIdentifier(slot.id)}`;
}

function kebabIdentifier(identifier: string) {
  return identifier
    .replace(/([a-z0-9])([A-Z])/gu, "$1-$2")
    .replace(/[\s_]+/gu, "-")
    .toLowerCase();
}
