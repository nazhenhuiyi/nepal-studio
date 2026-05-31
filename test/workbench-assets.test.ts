import { describe, expect, it } from "vitest";
import { getGeneratedVisualAssets } from "../src/renderer/components/workbench/workbench-metrics";
import type { Asset, Field } from "../src/shared/types";

describe("workbench asset helpers", () => {
  it("separates previewable AI generated assets from real memory assets", () => {
    const assets: Asset[] = [
      assetFixture({
        id: "real-photo",
        origin: "user",
        type: "photo",
        file: {
          path: "assets/original/photo.jpg",
          mimeType: "image/jpeg",
        },
      }),
      assetFixture({
        id: "generated-sticker",
        origin: "ai",
        type: "decoration",
        file: {
          path: "assets/generated/project/sticker.png",
          mimeType: "image/png",
        },
      }),
      assetFixture({
        id: "generated-note",
        origin: "ai",
        type: "text",
      }),
      assetFixture({
        id: "generated-pdf",
        origin: "ai",
        type: "decoration",
        file: {
          path: "assets/generated/project/card.pdf",
          mimeType: "application/pdf",
        },
      }),
    ];

    expect(getGeneratedVisualAssets(assets).map((asset) => asset.id)).toEqual([
      "generated-sticker",
    ]);
  });

});

function assetFixture(overrides: Partial<Asset> & Pick<Asset, "id">): Asset {
  const now = "2026-05-30T00:00:00.000Z";

  return {
    type: overrides.type ?? "photo",
    origin: overrides.origin ?? "user",
    title: field(overrides.id, overrides.origin ?? "user"),
    people: field([], overrides.origin ?? "user"),
    tags: field([], overrides.origin ?? "user"),
    suggestedUses: field([], overrides.origin ?? "user"),
    createdAt: now,
    updatedAt: now,
    ...overrides,
    id: overrides.id,
  };
}

function field<T>(value: T, origin: Asset["origin"]): Field<T> {
  return {
    value,
    origin,
    confirmedByUser: origin !== "ai",
  };
}
