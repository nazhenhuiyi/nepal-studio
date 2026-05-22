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
  "retro-gachapon-paper-page",
  "retro-gachapon-machine-body",
  "retro-gachapon-glass-dome",
  "retro-gachapon-lever",
  "retro-gachapon-capsule",
  "retro-gachapon-tray",
  "scratch-card-paper-page",
  "scratch-card-coating-texture",
  "lucky-wheel-paper-page",
  "lucky-wheel-wheel-texture",
  "calendar-tear-paper-page",
  "calendar-tear-calendar-paper",
  "calendar-tear-binding-strip",
  "love-letter-mailbox-paper-page",
  "love-letter-mailbox-body",
  "love-letter-mailbox-door",
  "love-letter-mailbox-flag",
  "love-letter-mailbox-envelope-back",
  "love-letter-mailbox-envelope-front",
  "love-letter-mailbox-envelope-flap",
  "love-letter-mailbox-letter-paper",
  "wish-bottle-paper-page",
  "wish-bottle-back",
  "wish-bottle-front",
  "wish-bottle-cork",
  "wish-bottle-scroll-paper",
] as const;

export type BuiltinMechanismAssetId =
  (typeof BUILTIN_MECHANISM_ASSET_IDS)[number];

export function isBuiltinMechanismAssetId(
  value: string
): value is BuiltinMechanismAssetId {
  return (BUILTIN_MECHANISM_ASSET_IDS as readonly string[]).includes(value);
}
