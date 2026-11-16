export type InputNumberMode = "decimal" | "currency";
export type InputNumberCurrencyDisplay = "symbol" | "narrowSymbol" | "code" | "name";
/** How a value with more fraction digits than allowed is rounded: "round" = half away from zero. */
export type InputNumberRoundingMode = "round" | "floor" | "ceil" | "trunc";

export interface NumberFormatterOptions {
  /** BCP 47 locale tag. Defaults to the runtime's default locale. */
  locale?: string;
  mode?: InputNumberMode;
  /** ISO 4217 currency code, used when `mode` is "currency". */
  currency?: string;
  currencyDisplay?: InputNumberCurrencyDisplay;
  useGrouping?: boolean;
  minFractionDigits?: number | null;
  maxFractionDigits?: number | null;
  prefix?: string;
  suffix?: string;
  /** Rounding applied to values with more fraction digits than `maxFractionDigits` (or the locale default). */
  roundingMode?: InputNumberRoundingMode;
  /**
   * `false` switches locale formatting off: the number is shown as plain JavaScript text ("1234.5") and parsed with
   * "." as decimal separator; only `prefix`/`suffix` are applied. `mode`, `locale`, grouping and fraction digits are ignored.
   */
  format?: boolean;
}

/** Locale-aware number formatter/parser built on Intl.NumberFormat (used by cube-input-number). */
export interface NumberFormatter {
  /** Formats a number for display; `null` becomes "". */
  format(value: number | null): string;
  /** Parses user input written in the formatter's locale. Returns `null` when the text holds no valid number. */
  parse(text: string): number | null;
  /** Rounds a value to the formatter's maximum fraction digits with its rounding mode (identity when unformatted). */
  round(value: number): number;
}

const ASCII_DIGITS = "0123456789";
const PLAIN_NUMBER = /^-?\d*\.?\d*$/;
/** One whole number per plural form across the CLDR languages. */
const PLURAL_SAMPLES = [0, 1, 2, 3, 6, 7, 11, 100, 1000000];

function partValue(parts: Intl.NumberFormatPart[], type: Intl.NumberFormatPartTypes, fallback: string): string {
  return parts.find((part) => part.type === type)?.value ?? fallback;
}

function removeAll(text: string, token: string): string {
  return token ? text.split(token).join("") : text;
}

function stripAffixes(text: string, prefix: string, suffix: string): string {
  let result = text;

  if (prefix && result.startsWith(prefix))
    result = result.slice(prefix.length);

  if (suffix && result.endsWith(suffix))
    result = result.slice(0, result.length - suffix.length);

  return result;
}

/**
 * Right-to-left locales wrap signs and currency symbols in invisible direction marks (he-IL writes -5 as U+200E followed by "-5").
 * They carry no value, and with them in place the text a formatter wrote would not parse back.
 */
function stripMarks(text: string): string {
  return text.replace(/[‎‏؜]/g, "");
}

function toNumber(normalized: string): number | null {
  if (!PLAIN_NUMBER.test(normalized) || !/\d/.test(normalized))
    return null;

  const value = Number(normalized);

  return Number.isFinite(value) ? value : null;
}

/** Rounds to `digits` fraction digits; scaling through string exponent notation avoids binary noise (1.005 * 100). */
function roundTo(value: number, digits: number, mode: InputNumberRoundingMode): number {
  if (!Number.isFinite(value))
    return value;

  const factor = 10 ** digits;
  // Values already in exponent notation cannot take a second exponent; plain multiplication is close enough for them.
  const scaled = /e/i.test(String(value)) ? value * factor : Number(`${value}e${digits}`);
  const rounders: Record<InputNumberRoundingMode, (n: number) => number> = {
    round: (n) => Math.sign(n) * Math.round(Math.abs(n)),
    floor: Math.floor,
    ceil: Math.ceil,
    trunc: Math.trunc,
  };

  // `+ 0` turns -0 (e.g. trunc(-0.4)) into 0.
  return rounders[mode](scaled) / factor + 0;
}

