import { createNumberFormatter } from "./number-format";

describe("createNumberFormatter()", () => {
  it("en-US: converts between numbers and text", () => {
    const formatter = createNumberFormatter({ locale: "en-US" });

    expect(formatter.format(1234.5)).toBe("1,234.5");
    expect(formatter.parse("1,234.5")).toBe(1234.5);
    expect(formatter.parse("-12")).toBe(-12);
  });

  it.each(["he-IL", "ar-EG", "ar-SA", "fa-IR"])("%s, a right-to-left locale: parses back what it formats, also negative and as currency", (locale) => {
    const decimal = createNumberFormatter({ locale });
    const currency = createNumberFormatter({ locale, mode: "currency", currency: "ILS" });

    for (const value of [12, -5, 1234.5, -1234.5]) {
      expect(decimal.parse(decimal.format(value))).toBe(value);
      expect(currency.parse(currency.format(value))).toBe(value);
    }
  });

  it("he-IL: parses a negative number that still carries its direction mark", () => {
    expect(createNumberFormatter({ locale: "he-IL" }).parse("‎-57")).toBe(-57);
  });

  it("null: formats to an empty string", () => {
    const formatter = createNumberFormatter({ locale: "en-US" });

    expect(formatter.format(null)).toBe("");
  });

  it("text that is no number: parses to null", () => {
    const formatter = createNumberFormatter({ locale: "en-US" });

    expect(formatter.parse("")).toBeNull();
    expect(formatter.parse("abc")).toBeNull();
    expect(formatter.parse("12abc")).toBeNull();
  });

  it("de-DE: converts with its separators", () => {
    const formatter = createNumberFormatter({ locale: "de-DE" });

    expect(formatter.format(1234.5)).toBe("1.234,5");
    expect(formatter.parse("1.234,5")).toBe(1234.5);
    expect(formatter.parse("-0,25")).toBe(-0.25);
  });

  it("currency mode: converts with the currency symbol", () => {
    const currency = createNumberFormatter({ locale: "en-US", mode: "currency", currency: "USD" });

    expect(currency.format(12)).toBe("$12.00");
    expect(currency.parse("$12.00")).toBe(12);
    expect(currency.parse("-$3.50")).toBe(-3.5);
  });

  it("currency name: parses the singular and the plural", () => {
    const named = createNumberFormatter({ locale: "en-US", mode: "currency", currencyDisplay: "name", minFractionDigits: 0, maxFractionDigits: 0 });

    expect(named.format(1)).toBe("1 US dollar");
    expect(named.parse("1 US dollar")).toBe(1);
    expect(named.parse("2 US dollars")).toBe(2);
  });

  it.each([1, 2, 5])("currency name in a language with several plural forms, %s: parses its own text", (value) => {
    const named = createNumberFormatter({
      locale: "ru-RU",
      mode: "currency",
      currency: "RUB",
      currencyDisplay: "name",
      minFractionDigits: 0,
      maxFractionDigits: 0,
    });

    expect(named.parse(named.format(value))).toBe(value);
  });

  it("prefix and suffix: converts with both around the number", () => {
    const decorated = createNumberFormatter({ locale: "en-US", prefix: "~", suffix: " kg", useGrouping: false });

    expect(decorated.format(1500)).toBe("~1500 kg");
    expect(decorated.parse("~1500 kg")).toBe(1500);
  });

  it("fraction digit limits: pads or cuts the digits", () => {
    const formatter = createNumberFormatter({ locale: "en-US", minFractionDigits: 2, maxFractionDigits: 2 });

    expect(formatter.format(3)).toBe("3.00");
    expect(formatter.format(3.14159)).toBe("3.14");
    expect(createNumberFormatter({ locale: "en-US", minFractionDigits: 4 }).format(1)).toBe("1.0000");
  });

  it("rounding mode: rounds in its direction", () => {
    const options = { locale: "en-US", maxFractionDigits: 2 } as const;

    expect(createNumberFormatter({ ...options, roundingMode: "round" }).round(1.005)).toBe(1.01);
    expect(createNumberFormatter({ ...options, roundingMode: "round" }).round(-1.005)).toBe(-1.01);
    expect(createNumberFormatter({ ...options, roundingMode: "floor" }).round(1.019)).toBe(1.01);
    expect(createNumberFormatter({ ...options, roundingMode: "ceil" }).round(1.011)).toBe(1.02);
    expect(createNumberFormatter({ ...options, roundingMode: "trunc" }).round(-1.019)).toBe(-1.01);
    expect(createNumberFormatter({ ...options, roundingMode: "ceil" }).format(1.011)).toBe("1.02");
  });

  it("format false: skips the locale formatting", () => {
    const plain = createNumberFormatter({ locale: "de-DE", format: false, suffix: " kg" });

    expect(plain.format(1234.5)).toBe("1234.5 kg");
    expect(plain.parse("1234.5 kg")).toBe(1234.5);
    expect(plain.parse("-7")).toBe(-7);
    expect(plain.parse("1,5")).toBeNull();
    expect(plain.round(1.23456)).toBe(1.23456);
  });
});
