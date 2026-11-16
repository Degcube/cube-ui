import {
  DateLocaleNames,
  addDays,
  addMonths,
  addYears,
  chunk,
  clampDate,
  compareDays,
  daysInMonth,
  formatDate,
  formatTime,
  getDateLocaleNames,
  getMonthGrid,
  getTimeParts,
  getWeekdayOrder,
  isDateDisabled,
  isSameDay,
  pad,
  parseDate,
  parseTime,
  splitBySeparator,
  startOfDay,
  startOfMonth,
  withTime,
} from "./date-picker.helpers";

const names: DateLocaleNames = getDateLocaleNames("en-US");
// Saturday, 7 March 2026, 14:05:09
const date = new Date(2026, 2, 7, 14, 5, 9);
const constraints = {
  minDate: new Date(2026, 2, 5, 12),
  maxDate: new Date(2026, 2, 20, 12),
  disabledDates: [new Date(2026, 2, 10)],
  disabledDays: [0, 6],
};

describe("getDateLocaleNames()", () => {
  it("locale whose own calendar is not Gregorian: still names the Gregorian months", () => {
    const persian = new Intl.DateTimeFormat("fa-IR", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1)));
    const gregorian = new Intl.DateTimeFormat("fa-IR", { month: "long", calendar: "gregory", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1)));

    expect(persian).not.toBe(gregorian);
    expect(getDateLocaleNames("fa-IR").monthNames[0]).toBe(gregorian);
  });

  it("en-US: resolves month and weekday names through Intl", () => {
    expect(names.monthNames[0]).toBe("January");
    expect(names.monthNamesShort[11]).toBe("Dec");
    expect(names.dayNames[0]).toBe("Sunday");
    expect(names.dayNamesShort[6]).toBe("Sat");
    expect(names.dayNamesMin).toEqual(["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"]);
  });

  it("other locale: resolves its names", () => {
    const de = getDateLocaleNames("de-DE");

    expect(de.monthNames[2]).toBe("März");
    expect(de.dayNames[1]).toBe("Montag");
    expect(de.dayNamesMin[1]).toBe("Mo");
  });

  it("repeated locale: returns the cached result", () => {
    const de = getDateLocaleNames("de-DE");

    expect(getDateLocaleNames("de-DE")).toBe(de);
  });

  it("invalid tag: falls back to the default locale", () => {
    expect(getDateLocaleNames("not a locale").monthNames).toEqual(getDateLocaleNames().monthNames);
  });
});

describe("formatDate()", () => {
  it.each([
    ["d", "7"],
    ["dd", "07"],
    ["D", "Sat"],
    ["DD", "Saturday"],
    ["m", "3"],
    ["mm", "03"],
    ["M", "Mar"],
    ["MM", "March"],
    ["y", "26"],
    ["yy", "2026"],
    ["yyyy", "2026"],
  ])("token %s: writes the matching date part", (format, expected) => {
    expect(formatDate(date, format, names)).toBe(expected);
  });

  it("several tokens with literals: combines them", () => {
    expect(formatDate(date, "mm/dd/yy", names)).toBe("03/07/2026");
    expect(formatDate(date, "DD, MM d, yy", names)).toBe("Saturday, March 7, 2026");
    expect(formatDate(date, "yy-mm-dd", names)).toBe("2026-03-07");
  });

  it("quoted text: writes it literally", () => {
    expect(formatDate(date, "'Day' d 'of' MM", names)).toBe("Day 7 of March");
    expect(formatDate(date, "d''m", names)).toBe("7'3");
  });

  it("single-digit short year: pads it to two digits", () => {
    expect(formatDate(new Date(2005, 0, 1), "y", names)).toBe("05");
  });
});

