import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { collectReviewWarnings } from "../src/main/app-tools/review-warnings";
import { MechanismPreview } from "../src/renderer/components/mechanisms/preview/MechanismPreview";
import type { Asset, AssetSlotValue, Field, Page, SlotValue } from "../src/shared/types";

const now = "2026-05-31T00:00:00.000Z";

describe("polaroid mechanism review state", () => {
  it("renders the default camera state before the photo is printed", () => {
    const html = renderToString(
      <MechanismPreview assets={[]} page={createPolaroidPage()} />
    );

    expect(html).toContain('data-polaroid-review="default"');
    expect(html).toContain('data-polaroid-state="camera"');
  });

  it("renders a stable printed back for activated review state", () => {
    const html = renderToString(
      <MechanismPreview
        assets={[]}
        interactionState="activated"
        page={createPolaroidPage()}
      />
    );

    expect(html).toContain('data-polaroid-review="activated"');
    expect(html).toContain('data-polaroid-state="printed-back"');
    expect(html).toContain("愿你每天都开心。");
    expect(html).not.toContain("按下这一秒");
  });

  it("keeps detailed generated panels fully visible in the photo frame", () => {
    const asset = createImageAsset("asset-photo", ["comic-panel"]);
    const html = renderToString(
      <MechanismPreview
        assets={[asset]}
        interactionState="activated"
        page={createPolaroidPage()}
      />
    );

    expect(html).toContain('data-polaroid-layer="photo-frame"');
    expect(html).toContain('data-polaroid-layer="photo-image"');
    expect(html).toContain('data-polaroid-fit="contain"');
  });

  it("allows ordinary balanced photos to keep the polaroid crop", () => {
    const asset = createImageAsset("asset-photo", ["original-photo"], {
      height: 900,
      width: 1200,
    });
    const html = renderToString(
      <MechanismPreview
        assets={[asset]}
        interactionState="activated"
        page={createPolaroidPage()}
      />
    );

    expect(html).toContain('data-polaroid-fit="cover"');
  });

  it("does not warn that activated review is unsupported", () => {
    const warnings = collectReviewWarnings(createPolaroidPage(), {
      interactionState: "activated",
    });

    expect(warnings).not.toContain(
      "review.interactionState.unsupported:polaroid"
    );
    expect(warnings).not.toContain(
      "review.interaction.requiresManualElectronCheck:polaroid"
    );
  });
});

function createPolaroidPage(): Page {
  return {
    id: "page-polaroid",
    order: 0,
    title: field("把开心洗出来"),
    chapter: field("拍立得里的祝福"),
    story: field("用拍立得机关定格一份生日祝福。"),
    mechanism: {
      id: "mechanism-polaroid",
      templateId: "polaroid",
      skin: { id: "default" },
      content: {
        photoAsset: assetSlot("asset-photo"),
        photoCaption: textSlot("咔嚓，小泡泡把可爱存好了。"),
        dateLabel: textSlot("2025.09.21"),
        backNote: textSlot("愿你每天都开心。"),
        shutterHint: textSlot("按下这一秒"),
      },
    },
    createdAt: now,
    updatedAt: now,
  };
}

function assetSlot(assetId: string): AssetSlotValue {
  return {
    asset: {
      ref: {
        assetId,
        source: "project",
      },
    },
    type: "asset",
  };
}

function textSlot(value: string): SlotValue {
  return {
    field: field(value),
    type: "text",
  };
}

function field<T>(value: T): Field<T> {
  return {
    confirmedByUser: true,
    origin: "ai",
    value,
  };
}

function createImageAsset(
  id: string,
  capabilities: NonNullable<Asset["capabilities"]>,
  size?: { height: number; width: number }
): Asset {
  return {
    id,
    capabilities,
    createdAt: now,
    file: {
      mimeType: "image/jpeg",
      path: `${id}.jpg`,
      ...(size ?? {}),
    },
    origin: "ai",
    people: field([]),
    suggestedUses: field(["polaroid"] as Asset["suggestedUses"]["value"]),
    tags: field([]),
    title: field("项目照片"),
    type: "photo",
    updatedAt: now,
  };
}
