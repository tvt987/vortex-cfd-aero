import { describe, expect, it } from "vitest";
import { TRANSLATIONS } from "./translations";

// Regex matching common emoji Unicode ranges to enforce zero-emoji discipline
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;

describe("Bilingual EN / VI Translation Parity & Hygiene", () => {
  const enKeys = Object.keys(TRANSLATIONS.en).sort();
  const viKeys = Object.keys(TRANSLATIONS.vi).sort();

  it("contains identical translation key sets across EN and VI", () => {
    expect(viKeys).toEqual(enKeys);
    expect(enKeys.length).toBeGreaterThan(80);
  });

  it("contains zero empty strings in EN translations", () => {
    for (const key of enKeys) {
      expect(TRANSLATIONS.en[key as keyof typeof TRANSLATIONS.en].trim().length).toBeGreaterThan(0);
    }
  });

  it("contains zero empty strings in VI translations", () => {
    for (const key of viKeys) {
      expect(TRANSLATIONS.vi[key as keyof typeof TRANSLATIONS.vi].trim().length).toBeGreaterThan(0);
    }
  });

  it("enforces zero emojis across both EN and VI dictionaries", () => {
    for (const key of enKeys) {
      expect(EMOJI_RE.test(TRANSLATIONS.en[key as keyof typeof TRANSLATIONS.en])).toBe(false);
      expect(EMOJI_RE.test(TRANSLATIONS.vi[key as keyof typeof TRANSLATIONS.vi])).toBe(false);
    }
  });

  it("translates core workbench tabs distinctly between EN and VI", () => {
    expect(TRANSLATIONS.en.tab01).not.toBe(TRANSLATIONS.vi.tab01);
    expect(TRANSLATIONS.en.tab02).not.toBe(TRANSLATIONS.vi.tab02);
    expect(TRANSLATIONS.en.tab03).not.toBe(TRANSLATIONS.vi.tab03);
    expect(TRANSLATIONS.en.tab04).not.toBe(TRANSLATIONS.vi.tab04);
  });
});
