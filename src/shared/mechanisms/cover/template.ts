import { coverContentSlots } from "@shared/mechanisms/cover/content";
import {
  coverSurfaceItems,
  getCoverTextPlacement,
} from "@shared/mechanisms/cover/surface";
import {
  defaultVariant,
  namedVariant,
} from "@shared/mechanisms/definition";
import type { MechanismTemplate } from "@shared/types";

export const coverTemplateId = "cover" as const;

export const coverTemplate = {
  id: coverTemplateId,
  name: "封面页",
  description: "整本记忆书的礼物入口页，用封面视觉、书名和短句建立第一眼气质。",
  bestFor: ["入口", "对象", "整体语气"],
  defaultTextPlacement: getCoverTextPlacement,
  contentSlots: coverContentSlots,
  surface: {
    items: coverSurfaceItems,
  },
  variants: [defaultVariant(), namedVariant("birthday-handmade", "生日手作封面")],
  interactionMode: "click",
  animationPattern: "cover-open",
  difficulty: 1,
} satisfies MechanismTemplate;