export function createNumberFormatter(options: NumberFormatterOptions = {}): NumberFormatter {
  const { mode = "decimal", currency = "USD", currencyDisplay = "symbol", useGrouping = true, prefix = "", suffix = "", roundingMode = "round" } = options;

  if (options.format === false) {
    return {
      format: (value: number | null): string => (value === null || Number.isNaN(value) ? "" : `${prefix}${String(value)}${suffix}`),
      parse: (text: string): number | null => toNumber(stripAffixes(text, prefix, suffix).replace(/\s/g, "")),
      round: (value: number): number => value,
    };
  }

  const base: Intl.NumberFormatOptions = mode === "currency" ? { style: "currency", currency, currencyDisplay } : { style: "decimal" };
  const defaults = new Intl.NumberFormat(options.locale, base).resolvedOptions();
  const minimumFractionDigits = options.minFractionDigits ?? undefined;
  // Intl throws when min > max, so a bare minFractionDigits raises the maximum along with it.
  // resolvedOptions() types maximumFractionDigits as optional; when absent the minimum itself is the only bound we have.
  const maximumFractionDigits =
    options.maxFractionDigits ??
    (minimumFractionDigits === undefined ? undefined : Math.max(minimumFractionDigits, defaults.maximumFractionDigits ?? minimumFractionDigits));
  const intl = new Intl.NumberFormat(options.locale, { ...base, useGrouping, minimumFractionDigits, maximumFractionDigits });
  const fractionDigits = intl.resolvedOptions().maximumFractionDigits ?? maximumFractionDigits ?? 3;
  const parts = intl.formatToParts(-12345.6);
  const decimalSeparator = stripMarks(partValue(parts, "decimal", "."));
  const groupSeparator = stripMarks(partValue(parts, "group", ""));
  const minusSign = stripMarks(partValue(parts, "minusSign", "-"));
  // A written currency name follows the number ("1 US dollar"). Longest first, so that no form leaves the end of a longer one behind.
  const wholeNumbers = new Intl.NumberFormat(options.locale, { ...base, minimumFractionDigits: 0, maximumFractionDigits: 0 });
  const samples = [parts, ...PLURAL_SAMPLES.map((sample) => wholeNumbers.formatToParts(sample))];
  const currencyLabels = Array.from(new Set(samples.map((sample) => stripMarks(partValue(sample, "currency", ""))))).sort((a, b) => b.length - a.length);
  // Some locales use their own digit glyphs (e.g. ar-EG); map them back to ASCII while parsing.
  const localizedDigits = Array.from(new Intl.NumberFormat(options.locale, { useGrouping: false }).format(123456789)).slice(0, 9);
  const digitMap = new Map<string, string>();

  localizedDigits.forEach((glyph, index) => digitMap.set(glyph, ASCII_DIGITS[index + 1]));
  digitMap.set(Array.from(new Intl.NumberFormat(options.locale, { useGrouping: false }).format(0))[0], "0");

  const round = (value: number): number => roundTo(value, fractionDigits, roundingMode);
  // Intl rounds half-to-even-ish ("halfExpand" by default); pre-rounding with the chosen mode keeps display and model consistent.
  const format = (value: number | null): string => (value === null || Number.isNaN(value) ? "" : `${prefix}${intl.format(round(value))}${suffix}`);

  const parse = (text: string): number | null => {
    let normalized = stripMarks(stripAffixes(text, prefix, suffix));

    normalized = currencyLabels.reduce(removeAll, normalized);
    normalized = removeAll(normalized, groupSeparator);
    normalized = normalized.replace(/[\s\u00a0\u202f]/g, "");
    normalized = Array.from(normalized)
      .map((char) => digitMap.get(char) ?? char)
      .join("");

    if (decimalSeparator !== ".")
      normalized = normalized.split(decimalSeparator).join(".");

    normalized = removeAll(normalized, minusSign).length === normalized.length ? normalized : `-${removeAll(normalized, minusSign)}`;
    normalized = normalized.replace(/\u2212/g, "-");

    return toNumber(normalized);
  };

  return { format, parse, round };
}
