import { describe, expect, it } from "vitest";
import {
  defaultPostmarkDateText,
  limitPostmarkText,
} from "../src/renderer/components/decorations/postmark-text";

describe("postmark text helpers", () => {
  it("formats the default postmark date as local YYYY.MM.DD", () => {
    expect(defaultPostmarkDateText(new Date(2026, 5, 7))).toBe("2026.06.07");
  });

  it("limits editable postmark text to 16 characters", () => {
    expect(limitPostmarkText(" 2026.06.07 EXTRA! ")).toBe("2026.06.07 EXTRA");
  });
});
