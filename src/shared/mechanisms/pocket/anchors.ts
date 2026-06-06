import {
  mechanismPartAnchorOption,
  type MechanismDecorationAnchorOption,
} from "@shared/mechanisms/definition";

export const pocketTemplateId = "pocket" as const;

export const pocketParts = {
  card: mechanismPartAnchorOption("pocket-card", "当前卡片", 352, 448),
  cardStack: mechanismPartAnchorOption("pocket-card-stack", "口袋卡片组", 608, 248),
  front: mechanismPartAnchorOption("pocket-front", "口袋正面", 672, 700),
} satisfies Record<string, MechanismDecorationAnchorOption>;

export const pocketDecorationAnchorOptions = [
  pocketParts.front,
  pocketParts.card,
] satisfies MechanismDecorationAnchorOption[];
