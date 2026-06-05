export const BUILTIN_MECHANISM_ASSET_IDS = [
  "pocket-paper-page",
  "pocket-front",
  "accordion-paper-page",
  "polaroid-paper-page",
  "open-window-paper-page",
  "open-window-frame",
  "open-window-left-door",
  "open-window-right-door",
  "open-window-note-strip",
] as const;

export type BuiltinMechanismAssetId =
  (typeof BUILTIN_MECHANISM_ASSET_IDS)[number];

export function isBuiltinMechanismAssetId(
  value: string
): value is BuiltinMechanismAssetId {
  return (BUILTIN_MECHANISM_ASSET_IDS as readonly string[]).includes(value);
}
