export const BUILTIN_MECHANISM_ASSET_IDS = [
  "pocket-paper-page",
  "pocket-front",
  "accordion-paper-page",
  "gift-box-paper-page",
  "gift-pocket",
  "gift-guide-strip",
  "gift-ribbon-bow",
  "fortune-paper-page",
  "fortune-box-back",
  "fortune-box-front",
  "fortune-box-lid",
  "fortune-stick",
  "polaroid-paper-page",
  "open-window-paper-page",
  "open-window-frame",
  "open-window-left-door",
  "open-window-right-door",
  "open-window-note-strip",
  "fireworks-paper-page",
  "fireworks-film-timeline",
  "fireworks-final-seal",
  "fireworks-fuse-strip",
] as const;

export type BuiltinMechanismAssetId =
  (typeof BUILTIN_MECHANISM_ASSET_IDS)[number];

export function isBuiltinMechanismAssetId(
  value: string
): value is BuiltinMechanismAssetId {
  return (BUILTIN_MECHANISM_ASSET_IDS as readonly string[]).includes(value);
}
