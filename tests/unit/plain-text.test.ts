import { describe, expect, it } from "vitest";
import { plainText } from "@/lib/utils";

describe("plainText", () => {
  it("drops emoji and pictographs pasted into content, keeping the words", () => {
    expect(plainText("Including lunch ✅ trip 🌳 Timing of the trip every day 👇")).toBe("Including lunch trip Timing of the trip every day");
  });
  it("handles flags, skin tones and joined emoji", () => {
    expect(plainText("Guides 🇹🇷 for families 👨‍👩‍👧 and all 👍🏽")).toBe("Guides for families and all");
  });
  it("leaves real punctuation, accents and Arabic alone", () => {
    expect(plainText("Café, Bosphore : 3 h — جولة خاصة!")).toBe("Café, Bosphore: 3 h — جولة خاصة!");
  });
  it("keeps paragraph breaks", () => {
    expect(plainText("First line ✨\nSecond line")).toBe("First line\nSecond line");
  });
});
