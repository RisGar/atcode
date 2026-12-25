import { describe, expect, it } from "vite-plus/test";
import { LANGUAGE_COLOUR_FALLBACK } from "$lib/language-colors";
import { languageColour } from "./language";

describe("languageColour", () => {
  it("returns the colour for a known language", () => {
    expect(languageColour("typescript")).toBe("#3178c6");
  });

  it("falls back to a case-insensitive lookup", () => {
    expect(languageColour("TypeScript")).toBe("#3178c6");
  });

  it("returns the fallback colour for unknown languages", () => {
    expect(languageColour("not-a-language")).toBe(LANGUAGE_COLOUR_FALLBACK);
  });
});