describe("parseDate()", () => {
  it.each(["d/m/yy", "dd/mm/yy", "mm/dd/yy", "yy-mm-dd", "yyyy-mm-dd", "D d M yy", "DD, MM d, yy", "d.m.y", "dd.mm.y", "'Day' d 'of' MM yy"])(
    "format %s: round-trips the date",
    (format) => {
      const text = formatDate(date, format, names);

      expect(parseDate(text, format, names)).toEqual(startOfDay(date));
    },
  );

  it("single-digit day and month for padded tokens: accepts them", () => {
    expect(parseDate("3/7/2026", "mm/dd/yy", names)).toEqual(new Date(2026, 2, 7));
  });

  it("month and weekday names in any case: matches them", () => {
    expect(parseDate("saturday, march 7, 2026", "DD, MM d, yy", names)).toEqual(new Date(2026, 2, 7));
    expect(parseDate("7 MAR 2026", "d M yy", names)).toEqual(new Date(2026, 2, 7));
  });

  it("two-digit year: resolves it within ten years past today", () => {
    const currentYear = new Date().getFullYear();
    const century = Math.floor(currentYear / 100) * 100;
    const soon = (currentYear + 10) % 100;
    const past = (currentYear + 11) % 100;

    expect(parseDate(`01/01/${pad(soon, 2)}`, "mm/dd/y", names)?.getFullYear()).toBe(century + soon);
    expect(parseDate(`01/01/${pad(past, 2)}`, "mm/dd/y", names)?.getFullYear()).toBe(century - 100 + past);
    // "yy" also accepts a short year.
    expect(parseDate(`01/01/${pad(soon, 2)}`, "mm/dd/yy", names)?.getFullYear()).toBe(century + soon);
  });

  it("text not matching the format: returns null", () => {
    expect(parseDate("", "mm/dd/yy", names)).toBeNull();
    expect(parseDate("2026-03-07", "mm/dd/yy", names)).toBeNull();
    expect(parseDate("03/07/2026 extra", "mm/dd/yy", names)).toBeNull();
    expect(parseDate("03/07", "mm/dd/yy", names)).toBeNull();
    expect(parseDate("Foo 7 2026", "M d yy", names)).toBeNull();
  });

  it("impossible calendar day: returns null", () => {
    expect(parseDate("02/30/2026", "mm/dd/yy", names)).toBeNull();
    expect(parseDate("13/01/2026", "mm/dd/yy", names)).toBeNull();
    expect(parseDate("00/01/2026", "mm/dd/yy", names)).toBeNull();
    expect(parseDate("02/29/2025", "mm/dd/yy", names)).toBeNull();
  });

  it("29 February of a leap year: accepts it", () => {
    expect(parseDate("02/29/2024", "mm/dd/yy", names)).toEqual(new Date(2024, 1, 29));
  });

  it("text with surrounding whitespace: parses to midnight of that day", () => {
    const parsed = parseDate("  03/07/2026 ", "mm/dd/yy", names);

    expect(parsed).toEqual(new Date(2026, 2, 7, 0, 0, 0, 0));
  });
});

describe("formatTime()", () => {
  it("24 hour clock: writes the time with optional seconds", () => {
    expect(formatTime({ hours: 14, minutes: 5, seconds: 9 }, "24", false)).toBe("14:05");
    expect(formatTime({ hours: 14, minutes: 5, seconds: 9 }, "24", true)).toBe("14:05:09");
  });

  it("12 hour clock: writes the time with its day period", () => {
    expect(formatTime({ hours: 14, minutes: 5, seconds: 9 }, "12", false)).toBe("02:05 PM");
    expect(formatTime({ hours: 0, minutes: 0, seconds: 0 }, "12", true)).toBe("12:00:00 AM");
    expect(formatTime({ hours: 12, minutes: 30, seconds: 0 }, "12", false)).toBe("12:30 PM");
  });
});

describe("parseTime()", () => {
  it("text from formatTime(): restores the time", () => {
    const times = [
      { hours: 0, minutes: 0, seconds: 0 },
      { hours: 11, minutes: 59, seconds: 59 },
      { hours: 12, minutes: 0, seconds: 0 },
      { hours: 23, minutes: 45, seconds: 30 },
    ];

    for (const time of times) {
      expect(parseTime(formatTime(time, "24", true), "24")).toEqual(time);
      expect(parseTime(formatTime(time, "12", true), "12")).toEqual(time);
      expect(parseTime(formatTime(time, "24", false), "24")).toEqual({ ...time, seconds: 0 });
      expect(parseTime(formatTime(time, "12", false), "12")).toEqual({ ...time, seconds: 0 });
    }
  });

  it("loose spacing, case or single-digit hours: parses the time", () => {
    expect(parseTime("9:05", "24")).toEqual({ hours: 9, minutes: 5, seconds: 0 });
    expect(parseTime("9:05pm", "12")).toEqual({ hours: 21, minutes: 5, seconds: 0 });
    expect(parseTime("9:05 a.m.", "12")).toEqual({ hours: 9, minutes: 5, seconds: 0 });
  });

  it("day period on a 24 hour clock: returns null", () => {
    expect(parseTime("14:05 PM", "24")).toBeNull();
  });

  it("out-of-range or unreadable value: returns null", () => {
    expect(parseTime("24:00", "24")).toBeNull();
    expect(parseTime("13:00 PM", "12")).toBeNull();
    expect(parseTime("00:00 AM", "12")).toBeNull();
    expect(parseTime("10:60", "24")).toBeNull();
    expect(parseTime("10:00:60", "24")).toBeNull();
    expect(parseTime("abc", "24")).toBeNull();
  });
});

