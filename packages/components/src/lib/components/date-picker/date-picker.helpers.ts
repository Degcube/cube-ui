/**
 * Pure date helpers for the date picker: calendar maths, format/parse and Intl based locale names.
 * Everything works on local time; no time zone conversion happens anywhere.
 */
/**
 * Pure date helpers for the date picker: calendar maths, format/parse and Intl based locale names.
 * Everything works on local time; no time zone conversion happens anywhere.
 */

export type DatePickerSelectionMode = "single" | "multiple" | "range";
export type DatePickerView = "date" | "month" | "year";
export type DatePickerHourFormat = "12" | "24";

/** Range value: `[start, end]`; `end` is null while only the start has been picked. */
export type DatePickerRange = [Date | null, Date | null];
/** Union of every value shape the date picker can hold. */
export type DatePickerValue = Date | Date[] | DatePickerRange | null;

export interface DateLocaleNames {
  /** Full month names, index 0 = January. */
  monthNames: string[];
  monthNamesShort: string[];
  /** Full weekday names, index 0 = Sunday. */
  dayNames: string[];
  dayNamesShort: string[];
  /** Two-character weekday names used as column headers. */
  dayNamesMin: string[];
}

export interface DateConstraints {
  minDate?: Date | null;
  maxDate?: Date | null;
  disabledDates?: Date[] | null;
  /** Disabled weekdays, 0 = Sunday. */
  disabledDays?: number[] | null;
}

export interface TimeParts {
  hours: number;
  minutes: number;
  seconds: number;
}

const localeNamesCache = new Map<string, DateLocaleNames>();

/** Month and weekday names for a BCP 47 locale (browser default when omitted or invalid), resolved through Intl. */
export function getDateLocaleNames(locale?: string | null): DateLocaleNames {
  const key = locale ?? "";
  const cached = localeNamesCache.get(key);

  if (cached)
    return cached;

  const format = (options: Intl.DateTimeFormatOptions, date: Date): string => {
    try {
      return new Intl.DateTimeFormat(locale ?? undefined, { ...options, timeZone: "UTC" }).format(date);
    } catch {
      return new Intl.DateTimeFormat(undefined, { ...options, timeZone: "UTC" }).format(date);
    }
  };
  const months = (month: "long" | "short"): string[] => Array.from({ length: 12 }, (_, m) => format({ month }, new Date(Date.UTC(2024, m, 1))));
  // 2024-01-07 is a Sunday.
  const days = (weekday: "long" | "short"): string[] => Array.from({ length: 7 }, (_, d) => format({ weekday }, new Date(Date.UTC(2024, 0, 7 + d))));

  const dayNamesShort = days("short");
  const names: DateLocaleNames = {
    monthNames: months("long"),
    monthNamesShort: months("short"),
    dayNames: days("long"),
    dayNamesShort,
    dayNamesMin: dayNamesShort.map((name) => name.replace(/\.$/, "").slice(0, 2)),
  };

  localeNamesCache.set(key, names);

  return names;
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function isSameDay(a: Date | null | undefined, b: Date | null | undefined): boolean {
  return !!a && !!b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** Compares two dates by calendar day (time of day ignored): negative, 0 or positive. */
export function compareDays(a: Date, b: Date): number {
  return startOfDay(a).getTime() - startOfDay(b).getTime();
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date);

  result.setDate(result.getDate() + days);

  return result;
}

/** Adds months, clamping the day to the target month (Jan 31 + 1 month = Feb 28/29). */
export function addMonths(date: Date, months: number): Date {
  const total = date.getMonth() + months;
  const year = date.getFullYear() + Math.floor(total / 12);
  const month = ((total % 12) + 12) % 12;
  const day = Math.min(date.getDate(), daysInMonth(year, month));
  const result = new Date(date);

  result.setFullYear(year, month, day);

  return result;
}

export function addYears(date: Date, years: number): Date {
  return addMonths(date, years * 12);
}

export function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

export function withTime(date: Date, time: Partial<TimeParts>): Date {
  const result = new Date(date);

  result.setHours(time.hours ?? result.getHours(), time.minutes ?? result.getMinutes(), time.seconds ?? result.getSeconds(), 0);

  return result;
}

export function getTimeParts(date: Date): TimeParts {
  return { hours: date.getHours(), minutes: date.getMinutes(), seconds: date.getSeconds() };
}

/** True when the calendar day is outside min/max or listed in disabledDates/disabledDays. */
export function isDateDisabled(date: Date, constraints: DateConstraints): boolean {
  const { minDate, maxDate, disabledDates, disabledDays } = constraints;

  if (minDate && compareDays(date, minDate) < 0)
    return true;

  if (maxDate && compareDays(date, maxDate) > 0)
    return true;

  if (disabledDays?.includes(date.getDay()))
    return true;

  return !!disabledDates?.some((disabled) => isSameDay(disabled, date));
}

/** Clamps a date into [minDate, maxDate] by calendar day (keeps the time of day). */
export function clampDate(date: Date, constraints: Pick<DateConstraints, "minDate" | "maxDate">): Date {
  if (constraints.minDate && compareDays(date, constraints.minDate) < 0)
    return withTime(constraints.minDate, getTimeParts(date));

  if (constraints.maxDate && compareDays(date, constraints.maxDate) > 0)
    return withTime(constraints.maxDate, getTimeParts(date));

  return date;
}

/** Six rows of seven days covering the month, starting on `firstDayOfWeek` (0 = Sunday); leading/trailing days belong to the neighbouring months. */
export function getMonthGrid(year: number, month: number, firstDayOfWeek: number): Date[][] {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() - firstDayOfWeek + 7) % 7;
  const start = addDays(first, -offset);

  return Array.from({ length: 6 }, (_, week) => Array.from({ length: 7 }, (__, day) => addDays(start, week * 7 + day)));
}

