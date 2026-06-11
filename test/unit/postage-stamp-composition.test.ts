import { describe, expect, it } from "vitest";
import {
  chooseStampTemplateId,
  createDefaultStampComposition,
  defaultStampSizeForAsset,
  stableStampJitter,
} from "@shared/postage-stamp-composition";
import type { Asset } from "@shared/types";

describe("postage stamp composition helpers", () => {
  it("chooses a stamp template from image aspect ratio", () => {
    expect(chooseStampTemplateId(undefined)).toBe("square-commemorative");
    expect(chooseStampTemplateId(1)).toBe("square-commemorative");
    expect(chooseStampTemplateId(4 / 3)).toBe("landscape-classic");
    expect(chooseStampTemplateId(3 / 4)).toBe("portrait-classic");
    expect(chooseStampTemplateId(7 / 3)).toBe("wide-ticket");
    expect(chooseStampTemplateId(0.36)).toBe("narrow-portrait");
  });

  it("preserves orientation and clamps extreme default sizes", () => {
    const square = defaultStampSizeForAsset(imageAsset("square", 800, 800));
    const landscape = defaultStampSizeForAsset(imageAsset("landscape", 800, 600));
    const portrait = defaultStampSizeForAsset(imageAsset("portrait", 600, 800));
    const wide = defaultStampSizeForAsset(imageAsset("wide", 1400, 600));
    const narrow = defaultStampSizeForAsset(imageAsset("narrow", 90, 600));

    expect(square.width).toBe(square.height);
    expect(landscape.width).toBeGreaterThan(landscape.height);
    expect(portrait.height).toBeGreaterThan(portrait.width);
    expect(wide.width).toBeGreaterThan(wide.height);
    expect(narrow.height).toBeGreaterThan(narrow.width);
    expect(wide.width).toBeLessThanOrEqual(260);
    expect(narrow.width).toBeGreaterThanOrEqual(96);
  });

  it("keeps seed-derived jitter stable", () => {
    const composition = createDefaultStampComposition(imageAsset("seeded", 800, 600));

    expect(createDefaultStampComposition(imageAsset("seeded", 800, 600))).toEqual(
      composition
    );
    expect(stableStampJitter(composition.seed, 4, 2)).toBe(
      stableStampJitter(composition.seed, 4, 2)
    );
  });
});

function imageAsset(id: string, width: number, height: number): Pick<Asset, "file" | "id"> {
  return {
    id,
    file: {
      height,
      mimeType: "image/png",
      path: `assets/generated/${id}.png`,
      width,
    },
  };
}
