import { describe, expect, it } from "vitest";
import {
  chooseStampTemplateId,
  createDefaultStampComposition,
  defaultStampSizeForAsset,
  stableStampJitter,
} from "../src/shared/postage-stamp-composition";
import type { Asset } from "../src/shared/types";

describe("postage stamp composition helpers", () => {
  it("chooses a stamp template from image aspect ratio", () => {
    expect(chooseStampTemplateId(undefined)).toBe("square-commemorative");
    expect(chooseStampTemplateId(1)).toBe("square-commemorative");
    expect(chooseStampTemplateId(4 / 3)).toBe("landscape-classic");
    expect(chooseStampTemplateId(3 / 4)).toBe("portrait-classic");
    expect(chooseStampTemplateId(7 / 3)).toBe("wide-ticket");
    expect(chooseStampTemplateId(0.36)).toBe("narrow-portrait");
  });

  it("returns distinct default sizes and clamps extreme ratios", () => {
    expect(defaultStampSizeForAsset(imageAsset("square", 800, 800))).toEqual({
      height: 168,
      width: 168,
    });
    expect(defaultStampSizeForAsset(imageAsset("landscape", 800, 600))).toEqual({
      height: 153,
      width: 204,
    });
    expect(defaultStampSizeForAsset(imageAsset("portrait", 600, 800))).toEqual({
      height: 184,
      width: 138,
    });
    expect(defaultStampSizeForAsset(imageAsset("wide", 1400, 600))).toEqual({
      height: 103,
      width: 240,
    });
    expect(defaultStampSizeForAsset(imageAsset("narrow", 90, 600))).toEqual({
      height: 198,
      width: 96,
    });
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
