import { describe, expect, it } from "vitest";
import { parsePublishedBookPayload } from "../src/renderer/app/published-book-payload";
import type { PublishedBookPayload } from "../src/shared/types";

describe("published book payload", () => {
  it("parses the standalone reader payload without requiring desktop APIs", () => {
    const payload: PublishedBookPayload = {
      schemaVersion: 1,
      document: {
        schemaVersion: 2,
        assets: [],
        createdAt: "2026-05-28T00:00:00.000Z",
        pages: [],
        theme: { paperPresetId: "warm" },
        updatedAt: "2026-05-28T00:00:00.000Z",
      },
      exportedAt: "2026-05-28T00:00:00.000Z",
      projectTitle: "静态包",
    };

    expect(parsePublishedBookPayload(JSON.stringify(payload))).toEqual(payload);
    expect(parsePublishedBookPayload("{}")).toBeNull();
  });
});