describe("getTimeParts()", () => {
  it("by default: returns hours, minutes and seconds of the date", () => {
    expect(getTimeParts(date)).toEqual({ hours: 14, minutes: 5, seconds: 9 });
  });
});

describe("withTime()", () => {
  it("partial time: replaces only the given parts", () => {
    const updated = withTime(date, { hours: 8, minutes: 30 });

    expect(updated).toEqual(new Date(2026, 2, 7, 8, 30, 9, 0));
  });

  it("by default: leaves the passed date untouched", () => {
    withTime(date, { hours: 8, minutes: 30 });

    expect(date.getHours()).toBe(14);
  });
});

describe("addDays()", () => {
  it("month or year boundary: rolls over", () => {
    expect(addDays(new Date(2026, 0, 31), 1)).toEqual(new Date(2026, 1, 1));
    expect(addDays(new Date(2026, 0, 1), -1)).toEqual(new Date(2025, 11, 31));
  });
});

describe("addMonths()", () => {
  it("day beyond the target month: clamps it to the last day", () => {
    expect(addMonths(new Date(2026, 0, 31), 1)).toEqual(new Date(2026, 1, 28));
    expect(addMonths(new Date(2024, 0, 31), 1)).toEqual(new Date(2024, 1, 29));
    expect(addMonths(new Date(2026, 2, 31), -13)).toEqual(new Date(2025, 1, 28));
  });

  it("year boundary: rolls over", () => {
    expect(addMonths(new Date(2026, 11, 15), 1)).toEqual(new Date(2027, 0, 15));
    expect(addMonths(new Date(2026, 0, 15), -1)).toEqual(new Date(2025, 11, 15));
  });

  it("zero months: keeps the date", () => {
    expect(addMonths(new Date(2026, 5, 10), 0)).toEqual(new Date(2026, 5, 10));
  });

  it("date with a time: keeps the time of day", () => {
    expect(addMonths(date, 2)).toEqual(new Date(2026, 4, 7, 14, 5, 9));
  });
});

describe("addYears()", () => {
  it("leap day into a common year: clamps it to 28 February", () => {
    expect(addYears(new Date(2024, 1, 29), 1)).toEqual(new Date(2025, 1, 28));
  });

  it("negative years: moves back keeping month and day", () => {
    expect(addYears(new Date(2026, 6, 4), -10)).toEqual(new Date(2016, 6, 4));
  });
});

describe("daysInMonth()", () => {
  it("by default: returns the length of the month, leap years included", () => {
    expect(daysInMonth(2026, 1)).toBe(28);
    expect(daysInMonth(2024, 1)).toBe(29);
    expect(daysInMonth(2026, 11)).toBe(31);
    expect(daysInMonth(2026, 3)).toBe(30);
  });
});

describe("compareDays()", () => {
  it("same day at different times: returns 0", () => {
    expect(compareDays(new Date(2026, 2, 7, 23), new Date(2026, 2, 7, 1))).toBe(0);
  });

  it("different days: orders them by calendar day", () => {
    expect(compareDays(new Date(2026, 2, 6), new Date(2026, 2, 7))).toBeLessThan(0);
    expect(compareDays(new Date(2026, 2, 8), new Date(2026, 2, 7))).toBeGreaterThan(0);
  });
});

describe("isSameDay()", () => {
  it("same day at different times: returns true", () => {
    expect(isSameDay(new Date(2026, 2, 7, 1), new Date(2026, 2, 7, 22))).toBe(true);
  });

  it("different days: returns false", () => {
    expect(isSameDay(new Date(2026, 2, 7), new Date(2026, 2, 8))).toBe(false);
  });

  it("null: returns false", () => {
    expect(isSameDay(null, new Date())).toBe(false);
  });
});

describe("startOfDay()", () => {
  it("date with a time: strips the time", () => {
    expect(startOfDay(date)).toEqual(new Date(2026, 2, 7));
  });
});

