import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { CubeTexts } from "../interfaces/texts";
import { CUBE_TEXTS_DE, CUBE_TEXTS_EN, formatText, languageChain, mergeTexts } from "./texts";

const tokensOf = (text: string): string[] => (text.match(/\{\w+\}/g) ?? []).sort();
const entriesOf = (texts: CubeTexts): [string, string][] =>
  Object.entries(texts).flatMap(([group, entries]) =>
    Object.entries(entries as Record<string, string>).map(([key, text]): [string, string] => [`${group}.${key}`, text]),
  );

describe("built-in texts", () => {
  describe("CUBE_TEXTS_DE", () => {
    it("by default: has every text of the English set, with the same tokens", () => {
      const english = entriesOf(CUBE_TEXTS_EN);
      const german = new Map(entriesOf(CUBE_TEXTS_DE));

      expect([...german.keys()]).toEqual(english.map(([key]) => key));

      for (const [key, text] of english)
        expect([key, tokensOf(german.get(key) ?? "")]).toEqual([key, tokensOf(text)]);
    });

    it("by default: has no empty text", () => {
      expect(entriesOf(CUBE_TEXTS_DE).filter(([, text]) => text.trim() === "")).toEqual([]);
    });
  });
});

describe("formatText()", () => {
  it("tokens with a value: replaces each of them, also several times", () => {
    expect(formatText("{first} - {last} of {total}, {first}", { first: 1, last: 10, total: "1,000" })).toBe("1 - 10 of 1,000, 1");
  });

  it("token without a value: keeps it, so the gap shows", () => {
    expect(formatText("Page {page} of {pages}", { page: 2 })).toBe("Page 2 of {pages}");
  });

  it("value named like a property every object has: is no value", () => {
    expect(formatText("{toString}", {})).toBe("{toString}");
  });
});

describe("mergeTexts()", () => {
  it("patch of one text: replaces it and keeps the rest of its group and the other groups", () => {
    const merged = mergeTexts(CUBE_TEXTS_EN, { common: { clear: "Reset" } });

    expect(merged.common).toEqual({ ...CUBE_TEXTS_EN.common, clear: "Reset" });
    expect(merged.editor).toBe(CUBE_TEXTS_EN.editor);
  });

  it("several patches: lets the later one win", () => {
    expect(mergeTexts(CUBE_TEXTS_EN, { common: { clear: "A", close: "B" } }, { common: { clear: "C" } }).common).toMatchObject({ clear: "C", close: "B" });
  });

  it("by default: leaves the base untouched", () => {
    mergeTexts(CUBE_TEXTS_EN, { common: { clear: "Reset" } });

    expect(CUBE_TEXTS_EN.common.clear).toBe("Clear");
  });

  it("undefined text or unknown group, as loaded JSON may hold: ignores it", () => {
    const patch = JSON.parse('{ "common": { "close": "Fermer" }, "unknown": { "x": "y" } }') as Record<string, Record<string, string>>;
    const merged = mergeTexts(CUBE_TEXTS_EN, { common: { clear: undefined } }, patch);

    expect(merged.common.clear).toBe("Clear");
    expect(merged.common.close).toBe("Fermer");
    expect(Object.keys(merged)).toEqual(Object.keys(CUBE_TEXTS_EN));
  });
});

describe("languageChain()", () => {
  const known = ["en", "de", "de-CH", "pt-BR"];

  it("known language: is the chain", () => {
    expect(languageChain("de", known)).toEqual(["de"]);
  });

  it("known region of a known language: follows the language", () => {
    expect(languageChain("de-CH", known)).toEqual(["de", "de-CH"]);
  });

  it("unknown region of a known language: leaves the language", () => {
    expect(languageChain("de-AT", known)).toEqual(["de"]);
  });

  it("known region of an unknown language: stands alone", () => {
    expect(languageChain("pt-BR", known)).toEqual(["pt-BR"]);
  });

  it("tag in another case: matches", () => {
    expect(languageChain("DE-ch", known)).toEqual(["de", "de-CH"]);
  });

  it("unknown language: is empty", () => {
    expect(languageChain("fr", known)).toEqual([]);
  });
});