/** Weekday indexes (0 = Sunday) in display order for a given first day of the week. */
export function getWeekdayOrder(firstDayOfWeek: number): number[] {
  return Array.from({ length: 7 }, (_, i) => (firstDayOfWeek + i) % 7);
}

type FormatToken = { kind: "literal"; text: string } | { kind: "d" | "D" | "m" | "M" | "y"; length: number };

/**
 * Tokenises a format string:
 * `d`/`dd` day, `D`/`DD` short/long weekday, `m`/`mm` month, `M`/`MM` short/long month, `y` two-digit year, `yy` (or `yyyy`) four-digit year,
 * `'...'` literal text (`''` for a quote). Every other character is literal.
 */
function tokenize(format: string): FormatToken[] {
  const tokens: FormatToken[] = [];
  let literal = "";

  const flushLiteral = (): void => {
    if (literal)
      tokens.push({ kind: "literal", text: literal });

    literal = "";
  };

  for (let i = 0; i < format.length; i++) {
    const char = format[i];

    if (char === "'") {
      if (format[i + 1] === "'") {
        literal += "'";
        i++;
        continue;
      }

      const end = format.indexOf("'", i + 1);

      literal += end === -1 ? format.slice(i + 1) : format.slice(i + 1, end);
      i = end === -1 ? format.length : end;
      continue;
    }

    if (char === "d" || char === "D" || char === "m" || char === "M" || char === "y") {
      flushLiteral();
      let length = 1;

      while (format[i + length] === char)
        length++;

      tokens.push({ kind: char, length });
      i += length - 1;
      continue;
    }

    literal += char;
  }

  flushLiteral();

  return tokens;
}

/** Formats a date with the token syntax described in `tokenize`, e.g. "mm/dd/yy" → "03/07/2026". */
export function formatDate(date: Date, format: string, names: DateLocaleNames): string {
  return tokenize(format)
    .map((token) => {
      switch (token.kind) {
        case "literal":
          return token.text;
        case "d":
          return pad(date.getDate(), token.length >= 2 ? 2 : 1);
        case "D":
          return (token.length >= 2 ? names.dayNames : names.dayNamesShort)[date.getDay()];
        case "m":
          return pad(date.getMonth() + 1, token.length >= 2 ? 2 : 1);
        case "M":
          return (token.length >= 2 ? names.monthNames : names.monthNamesShort)[date.getMonth()];
        case "y":
          return token.length >= 2 ? String(date.getFullYear()) : pad(date.getFullYear() % 100, 2);
      }
    })
    .join("");
}

/**
 * Parses text written in the given format (see `formatDate`). Returns null for anything that does not match exactly
 * or is not a real calendar day. Two-digit years resolve to the century that keeps them within 10 years past today
 *. The result has the time set to midnight.
 */
export function parseDate(text: string, format: string, names: DateLocaleNames): Date | null {
  const input = text.trim();
  let pos = 0;
  let day = 1;
  let month = 0;
  let year: number | null = null;

  const readNumber = (maxLength: number): number | null => {
    const match = /^\d+/.exec(input.slice(pos, pos + maxLength));

    if (!match)
      return null;

    pos += match[0].length;

    return Number(match[0]);
  };
  const readName = (candidates: string[]): number | null => {
    const rest = input.slice(pos).toLowerCase();
    const index = candidates
      .map((name, i) => ({ name: name.toLowerCase(), i }))
      .sort((a, b) => b.name.length - a.name.length)
      .find((candidate) => rest.startsWith(candidate.name));

    if (!index)
      return null;

    pos += index.name.length;

    return index.i;
  };

  for (const token of tokenize(format)) {
    switch (token.kind) {
      case "literal": {
        if (input.slice(pos, pos + token.text.length).toLowerCase() !== token.text.toLowerCase())
          return null;

        pos += token.text.length;
        break;
      }
      case "d": {
        const value = readNumber(2);

        if (value === null)
          return null;

        day = value;
        break;
      }
      case "D": {
        // Weekday names are validated but carry no information (the day/month/year decide the date).
        if (readName(token.length >= 2 ? names.dayNames : names.dayNamesShort) === null)
          return null;

        break;
      }
      case "m": {
        const value = readNumber(2);

        if (value === null)
          return null;

        month = value - 1;
        break;
      }
      case "M": {
        const value = readName(token.length >= 2 ? names.monthNames : names.monthNamesShort);

        if (value === null)
          return null;

        month = value;
        break;
      }
      case "y": {
        const value = readNumber(token.length >= 2 ? 4 : 2);

        if (value === null)
          return null;

        year = token.length >= 2 && value > 99 ? value : resolveShortYear(value);
        break;
      }
    }
  }

  if (pos !== input.length || year === null)
    return null;

  if (month < 0 || month > 11 || day < 1 || day > daysInMonth(year, month))
    return null;

  return new Date(year, month, day);
}