describe("isDateDisabled()", () => {
  it("min and max date: disables days outside, compared by calendar day", () => {
    expect(isDateDisabled(new Date(2026, 2, 4), constraints)).toBe(true);
    expect(isDateDisabled(new Date(2026, 2, 5, 0, 0), constraints)).toBe(false);
    expect(isDateDisabled(new Date(2026, 2, 20, 23, 59), constraints)).toBe(false);
    expect(isDateDisabled(new Date(2026, 2, 21), constraints)).toBe(true);
  });

  it("listed date: disables it at any time of day", () => {
    expect(isDateDisabled(new Date(2026, 2, 10, 9), constraints)).toBe(true);
  });

  it("listed weekday: disables it", () => {
    // 2026-03-08 is a Sunday, 2026-03-14 a Saturday.
    expect(isDateDisabled(new Date(2026, 2, 8), constraints)).toBe(true);
    expect(isDateDisabled(new Date(2026, 2, 14), constraints)).toBe(true);
  });

  it("no matching constraint: keeps the day enabled", () => {
    expect(isDateDisabled(new Date(2026, 2, 11), constraints)).toBe(false);
    expect(isDateDisabled(new Date(2026, 2, 11), {})).toBe(false);
  });
});

describe("clampDate()", () => {
  it("date outside the range: moves it to the nearest bound, keeping the time of day", () => {
    expect(clampDate(new Date(2026, 0, 1, 8, 15), constraints)).toEqual(new Date(2026, 2, 5, 8, 15, 0, 0));
    expect(clampDate(new Date(2026, 5, 1, 8, 15), constraints)).toEqual(new Date(2026, 2, 20, 8, 15, 0, 0));
  });

  it("date inside the range: returns the same instance", () => {
    const inside = new Date(2026, 2, 12, 8, 15);

    expect(clampDate(inside, constraints)).toBe(inside);
  });
});

describe("getMonthGrid()", () => {
  it("by default: builds six weeks of seven days", () => {
    const sundayFirst = getMonthGrid(2026, 2, 0);

    expect(sundayFirst).toHaveLength(6);
    expect(sundayFirst.every((week) => week.length === 7)).toBe(true);
  });

  it("first day of the week: starts the grid on that weekday", () => {
    // March 2026 starts on a Sunday.
    const sundayFirst = getMonthGrid(2026, 2, 0);

    expect(sundayFirst[0][0]).toEqual(new Date(2026, 2, 1));
    expect(sundayFirst[5][6]).toEqual(new Date(2026, 3, 11));

    const mondayFirst = getMonthGrid(2026, 2, 1);

    expect(mondayFirst[0][0]).toEqual(new Date(2026, 1, 23));
    expect(mondayFirst[0][6]).toEqual(new Date(2026, 2, 1));
  });
});

describe("getWeekdayOrder()", () => {
  it("first day of the week: rotates the weekdays to start there", () => {
    expect(getWeekdayOrder(0)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(getWeekdayOrder(1)).toEqual([1, 2, 3, 4, 5, 6, 0]);
    expect(getWeekdayOrder(6)).toEqual([6, 0, 1, 2, 3, 4, 5]);
  });
});

describe("pad()", () => {
  it("number shorter than the width: adds leading zeros", () => {
    expect(pad(7, 2)).toBe("07");
    expect(pad(0, 3)).toBe("000");
  });

  it("number longer than the width: keeps it", () => {
    expect(pad(2026, 2)).toBe("2026");
  });
});

describe("startOfMonth()", () => {
  it("day inside a month: returns the first of that month at midnight", () => {
    expect(startOfMonth(date)).toEqual(new Date(2026, 2, 1));
  });
});

describe("chunk()", () => {
  it("items filling the rows: splits them evenly", () => {
    expect(chunk([1, 2, 3, 4], 2)).toEqual([
      [1, 2],
      [3, 4],
    ]);
  });

  it("items left over: puts them in a shorter last row", () => {
    expect(chunk([1, 2, 3], 2)).toEqual([[1, 2], [3]]);
  });

  it("no items: returns no row", () => {
    expect(chunk([], 2)).toEqual([]);
  });
});

describe("splitBySeparator()", () => {
  it("exact separator in the text: splits on it", () => {
    expect(splitBySeparator("2026-03-01 - 2026-03-05", " - ")).toEqual(["2026-03-01", "2026-03-05"]);
  });

  it("only the trimmed separator in the text: splits on that", () => {
    expect(splitBySeparator("1.3.-5.3.", " - ")).toEqual(["1.3.", "5.3."]);
  });

  it("separator without spaces missing from the text: keeps the text whole", () => {
    expect(splitBySeparator("1.3.", ",")).toEqual(["1.3."]);
  });

  it("blank separator missing from the text: keeps the text whole", () => {
    expect(splitBySeparator("1.3.", " ")).toEqual(["1.3."]);
  });
});
