import {
  defineMechanismParts,
  type MechanismDecorationAnchorOption,
} from "@shared/mechanisms/definition";

export const pullTabTemplateId = "pull-tab" as const;

export const pullTabParts = defineMechanismParts({
  card: {
    height: 360,
    label: "抽拉票根",
    width: 216,
  },
  pocket: {
    height: 330,
    label: "口袋套筒",
    width: 464,
  },
});

export const pullTabDecorationAnchorOptions = [
  pullTabParts.pocket,
  pullTabParts.card,
] satisfies MechanismDecorationAnchorOption[];