/** "HH:mm[:ss]" (24 hour) or "hh:mm[:ss] AM|PM" (12 hour). */
export function formatTime(time: TimeParts, hourFormat: DatePickerHourFormat, showSeconds: boolean): string {
  const hours = hourFormat === "12" ? time.hours % 12 || 12 : time.hours;
  const parts = [pad(hours, 2), pad(time.minutes, 2)];

  if (showSeconds)
    parts.push(pad(time.seconds, 2));

  return parts.join(":") + (hourFormat === "12" ? (time.hours < 12 ? " AM" : " PM") : "");
}

/** Parses the output of `formatTime` (seconds and the AM/PM suffix are optional, case-insensitive). */
export function parseTime(text: string, hourFormat: DatePickerHourFormat): TimeParts | null {
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?(?:\s*([ap])\.?m\.?)?$/i.exec(text.trim());

  if (!match)
    return null;

  const minutes = Number(match[2]);
  const seconds = match[3] === undefined ? 0 : Number(match[3]);
  const meridiem = match[4]?.toLowerCase();
  let hours = Number(match[1]);

  if (hourFormat === "12" || meridiem) {
    if (hours < 1 || hours > 12)
      return null;

    hours = hours % 12;

    if (meridiem === "p")
      hours += 12;
  } else if (hours > 23) {
    return null;
  }

  if (minutes > 59 || seconds > 59)
    return null;

  return { hours, minutes, seconds };
}

export function pad(value: number, length: number): string {
  return String(value).padStart(length, "0");
}

function resolveShortYear(value: number): number {
  const currentYear = new Date().getFullYear();
  const century = Math.floor(currentYear / 100) * 100;

  return value <= (currentYear % 100) + 10 ? century + value : century - 100 + value;
}

/** ISO 8601 week number (weeks start on Monday; week 1 contains the first Thursday of the year). */
export function getWeekNumber(date: Date): number {
  const day = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  // Shift to the Thursday of the same ISO week, then count the weeks since the start of that year.
  const weekday = day.getUTCDay() || 7;

  day.setUTCDate(day.getUTCDate() + 4 - weekday);
  const yearStart = Date.UTC(day.getUTCFullYear(), 0, 1);

  return Math.ceil(((day.getTime() - yearStart) / 86_400_000 + 1) / 7);
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?$/;

/**
 * Local ISO 8601 string without a zone designator: "yyyy-mm-dd", or "yyyy-mm-ddTHH:mm:ss" with `includeTime`.
 * No UTC conversion, so the calendar day never shifts across midnight (unlike `Date.toISOString()`).
 */
export function formatIsoDate(date: Date, includeTime: boolean): string {
  const day = `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1, 2)}-${pad(date.getDate(), 2)}`;

  return includeTime ? `${day}T${pad(date.getHours(), 2)}:${pad(date.getMinutes(), 2)}:${pad(date.getSeconds(), 2)}` : day;
}

/** Parses the strings produced by `formatIsoDate` (and plain ISO date-times) as local time; null when unparsable. */
export function parseIsoDate(text: string): Date | null {
  const match = ISO_DATE.exec(text.trim());

  if (match) {
    const [, year, month, day, hours = "0", minutes = "0", seconds = "0"] = match;
    const date = new Date(Number(year), Number(month) - 1, Number(day), Number(hours), Number(minutes), Number(seconds));

    return date.getMonth() === Number(month) - 1 && date.getDate() === Number(day) ? date : null;
  }

  const fallback = new Date(text);

  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

export function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function chunk<T>(items: T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));
}

/**
 * Splits typed text on the configured separator. The exact separator (e.g. " - ") wins; only when it does not occur is the
 * trimmed form (e.g. "-") tried, so date formats containing the same character ("yy-mm-dd") still parse.
 */
export function splitBySeparator(text: string, separator: string): string[] {
  if (text.includes(separator))
    return text.split(separator);

  const trimmed = separator.trim();

  return trimmed && trimmed !== separator ? text.split(trimmed) : [text];
}
