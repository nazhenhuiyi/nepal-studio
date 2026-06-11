import { describe, expect, it } from "vitest";
import { collectReviewWarnings } from "@main/app-tools/review-warnings";
import type { Page } from "@shared/types";
import { field, projectAssetSlot, textSlot } from "../helpers/project-data";

const now = "2026-05-24T00:00:00.000Z";

describe("review warnings", () => {
  it("flags polaroid review paths that still require manual Electron checking", () => {
    expect(collectReviewWarnings(page())).toEqual(
      expect.arrayContaining([
        "review.interaction.requiresManualElectronCheck:polaroid",
        "review.defaultState.primaryAssetMayBeHidden:polaroid",
      ])
    );
    expect(
      collectReviewWarnings(page(), { interactionState: "activated" })
    ).not.toContain("review.interactionState.unsupported:polaroid");
    expect(
      collectReviewWarnings(page(), { interactionState: "activated" })
    ).not.toContain("review.interaction.requiresManualElectronCheck:polaroid");
  });

  it("warns when a polaroid shutter hint falls below the first-screen safe area", () => {
    expect(
      collectReviewWarnings({
        ...page(),
        layout: {
          textNodes: [
            {
              id: "text-mechanismSlot-shutterHint",
              binding: { type: "mechanismSlot", slotId: "shutterHint" },
              placement: {
                height: 38,
                rotation: 0,
                width: 270,
                x: 225,
                y: 900,
                zIndex: 54,
              },
            },
          ],
        },
      })
    ).toContain("review.polaroid.shutterHint.belowFirstScreen");
  });

  it("treats activated accordion review as supported", () => {
    const warnings = collectReviewWarnings(page({ templateId: "accordion" }), {
      interactionState: "activated",
    });

    expect(warnings).not.toContain("review.interactionState.unsupported:accordion");
    expect(warnings).not.toContain(
      "review.interaction.requiresManualElectronCheck:accordion"
    );
    expect(warnings).not.toContain(
      "review.defaultState.primaryAssetMayBeHidden:accordion"
    );
  });
});

function page({
  assetId = "asset-photo",
  id = "page-1",
  templateId = "polaroid",
  title = "京都桥上的合影",
}: {
  assetId?: string;
  id?: string;
  templateId?: Page["mechanism"]["templateId"];
  title?: string;
} = {}): Page {
  return {
    id,
    order: 0,
    title: field(title),
    chapter: field("章节"),
    story: field("故事"),
    mechanism: {
      content: {
        photoAsset: projectAssetSlot(assetId),
        photoCaption: textSlot("这一刻先别褪色"),
      },
      id: `${id}-mechanism`,
      templateId,
      variantId: "default",
    },
    createdAt: now,
    updatedAt: now,
  };
}
