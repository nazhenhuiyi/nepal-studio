import { describe, expect, it } from "vitest";
import {
  contentGroupIdForDecorationAnchor,
  contentGroupIdForSlot,
  contentGroupsForTemplate,
  preferredContentFieldForTarget,
} from "@/components/workbench/PageContentEditor";
import { getMechanismTemplate } from "@shared/mechanisms/templates";
import {
  pageDecorationAnchor,
  pageDecorationAnchorKey,
} from "@shared/page-decoration-anchor";
import type { PageDecorationAnchor } from "@shared/types";

function isSameAnchor(
  first: PageDecorationAnchor,
  second: PageDecorationAnchor
) {
  return pageDecorationAnchorKey(first) === pageDecorationAnchorKey(second);
}

describe("page content editor groups", () => {
  it("uses a generated default group for templates without explicit content groups", () => {
    const template = getMechanismTemplate("cover");
    const groups = contentGroupsForTemplate(template);

    expect(template?.contentGroups).toBeUndefined();
    expect(groups).toHaveLength(1);
    expect(groups[0]?.id).toBe("content");
    expect(
      groups[0]?.fields.flatMap((field) =>
        field.kind === "slot" ? [field.slotId] : []
      )
    ).toEqual(["coverImage", "bookTitle", "subtitle", "openingHint"]);
    expect(groups[0]?.fields).toContainEqual(
      expect.objectContaining({
        anchors: [pageDecorationAnchor],
        kind: "decorations",
      })
    );
  });

  it("keeps explicit mechanism groups and adds a default page group", () => {
    const template = getMechanismTemplate("pocket");
    const groups = contentGroupsForTemplate(template);
    const pageGroup = groups.find((group) =>
      group.fields.some(
        (field) =>
          field.kind === "decorations" &&
          field.anchors.some((anchor) => isSameAnchor(anchor, pageDecorationAnchor))
      )
    );

    expect(contentGroupIdForSlot(groups, "pocketItems")).toBe("pocketCards");
    expect(contentGroupIdForSlot(groups, "pocketLabel")).toBe("pocketFront");

    if (!pageGroup) {
      throw new Error("Missing default page decoration group.");
    }

    expect(pageGroup.fields).toContainEqual(
      expect.objectContaining({
        anchors: [pageDecorationAnchor],
        kind: "decorations",
      })
    );
    expect(
      contentGroupIdForDecorationAnchor(
        groups,
        isSameAnchor,
        pageDecorationAnchor
      )
    ).toBe(pageGroup.id);
  });

  it("selects the decorations field for a preferred decoration target", () => {
    const template = getMechanismTemplate("pocket");
    const groups = contentGroupsForTemplate(template);
    const cardGroup = groups.find((group) => group.id === "pocketCards");
    const decorationsField = cardGroup?.fields.find(
      (field) => field.kind === "decorations"
    );
    const cardSlotField = cardGroup?.fields.find(
      (field) => field.kind === "slot" && field.slotId === "pocketItems"
    );

    if (!cardGroup || !decorationsField || !cardSlotField) {
      throw new Error("Missing pocket card group fields");
    }

    const [preferredDecorationAnchor] = decorationsField.anchors;

    if (!preferredDecorationAnchor) {
      throw new Error("Missing pocket card decoration anchor");
    }

    expect(
      preferredContentFieldForTarget({
        fields: cardGroup.fields,
        preferredDecorationAnchor,
        preferredDecorationId: "decoration-card",
      })
    ).toBe(decorationsField);
    expect(
      preferredContentFieldForTarget({
        fields: cardGroup.fields,
        preferredDecorationAnchor,
        preferredDecorationId: "decoration-card",
        preferredSlotId: "pocketItems",
      })
    ).toBe(cardSlotField);
  });

  it("falls back to the flexible decorations field for ungrouped decoration anchors", () => {
    const template = getMechanismTemplate("pull-tab");
    const groups = contentGroupsForTemplate(template);
    const contentGroup = groups.find((group) => group.id === "content");
    const flexibleField = contentGroup?.fields.find(
      (field) => field.kind === "decorations"
    );
    const anchor = template?.decorationAnchors?.[0]?.anchor;

    if (!contentGroup || !flexibleField || !anchor) {
      throw new Error("Missing pull-tab flexible decoration test setup");
    }

    expect(
      contentGroupIdForDecorationAnchor(groups, isSameAnchor, anchor)
    ).toBe("content");
    expect(
      preferredContentFieldForTarget({
        fields: contentGroup.fields,
        preferredDecorationAnchor: anchor,
        preferredDecorationId: "decoration-slot",
      })
    ).toBe(flexibleField);
  });
});
