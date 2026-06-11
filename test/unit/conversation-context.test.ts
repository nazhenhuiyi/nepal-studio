import { describe, expect, it } from "vitest";
import { normalizeWorkspaceConversationContext } from "@main/conversation/conversation-store";

describe("workspace conversation context", () => {
  it("defaults missing or unknown context tabs to the material intake tab", () => {
    expect(normalizeWorkspaceConversationContext(null)).toEqual({
      tab: "Assets",
      selectionPaths: [],
      chips: [],
    });
    expect(normalizeWorkspaceConversationContext({ tab: "Unknown" }).tab).toBe(
      "Assets"
    );
  });
});
