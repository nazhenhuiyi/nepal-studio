import { describe, expect, it } from "vitest";
import { validateProjectDocument } from "../src/shared/validation/project-document";
import type { Asset, Field, NepalProjectDocument, Page } from "../src/shared/types";

const now = "2026-05-17T00:00:00.000Z";

describe("project document validation", () => {
  it("marks a complete page as preview-ready", () => {
    const result = validateProjectDocument("project-1", {
      ...baseDocument(),
      assets: [asset("asset-photo")],
      pages: [
        page({
          assetIds: ["asset-photo"],
          slots: {
            photoAsset: { type: "asset", assetId: "asset-photo" },
            photoCaption: { type: "text", field: field("这一刻先别褪色") },
          },
          templateId: "polaroid",
        }),
      ],
    });

    expect(result.pageResults[0]).toMatchObject({
      canPreview: true,
      computedStatus: "preview-ready",
      missingAssets: [],
      missingSlots: [],
      truthWarnings: [],
      unconfirmedFields: [],
    });
    expect(result.canPreview).toBe(true);
  });

  it("reports missing required slots and missing asset references", () => {
    const result = validateProjectDocument("project-1", {
      ...baseDocument(),
      pages: [
        page({
          assetIds: ["asset-missing"],
          slots: {
            photoAsset: { type: "asset", assetId: "asset-missing" },
          },
          templateId: "polaroid",
        }),
      ],
    });

    expect(result.pageResults[0]).toMatchObject({
      canPreview: false,
      computedStatus: "missing-assets",
      missingAssets: ["asset-missing"],
      missingSlots: ["slot.photoCaption"],
    });
  });

  it("reports unconfirmed AI fields", () => {
    const result = validateProjectDocument("project-1", {
      ...baseDocument(),
      pages: [
        page({
          slots: {
            frontContent: { type: "text", field: field("表面", "user", true) },
            backContent: { type: "text", field: field("背面", "ai", false) },
          },
          templateId: "flip",
        }),
      ],
    });

    expect(result.pageResults[0]).toMatchObject({
      computedStatus: "needs-confirmation",
      unconfirmedFields: ["slot.backContent"],
    });
  });

  it("warns when a user-origin slot is filled by unconfirmed AI text", () => {
    const result = validateProjectDocument("project-1", {
      ...baseDocument(),
      pages: [
        page({
          slots: {
            envelopeLabel: { type: "text", field: field("给你") },
            letterTitle: { type: "text", field: field("一封信") },
            letterBody: { type: "text", field: field("AI 代写的信", "ai", false) },
          },
          templateId: "envelope",
        }),
      ],
    });

    expect(result.pageResults[0]).toMatchObject({
      computedStatus: "needs-confirmation",
      truthWarnings: ["slot.letterBody"],
      unconfirmedFields: ["slot.letterBody"],
    });
  });

  it("requires required text slots instead of falling back to page fields", () => {
    const result = validateProjectDocument("project-1", {
      ...baseDocument(),
      pages: [
        page({
          slots: {},
          templateId: "flip",
        }),
      ],
    });

    expect(result.pageResults[0]).toMatchObject({
      canPreview: false,
      computedStatus: "missing-assets",
      missingSlots: ["slot.frontContent", "slot.backContent"],
    });
  });
});

function baseDocument(): NepalProjectDocument {
  return {
    schemaVersion: 1,
    assets: [],
    pages: [],
    createdAt: now,
    updatedAt: now,
  };
}

function page({
  assetIds = [],
  slots,
  templateId,
}: {
  assetIds?: string[];
  slots: Page["mechanism"]["slots"];
  templateId: Page["mechanism"]["templateId"];
}): Page {
  return {
    id: "page-1",
    order: 0,
    title: field("标题"),
    chapter: field("章节"),
    story: field("故事"),
    assetIds,
    mechanism: {
      id: "mechanism-1",
      templateId,
      slots,
    },
    createdAt: now,
    updatedAt: now,
  };
}

function asset(id: string, origin: Asset["origin"] = "user"): Asset {
  return {
    id,
    type: "photo",
    origin,
    title: field("照片"),
    people: field([]),
    tags: field([]),
    suggestedUses: field(["decoration"]),
    createdAt: now,
    updatedAt: now,
  };
}

function field<T>(
  value: T,
  origin: Field<T>["origin"] = "user",
  confirmedByUser = true
): Field<T> {
  return {
    value,
    origin,
    confirmedByUser,
  };
}