describe("library", () => {
  describe("component inputs", () => {
    const LIB = join(__dirname, "..");
    // A default with letters and a blank or a {token} is a sentence, and a sentence in the code cannot be translated.
    const TEXT_DEFAULT = /\b\w+ = input<string[^>]*>\("(?=[^"]*\p{L})[^"]*[\s{][^"]*"/gu;

    const sources = (directory: string): string[] =>
      readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
        const path = join(directory, entry.name);

        if (entry.isDirectory())
          return sources(path);

        return entry.name.endsWith(".ts") && !entry.name.endsWith(".spec.ts") ? [path] : [];
      });

    it("input with a sentence as default: is found by the pattern", () => {
      expect('public readonly selectedItemsLabel = input<string>("{0} items selected");'.match(TEXT_DEFAULT)).toHaveLength(1);
      expect('public readonly scrollHeight = input<string>("200px");'.match(TEXT_DEFAULT)).toBeNull();
      expect('public readonly rangeSeparator = input<string>(" - ");'.match(TEXT_DEFAULT)).toBeNull();
    });

    it("string inputs: default to no sentence", () => {
      const found = sources(LIB).flatMap((path) =>
        [...readFileSync(path, "utf8").matchAll(TEXT_DEFAULT)].map((match) => `${path.slice(LIB.length + 1).replaceAll("\\", "/")}: ${match[0]}`),
      );

      expect(found).toEqual([]);
    });
  });

  describe("component templates", () => {
    const LIB = join(__dirname, "..");
    // Attributes a user reads or hears. A literal there cannot be translated, so it has to come from `TextsService`.
    const TEXT_ATTRIBUTES = "aria-label|ariaLabel|aria-roledescription|aria-valuetext|aria-placeholder|title|placeholder|alt|abbr";
    const STATIC_TEXT = new RegExp(`\\s(?:${TEXT_ATTRIBUTES})="[^"]*\\p{L}[^"]*"`, "gu");
    const BOUND_LITERAL = new RegExp(`\\[(?:attr\\.)?(?:${TEXT_ATTRIBUTES})\\]="[^"]*'[^'"]*\\p{L}{2,}[^'"]*'[^"]*"`, "gu");
    const LANGUAGE_NEUTRAL: readonly string[] = ['placeholder="https://example.com"'];
    const TEXT_NODE = />\s*([^<>{}@]*\p{L}{2,}[^<>{}@]*)\s*</gu;
    const INTERPOLATED_LITERAL = /\{\{[^}]*["'][^"'}]*\p{L}{2,} [^"'}]*["'][^}]*\}\}/gu;

    const templates = (directory: string): string[] =>
      readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
        const path = join(directory, entry.name);

        if (entry.isDirectory())
          return templates(path);

        return entry.name.endsWith(".html") ? [path] : [];
      });

    const findings = (pattern: RegExp): string[] =>
      templates(LIB).flatMap((path) => {
        const html = readFileSync(path, "utf8").replace(/<!--[\s\S]*?-->/g, "");

        return [...html.matchAll(pattern)]
          .map((match) => match[0].trim())
          .filter((found) => !LANGUAGE_NEUTRAL.includes(found))
          .map((found) => `${path.slice(LIB.length + 1).replaceAll("\\", "/")}: ${found}`);
      });

    it("markup with fixed texts: is found by each pattern", () => {
      expect('<button aria-label="Clear"></button>'.match(STATIC_TEXT)).toHaveLength(1);
      expect(`<button [attr.aria-label]="'Remove ' + label"></button>`.match(BOUND_LITERAL)).toHaveLength(1);
      expect("<div>No actions</div>".match(TEXT_NODE)).toHaveLength(1);
      expect('<option>{{ plain ? "Paragraph" : "Heading " + level }}</option>'.match(INTERPOLATED_LITERAL)).toHaveLength(1);
    });

    it("markup that takes its texts from the service: is found by no pattern", () => {
      const markup = `<button [attr.aria-label]="texts().common.remove | cubeText: { label: chip.label }" [placeholder]="multiple() ? '' : placeholder()">
        {{ emptyMessage() ?? texts().common.emptyMessage }}
      </button>`;

      expect([STATIC_TEXT, BOUND_LITERAL, TEXT_NODE, INTERPOLATED_LITERAL].flatMap((pattern) => markup.match(pattern) ?? [])).toEqual([]);
    });

    it("attributes that are read out or shown: hold no fixed text", () => {
      expect(findings(STATIC_TEXT)).toEqual([]);
      expect(findings(BOUND_LITERAL)).toEqual([]);
    });

    it("element content: holds no fixed text", () => {
      expect(findings(TEXT_NODE)).toEqual([]);
      expect(findings(INTERPOLATED_LITERAL)).toEqual([]);
    });
  });
});
