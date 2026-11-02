import { TimeParts } from "./date-picker.helpers";

/** A calendar day as handed to a `cubeDatePickerDate` template. */
export interface DatePickerDay {
  date: Date;
  /** Day of the month (1-31). */
  day: number;
  /** Belongs to the previous/next month of the displayed grid. */
  otherMonth: boolean;
  today: boolean;
  selected: boolean;
  /** Strictly between the start and end of the selected range. */
  inRange: boolean;
  /** Cannot be selected (constraints, other-month day without `selectOtherMonths`, `maxDateCount` reached). */
  disabled: boolean;
}

export interface DatePickerDateTemplateContext {
  $implicit: DatePickerDay;
  date: Date;
}

/** Context of the `cubeDatePickerHeader` / `cubeDatePickerFooter` templates. */
export interface DatePickerPanelTemplateContext {
  /** Currently selected dates (empty while no value is set). */
  $implicit: Date[];
}

/** Model type: `Date` objects (default) or local ISO 8601 strings ("yyyy-mm-dd", "yyyy-mm-ddTHH:mm:ss" with a time picker). */
export type DatePickerDataType = "date" | "string";
/** Value shape written to the form with `dataType="string"`: the same shapes as `DatePickerValue` with ISO strings instead of dates. */
export type DatePickerStringValue = string | string[] | [string | null, string | null] | null;

/** Emitted by `monthChange` / `yearChange`. `month` is 1-based (January = 1). */
export interface DatePickerMonthChangeEvent {
  month: number;
  year: number;
}

export interface DayCell extends DatePickerDay {
  ariaLabel: string;
  /** Rendered at all (other-month days are hidden when `showOtherMonths` is off). */
  visible: boolean;
  focused: boolean;
}

export interface WeekRow {
  /** ISO week number of the row. */
  number: number;
  days: DayCell[];
}

export interface MonthView {
  year: number;
  month: number;
  monthName: string;
  weeks: WeekRow[];
}

export interface PickerCell {
  value: number;
  label: string;
  disabled: boolean;
  selected: boolean;
  focused: boolean;
}

export type TimeUnit = keyof TimeParts;
