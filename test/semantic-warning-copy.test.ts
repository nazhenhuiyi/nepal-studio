import { describe, expect, it } from "vitest";
import { countSemanticQualityWarnings } from "../src/renderer/components/workbench/semantic-warning-copy";
import type { ProjectValidation } from "../src/shared/types";

describe("semantic warning copy", () => {
  it("counts page and global semantic quality warnings", () => {
    const validation: ProjectValidation = {
      canPreview: true,
      globalWarnings: ["asset.asset-generic.title.generic"],
      pageResults: [
        pageValidation(["slot.accordionItems.emptyFolds"]),
        pageValidation([
          "slot.cardNote.repeatedAcrossPocketItems",
          "text.duplicate:page.title,slot.cardNote",
        ]),
      ],
      projectId: "project-1",
    };

    expect(countSemanticQualityWarnings(validation)).toBe(4);
    expect(countSemanticQualityWarnings(null)).toBe(0);
  });
});

function pageValidation(semanticWarnings: string[]) {
  return {
    canPreview: true,
    computedStatus: "preview-ready" as const,
    missingAssets: [],
    missingSlots: [],
    pageId: `page-${semanticWarnings.length}`,
    semanticWarnings,
    truthWarnings: [],
    unconfirmedFields: [],
  };
}
