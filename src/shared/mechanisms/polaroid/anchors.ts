import {
  mechanismPartAnchorOption,
  type MechanismDecorationAnchorOption,
} from "@shared/mechanisms/definition";

export const polaroidTemplateId = "polaroid" as const;

export const polaroidParts = {
  back: mechanismPartAnchorOption("polaroid-paper", "相纸背面", 300, 400, {
    side: "back",
  }),
  front: mechanismPartAnchorOption("polaroid-paper", "相纸正面", 300, 400, {
    side: "front",
  }),
} satisfies Record<string, MechanismDecorationAnchorOption>;

export const polaroidDecorationAnchorOptions = [
  polaroidParts.front,
  polaroidParts.back,
] satisfies MechanismDecorationAnchorOption[];
