import {
  mechanismPartAnchorOption,
  type MechanismDecorationAnchorOption,
} from "@shared/mechanisms/definition";

export const openWindowTemplateId = "open-window" as const;

export const openWindowParts = {
  inside: mechanismPartAnchorOption("open-window-inside", "窗内照片", 354, 354),
  leftDoor: mechanismPartAnchorOption(
    "open-window-left-door",
    "左窗门",
    212,
    355
  ),
  noteStrip: mechanismPartAnchorOption(
    "open-window-note-strip",
    "窗下纸条",
    430,
    90
  ),
  rightDoor: mechanismPartAnchorOption(
    "open-window-right-door",
    "右窗门",
    212,
    355
  ),
} satisfies Record<string, MechanismDecorationAnchorOption>;

export const openWindowDecorationAnchorOptions = [
  openWindowParts.leftDoor,
  openWindowParts.rightDoor,
  openWindowParts.inside,
  openWindowParts.noteStrip,
] satisfies MechanismDecorationAnchorOption[];
