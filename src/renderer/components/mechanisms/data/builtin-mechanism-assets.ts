import accordionPaperPageImage from "@/assets/mechanisms/accordion/paper-page.png";
import noteStripImage from "@/assets/mechanisms/open-window/note-strip.png";
import windowFrameImage from "@/assets/mechanisms/open-window/window-frame.png";
import windowLeftDoorImage from "@/assets/mechanisms/open-window/window-left-door.png";
import windowRightDoorImage from "@/assets/mechanisms/open-window/window-right-door.png";
import openWindowPaperPageImage from "@/assets/mechanisms/polaroid/paper-page.jpg";
import polaroidPaperPageImage from "@/assets/mechanisms/polaroid/paper-page.jpg";
import pocketPaperPageImage from "@/assets/mechanisms/pocket/paper-page.png";
import pocketFrontImage from "@/assets/mechanisms/pocket/pocket-front.png";
import type { BuiltinMechanismAssetId } from "@shared/mechanisms/builtin-assets";

export const builtinMechanismAssetSources: Record<
  BuiltinMechanismAssetId,
  string
> = {
  "accordion-paper-page": accordionPaperPageImage,
  "open-window-frame": windowFrameImage,
  "open-window-left-door": windowLeftDoorImage,
  "open-window-note-strip": noteStripImage,
  "open-window-paper-page": openWindowPaperPageImage,
  "open-window-right-door": windowRightDoorImage,
  "pocket-front": pocketFrontImage,
  "pocket-paper-page": pocketPaperPageImage,
  "polaroid-paper-page": polaroidPaperPageImage,
};

export function builtinMechanismAssetSource(id: BuiltinMechanismAssetId) {
  return builtinMechanismAssetSources[id];
}
