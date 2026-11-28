import { NgTemplateOutlet } from "@angular/common";
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  ViewEncapsulation,
  afterNextRender,
  computed,
  contentChild,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  untracked,
  viewChild,
} from "@angular/core";
import { FormControlBase } from "../../base/form-control.base";
import { OverlayPanelDirective } from "../../directives/overlay-panel/overlay-panel.directive";
import { OverlayController } from "../../helpers/overlay";
import { FormatTextPipe } from "../../pipes/format-text/format-text.pipe";
import { LocaleService } from "../../services/locale.service";
import { TextsService } from "../../services/texts.service";
import { IconComponent } from "../icon/icon.component";
import { DatePickerDateTemplateDirective, DatePickerFooterTemplateDirective, DatePickerHeaderTemplateDirective } from "./date-picker-templates.directive";
import {
  DateConstraints,
  DatePickerHourFormat,
  DatePickerRange,
  DatePickerSelectionMode,
  DatePickerValue,
  DatePickerView,
  TimeParts,
  addDays,
  addMonths,
  addYears,
  chunk,
  clampDate,
  compareDays,
  daysInMonth,
  formatDate,
  formatIsoDate,
  formatTime,
  getDateLocaleNames,
  getMonthGrid,
  getTimeParts,
  getWeekNumber,
  getWeekdayOrder,
  isDateDisabled,
  isSameDay,
  parseDate,
  parseIsoDate,
  parseTime,
  splitBySeparator,
  startOfDay,
  startOfMonth,
  withTime,
} from "./date-picker.helpers";
import { DatePickerDataType, DatePickerMonthChangeEvent, DatePickerStringValue, DayCell, MonthView, PickerCell, TimeUnit, WeekRow } from "./date-picker.types";

const TIME_SUFFIX = /\s+(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[ap]\.?m\.?)?)$/i;
const YEAR_RANGE = /^\s*(\d{4})\s*:\s*(\d{4})\s*$/;
/** Upper bound for skipping disabled days while moving the roving focus with the arrow keys. */
const MAX_KEYBOARD_SKIP = 62;

let nextId = 0;

@Component({
  selector: "cube-date-picker",
  imports: [FormatTextPipe, IconComponent, NgTemplateOutlet, OverlayPanelDirective],
  templateUrl: "./date-picker.component.html",
  styleUrl: "./date-picker.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: "cube-date-picker",
    "[class.cube-date-picker--open]": "overlay.open()",
    "[class.cube-date-picker--inline]": "inline()",
    "[class.cube-date-picker--disabled]": "isDisabled()",
    "[class.cube-date-picker--invalid]": "isInvalid",
    "[class.cube-date-picker--block]": "block()",
    "[class.cube-date-picker--has-value]": "hasValue()",
    "[class.cube-date-picker--clearable]": "clearable()",
    "[class.cube-date-picker--with-icon]": "showIcon()",
    "(focusout)": "onFocusOut($event)",
  },
})
export class DatePickerComponent extends FormControlBase<DatePickerValue> {
  protected readonly texts = inject(TextsService).texts;
  private readonly _injector = inject(Injector);
  private readonly _appLocale = inject(LocaleService).locale;

  /**
   * What a pick does: `single` sets one `Date`, `multiple` toggles days in a `Date[]`, `range` builds `[start, end]` in two picks
   * and starts over on a third pick or an earlier day.
   */
  public readonly selectionMode = input<DatePickerSelectionMode>("single");
  /**
   * Format of the text field, for display and for reading typed text. Tokens: `d`/`dd` day, `D`/`DD` short/long weekday, `m`/`mm` month,
   * `M`/`MM` short/long month, `y` two-digit year, `yy` or `yyyy` four-digit year, `'...'` literal text.
   * `null` uses `mm/dd/yy`, `mm/yy` with `view` `month` and `yy` with `view` `year`.
   */
  public readonly dateFormat = input<string | null>(null);
  /** Hint in the empty text field. Has no effect with `inline`, which renders no field. */
  public readonly placeholder = input<string>("");
  /** Text above the field, linked to it through `for`. With `inline` it labels the panel. Leave it empty for no label. */
  public readonly label = input<string>("");
  /** Id of the text field, e.g. to link an external label. Generated when empty. Has no effect with `inline`, which renders no field. */
  public readonly inputId = input<string>("");
  /** Accessible name of the text field when there is no visible label. */
  public readonly ariaLabel = input<string>("");
  /** Id of the element that labels the text field, or several separated by spaces. */
  public readonly ariaLabelledBy = input<string>("");
  /** Stretches the field to the full width of its container. */
  public readonly block = input<boolean>(false);
  /** Adds a clear button to the field while it holds a value and is enabled. */
  public readonly clearable = input<boolean>(false);
  /** Shows a calendar (or clock) button that toggles the panel. */
  public readonly showIcon = input<boolean>(false);
  /** Renders the panel in the page, always open, instead of the text field and the popup. */
  public readonly inline = input<boolean>(false);
  /** Prevents typing; the value can only be picked from the panel. */
  public readonly readonlyInput = input<boolean>(false);
  /** Opens the panel when the input receives focus or is clicked. */
  public readonly showOnFocus = input<boolean>(true);
  /**
   * What the user picks, and the view the panel opens on: `date` a day, `month` the first day of a month, `year` January 1 of a year.
   * A change also switches a panel that is already visible.
   */
  public readonly view = input<DatePickerView>("date");
  /** Earliest selectable day, compared without the time of day. Typing an earlier date counts as invalid. `null` sets no limit. */
  public readonly minDate = input<Date | null>(null);
  /** Latest selectable day, with the same rules as `minDate`. */
  public readonly maxDate = input<Date | null>(null);
  /** Single days that cannot be picked, compared without the time of day. Arrow keys skip them and typing one counts as invalid. */
  public readonly disabledDates = input<Date[]>([]);
  /** Weekdays that cannot be picked, `0` (Sunday) to `6` (Saturday). */
  public readonly disabledDays = input<number[]>([]);
  /** Weekday of the first calendar column, `0` (Sunday) to `6` (Saturday). */
  public readonly firstDayOfWeek = input<number>(0);
  /** Fills the gaps in the calendar grid with days of the neighbouring months. `false` leaves those cells blank. */
  public readonly showOtherMonths = input<boolean>(true);
  /** Lets the user pick the days from `showOtherMonths`, which moves the calendar to their month. Otherwise they stay disabled. */
  public readonly selectOtherMonths = input<boolean>(false);
  /** Months shown side by side. Values below 1 show one. */
  public readonly numberOfMonths = input<number>(1);
  /** Adds time spinners below the calendar. Picked days then keep the spinner time, and typed text needs a time after the date. */
  public readonly showTime = input<boolean>(false);
  /** Replaces the calendar with the time spinners. A new value is today with the picked time, an existing value keeps its date. */
  public readonly timeOnly = input<boolean>(false);
  /** Clock of the spinners and the text field: `24` runs from 0 to 23, `12` from 1 to 12 with an AM/PM control. */
  public readonly hourFormat = input<DatePickerHourFormat>("24");
  /** Adds seconds to the spinners and the text field. Only used with `showTime` or `timeOnly`. */
  public readonly showSeconds = input<boolean>(false);
  /** Hours one spinner step moves, wrapping around at 24. */
  public readonly stepHour = input<number>(1);
  /** Minutes per spinner step. Wraps at 60 without touching the hours. */
  public readonly stepMinute = input<number>(1);
  /** Size of a seconds step, wrapping at 60 without touching the minutes. Only used with `showSeconds`. */
  public readonly stepSecond = input<number>(1);
  /** Closes the popup after a single date (or a complete range) was picked. Ignored while the time picker is shown, so the time can still be set. */
  public readonly hideOnDateTimeSelect = input<boolean>(true);
  /** Shows the Today / Clear buttons below the calendar. */
  public readonly showButtonBar = input<boolean>(false);
  /** Text of the Today button. Only used with `showButtonBar`. `null` takes the text of the current language from `TextsService`. */
  public readonly todayLabel = input<string | null>(null);
  /** Caption of the Clear button in the `showButtonBar` bar. `null` takes the text of the current language from `TextsService`. */
  public readonly clearLabel = input<string | null>(null);
  /** BCP 47 locale for month/weekday names (Intl). `null` takes the locale set through `LocaleService`, which is the one of the browser unless the application chose another. */
  public readonly locale = input<string | null>(null);
  /** Text between the dates of `multiple` mode, in the field and when reading typed text. */
  public readonly multipleSeparator = input<string>(", ");
  /** Text between start and end of `range` mode, in the field and when reading typed text, where its surrounding spaces may be left out. */
  public readonly rangeSeparator = input<string>(" - ");
  /** Adds an ISO week number column in front of the days. */
  public readonly showWeek = input<boolean>(false);
  /** "date" writes `Date` objects to the form, "string" local ISO 8601 strings (the component still accepts both when reading). */
  public readonly dataType = input<DatePickerDataType>("date");
  /** Month (and focused day) shown when the panel opens without a value. Defaults to today. A change to another day also moves a panel that is already visible. */
  public readonly defaultDate = input<Date | null>(null);
  /** Keeps unparsable typed text in the input (the form value is still null) instead of discarding it on blur. */
  public readonly keepInvalid = input<boolean>(false);
  /** Maximum number of dates in "multiple" mode; further days are disabled once it is reached. `null` = unlimited. */
  public readonly maxDateCount = input<number | null>(null);
  /**
   * Years enabled in the year picker as `start:end` with four digits each, e.g. `2000:2030`. Typing and month navigation can still leave the range.
   * `null` or any other format enables every year.
   */
  public readonly yearRange = input<string | null>(null);
  /** Accessible label for the calendar/clock button (`showIcon`). Empty falls back to "Choose date" / "Choose time". */
  public readonly iconAriaLabel = input<string>("");

  /**
   * Emits the new value after a pick, typed text, a spinner or a clear, in `Date` shapes even with `dataType` `string`.
   * Text that does not parse fires `null` once. A value written by the form does not fire it.
   */
  public readonly selectionChange = output<DatePickerValue>();
  /** Reports `{ month, year }`, `month` from 1, when the user moves the day view to another month. Opening the panel or typing does not fire it. */
  public readonly monthChange = output<DatePickerMonthChangeEvent>();
  /** Same payload as `monthChange`, for any move to another year by the user, also in the month and year views. Opening the panel or typing stays silent. */
  public readonly yearChange = output<DatePickerMonthChangeEvent>();
  /** `true` after the popup opened and `false` after it closed for any reason. Never with `inline`. */
  public readonly openedChange = output<boolean>();
  /** Fires after the Today button with today at midnight, with `timeOnly` with the current time. Silent if today is disabled. */
  public readonly todayClick = output<Date>();
  /** Signals without a payload that the Clear button, the clear icon or `clear()` removed a value. Silent if there was none. */
  public readonly clearClick = output<void>();
  /** Raw text of the field on every input event, before it is parsed. */
  public readonly inputChange = output<string>();

  protected readonly id = `cube-date-picker-${nextId++}`;
  protected readonly fieldId = computed<string>(() => this.inputId() || `${this.id}-input`);
  protected readonly timeUnits: TimeUnit[] = ["hours", "minutes", "seconds"];
  protected readonly overlay = new OverlayController({
    host: this.hostElement,
    destroyRef: this.destroyRef,
    matchWidth: false,
    estimatedHeight: 360,
    onClose: (): void => this._onClosed(),
  });
  protected readonly currentView = linkedSignal<DatePickerView>(() => this.view());
  /** First day of the (first) displayed month. */
  protected readonly viewDate = linkedSignal<number | null, Date>({
    source: () => this._defaultDay(),
    computation: () => startOfMonth(this._openingDate()),
  });
  /** Day/month/year holding the roving tabindex inside the grids. */
  protected readonly focusedDate = linkedSignal<number | null, Date>({
    source: () => this._defaultDay(),
    computation: () => startOfDay(this._openingDate()),
  });
  /** Text as typed by the user; null when the input mirrors the value. */
  protected readonly inputText = signal<string | null>(null);

  protected readonly names = computed(() => getDateLocaleNames(this.locale() ?? this._appLocale()));
  protected readonly effectiveFormat = computed(() => this.dateFormat() ?? (this.view() === "month" ? "mm/yy" : this.view() === "year" ? "yy" : "mm/dd/yy"));
  protected readonly displayText = computed(() => this.inputText() ?? this._formatValue(this.value()));
  protected readonly selectedDates = computed<Date[]>(() => this._selectedDates(this.value()));
  protected readonly hasValue = computed(() => this.selectedDates().length > 0);
  protected readonly panelOpen = computed(() => this.inline() || this.overlay.open());
  protected readonly showsCalendar = computed(() => !this.timeOnly());
  protected readonly showsTime = computed(() => this.showTime() || this.timeOnly());
  protected readonly panelAriaLabel = computed(() => (this.timeOnly() ? this.texts().datePicker.chooseTime : this.texts().datePicker.chooseDate));
  protected readonly effectiveIconAriaLabel = computed(() => this.iconAriaLabel() || this.panelAriaLabel());
  protected readonly dateTemplate = contentChild(DatePickerDateTemplateDirective);
  protected readonly headerTemplate = contentChild(DatePickerHeaderTemplateDirective);
  protected readonly footerTemplate = contentChild(DatePickerFooterTemplateDirective);
  protected readonly yearBounds = computed<[number, number] | null>(() => {
    const match = YEAR_RANGE.exec(this.yearRange() ?? "");

    if (!match)
      return null;

    const [start, end] = [Number(match[1]), Number(match[2])];

    return start <= end ? [start, end] : [end, start];
  });
  protected readonly constraints = computed<DateConstraints>(() => ({
    minDate: this.minDate(),
    maxDate: this.maxDate(),
    disabledDates: this.disabledDates(),
    disabledDays: this.disabledDays(),
  }));
  protected readonly weekdays = computed(() => {
    const names = this.names();

    return getWeekdayOrder(this.firstDayOfWeek()).map((day) => ({ min: names.dayNamesMin[day], full: names.dayNames[day] }));
  });
  protected readonly months = computed<MonthView[]>(() => this._buildMonths());
  /** Rows of the month or year pick view, only read while one of the two is shown. */
  protected readonly pickerRows = computed<PickerCell[][]>(() =>
    this.currentView() === "month" ? chunk(this._buildMonthCells(), 3) : chunk(this._buildYearCells(), 2),
  );
  protected readonly decadeStart = computed(() => Math.floor(this.viewDate().getFullYear() / 10) * 10);
  protected readonly time = computed<TimeParts>(() => getTimeParts(this._timeAnchor() ?? this._timeDraft()));
  protected readonly displayHours = computed(() => (this.hourFormat() === "12" ? this.time().hours % 12 || 12 : this.time().hours));
  protected readonly meridiem = computed(() => (this.time().hours < 12 ? "AM" : "PM"));
  private readonly _input = viewChild<ElementRef<HTMLInputElement>>("inputEl");
  private readonly _panel = viewChild<ElementRef<HTMLElement>>("panel");
  /** Time used by the spinners while no date is selected. */
  private readonly _timeDraft = signal<Date>(withTime(new Date(), { seconds: 0 }));
  /** `defaultDate` as a number, so a new `Date` object for the same day leaves the displayed month alone. */
  private readonly _defaultDay = computed<number | null>(() => {
    const date = this.defaultDate();

    return date && startOfDay(date).getTime();
  });
  private _suppressOpenOnFocus = false;
  /** True while the panel closes for a non-interactive reason (disabled, clear); such a close is not a "touch". */
  private _silentClose = false;

  constructor() {
    super(null);
  }

  public override writeValue(value: DatePickerValue | DatePickerStringValue | undefined): void {
    super.writeValue(this._fromModel(value ?? null));
    this.inputText.set(null);

    // A visible panel (inline, or open while the form writes) follows the new value.
    if (this.panelOpen())
      this._resetView();
  }

  public toggle(): void {
    if (this.overlay.open()) {
      this.close();
    } else {
      this.show();
      this._focusActiveCell();
    }
  }

  public show(): void {
    if (this.inline() || this.overlay.open() || this.isDisabled())
      return;

    this._resetView();
    const anchor = this._input()?.nativeElement ?? this.hostElement;

    this.overlay.showAndMeasure(anchor, this._panel, this._injector);
    this.openedChange.emit(true);
  }

  public close(): void {
    this.overlay.close();
  }

  public clear(): void {
    if (this.isDisabled() || !this.hasValue())
      return;

    this._setValue(null);
    this.clearClick.emit();
    this._closeAndFocusInput(true);
  }

  protected override onDisabled(): void {
    // Closing because the control got disabled is not a user interaction, so it must not mark the control touched.
    this._closeSilently();
  }

  /** The component works with Date objects internally; `dataType="string"` converts on the way out only. */
  protected override toFormValue(value: DatePickerValue): DatePickerValue | DatePickerStringValue {
    if (this.dataType() === "date" || value === null)
      return value;

    const toIso = (date: Date | null): string | null => (date ? formatIsoDate(date, this.showsTime()) : null);

    if (value instanceof Date)
      return toIso(value);

    if (this.selectionMode() === "range") {
      const [start, end] = this._range(value);

      return [toIso(start), toIso(end)];
    }

    return this._selectedDates(value).map((date) => formatIsoDate(date, this.showsTime()));
  }

  protected onInput(event: Event): void {
    const text = (event.target as HTMLInputElement).value;

    this.inputText.set(text);
    this.inputChange.emit(text);

    if (text.trim() === "") {
      if (this.hasValue())
        this._setValue(null);

      return;
    }

    const parsed = this._parseText(text);

    if (parsed.ok) {
      this._setValue(parsed.value);
      const anchor = this._timeAnchor();

      if (anchor) {
        this.focusedDate.set(startOfDay(anchor));
        this.viewDate.set(startOfMonth(anchor));
      }
    } else if (this.hasValue()) {
      this._setValue(null);
    }
  }

  protected onInputFocus(): void {
    if (this._suppressOpenOnFocus) {
      this._suppressOpenOnFocus = false;

      return;
    }

    if (this.showOnFocus())
      this.show();
  }

  protected onInputClick(): void {
    if (this.showOnFocus())
      this.show();
  }

  /** Tab out of the panel: it must not stay open over the page with the control still untouched. A press on a part without focus has no `relatedTarget`. */
  protected onFocusOut(event: FocusEvent): void {
    const next = event.relatedTarget;

    if (this.inline() || !this.overlay.open() || !(next instanceof Node) || this.hostElement.contains(next))
      return;

    this.close();
  }

  protected onInputBlur(event: FocusEvent): void {
    // Re-sync the text with the value (drops invalid input unless `keepInvalid`). Moving focus into the panel is not a "touch" yet.
    this._resetInputText();
    this.markTouchedOnLeave(event);
  }

  protected onInputKeydown(event: KeyboardEvent): void {
    if (this.isDisabled())
      return;

    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        this.show();
        this._focusActiveCell();
        break;
      case "Enter":
        if (!this.overlay.open())
          return;

        event.preventDefault();
        this.inputText.set(null);
        this.close();
        break;
      case "Escape":
        if (!this.overlay.open())
          return;

        event.preventDefault();
        this.close();
        break;
      case "Tab":
        this.close();
        break;
      case "Delete":
      case "Backspace":
        // A read-only field has no text to delete, and the clear button is out of the tab order.
        if (!this.readonlyInput() || !this.clearable() || !this.hasValue())
          return;

        event.preventDefault();
        this.clear();
        break;
    }
  }

  protected onPanelKeydown(event: KeyboardEvent): void {
    if (event.key !== "Escape" || this.inline())
      return;

    event.preventDefault();
    this._closeAndFocusInput();
  }

  protected switchView(view: DatePickerView): void {
    this.currentView.set(view);
    this._focusActiveCell();
  }

  /** Previous/next button: month in the date view, year in the month view, decade in the year view. */
  protected navigate(direction: 1 | -1): void {
    const view = this.currentView();
    const months = direction * (view === "date" ? 1 : view === "month" ? 12 : 120);

    this._setViewDate(addMonths(this.viewDate(), months), view === "date" ? "month" : "year");
    this.focusedDate.set(addMonths(this.focusedDate(), months));
  }

  protected selectDay(cell: DayCell): void {
    if (cell.disabled)
      return;

    this._selectDate(cell.date);

    // Picking a leading/trailing day of a neighbouring month (selectOtherMonths) scrolls the calendar to that month.
    if (cell.otherMonth && !this._isMonthDisplayed(cell.date)) {
      this._setViewDate(cell.date, "month");
      this._focusActiveCell();
    }
  }

  protected selectPickerCell(cell: PickerCell): void {
    if (cell.disabled)
      return;

    if (this.currentView() === "month") {
      this._selectMonth(cell.value);
    } else {
      this._selectYear(cell.value);
    }
  }

  protected onDateGridKeydown(event: KeyboardEvent): void {
    const focused = this.focusedDate();
    let next: Date | null = null;

    switch (event.key) {
      case "ArrowLeft":
        next = this._nextEnabledDay(focused, -1);
        break;
      case "ArrowRight":
        next = this._nextEnabledDay(focused, 1);
        break;
      case "ArrowUp":
        next = this._nextEnabledDay(focused, -7);
        break;
      case "ArrowDown":
        next = this._nextEnabledDay(focused, 7);
        break;
      case "Home":
        next = new Date(focused.getFullYear(), focused.getMonth(), 1);
        break;
      case "End":
        next = new Date(focused.getFullYear(), focused.getMonth(), daysInMonth(focused.getFullYear(), focused.getMonth()));
        break;
      case "PageUp":
        next = event.shiftKey ? addYears(focused, -1) : addMonths(focused, -1);
        break;
      case "PageDown":
        next = event.shiftKey ? addYears(focused, 1) : addMonths(focused, 1);
        break;
      case "Enter":
      case " ":
        event.preventDefault();

        if (!isDateDisabled(focused, this.constraints()))
          this._selectDate(focused);

        return;
      default:
        return;
    }

    event.preventDefault();

    if (next)
      this._focusDate(next);
  }

  protected onPickerGridKeydown(event: KeyboardEvent): void {
    const focused = this.focusedDate();
    const monthView = this.currentView() === "month";
    const [step, rowStep, pageStep] = monthView ? [1, 3, 12] : [12, 24, 120];
    let next: Date;

    switch (event.key) {
      case "ArrowLeft":
        next = addMonths(focused, -step);
        break;
      case "ArrowRight":
        next = addMonths(focused, step);
        break;
      case "ArrowUp":
        next = addMonths(focused, -rowStep);
        break;
      case "ArrowDown":
        next = addMonths(focused, rowStep);
        break;
      case "Home":
        next = monthView ? new Date(focused.getFullYear(), 0, 1) : new Date(this.decadeStart(), focused.getMonth(), 1);
        break;
      case "End":
        next = monthView ? new Date(focused.getFullYear(), 11, 1) : new Date(this.decadeStart() + 9, focused.getMonth(), 1);
        break;
      case "PageUp":
        next = addMonths(focused, -pageStep);
        break;
      case "PageDown":
        next = addMonths(focused, pageStep);
        break;
      case "Enter":
      case " ": {
        event.preventDefault();
        const cell = this.pickerRows()
          .flat()
          .find((c) => c.focused);

        if (cell)
          this.selectPickerCell(cell);

        return;
      }
      default:
        return;
    }

    event.preventDefault();
    this._focusDate(new Date(next.getFullYear(), next.getMonth(), 1), "year");
  }

  protected changeTime(unit: TimeUnit, direction: 1 | -1): void {
    const time = this.time();
    const step = unit === "hours" ? this.stepHour() : unit === "minutes" ? this.stepMinute() : this.stepSecond();
    const limit = unit === "hours" ? 24 : 60;

    this._applyTime({ ...time, [unit]: (((time[unit] + direction * step) % limit) + limit) % limit });
  }

  protected toggleMeridiem(): void {
    const time = this.time();

    this._applyTime({ ...time, hours: (time.hours + 12) % 24 });
  }

  protected onTimeKeydown(event: KeyboardEvent, unit: TimeUnit | "meridiem"): void {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown")
      return;

    event.preventDefault();

    if (unit === "meridiem") {
      this.toggleMeridiem();
    } else {
      this.changeTime(unit, event.key === "ArrowUp" ? 1 : -1);
    }
  }

  protected selectToday(): void {
    if (this.isDisabled())
      return;

    const now = new Date();

    if (this.timeOnly()) {
      this._applyTime(getTimeParts(now));
      this.todayClick.emit(now);

      return;
    }

    const today = startOfDay(now);

    if (isDateDisabled(today, this.constraints()))
      return;

    this._setViewDate(startOfMonth(today), "month");
    this._selectDate(today);
    this.todayClick.emit(today);
  }

  protected isTimeUnitVisible(unit: TimeUnit): boolean {
    return unit !== "seconds" || this.showSeconds();
  }

  private _selectMonth(month: number): void {
    const date = new Date(this.viewDate().getFullYear(), month, 1);

    if (this.view() === "month") {
      this._selectPeriod(date);

      return;
    }

    this._setViewDate(date, "month");
    this.focusedDate.set(clampDate(date, this.constraints()));
    this.switchView("date");
  }

  private _selectYear(year: number): void {
    const date = new Date(year, this.view() === "year" ? 0 : this.focusedDate().getMonth(), 1);

    if (this.view() === "year") {
      this._selectPeriod(date);

      return;
    }

    this._setViewDate(date, "year");
    this.focusedDate.set(clampDate(date, this.constraints()));
    this.switchView("month");
  }

  private _selectPeriod(start: Date): void {
    const day = this._firstEnabledDay(start);

    if (day !== null)
      this._selectDate(day);
  }

  /**
   * With `view` `month` or `year` a value stands for the whole period, which the panel offers as soon as one of its days is allowed.
   * So the value is the first allowed day of the period and not blindly its first day, which `minDate` or `disabledDays` may rule out.
   */
  private _firstEnabledDay(start: Date): Date | null {
    const view = this.view();
    const constraints = this.constraints();

    if (view === "date")
      return isDateDisabled(start, constraints) ? null : start;

    const end = view === "month" ? new Date(start.getFullYear(), start.getMonth() + 1, 0) : new Date(start.getFullYear(), 11, 31);

    for (let day = start; day <= end; day = addDays(day, 1)) {
      if (!isDateDisabled(day, constraints))
        return day;
    }

    return null;
  }

  /** Keeps the current time when the time picker is shown. */
  private _selectDate(day: Date): void {
    if (this.isDisabled())
      return;

    const date = this.showsTime() ? withTime(day, this.time()) : startOfDay(day);

    this.focusedDate.set(startOfDay(day));
    const mode = this.selectionMode();

    if (mode === "multiple") {
      const current = this.selectedDates();
      const without = current.filter((d) => !isSameDay(d, day));

      if (without.length === current.length && this._maxDatesReached(current.length))
        return;

      const next = without.length === current.length ? [...current, date] : without;

      this._setValue(next.length ? next : null);

      return;
    }

    if (mode === "range") {
      const [start, end] = this._range(this.value());

      if (start && !end && compareDays(day, start) >= 0) {
        this._setValue([start, date]);
        this._closeAfterSelect();
      } else {
        this._setValue([date, null]);
      }

      return;
    }

    this._setValue(date);
    this._closeAfterSelect();
  }

  /** Closes the popup after a completed selection unless the time picker is shown (the user still needs the spinners). */
  private _closeAfterSelect(): void {
    if (this.hideOnDateTimeSelect() && !this.showsTime())
      this._closeAndFocusInput();
  }

  private _applyTime(time: TimeParts): void {
    if (this.isDisabled())
      return;

    const anchor = this._timeAnchor();
    const mode = this.selectionMode();

    if (!anchor) {
      const draft = withTime(this.timeOnly() ? new Date() : this.focusedDate(), time);

      this._timeDraft.set(draft);

      // Without a date the spinners still produce a value in single mode (today + time).
      if (mode === "single" && !isDateDisabled(draft, this.constraints()))
        this._setValue(draft);

      return;
    }

    const updated = withTime(anchor, time);

    if (mode === "multiple") {
      this._setValue([...this.selectedDates().slice(0, -1), updated]);
    } else if (mode === "range") {
      const [start, end] = this._range(this.value());

      this._setValue(end ? [start, updated] : [updated, null]);
    } else {
      this._setValue(updated);
    }
  }

  private _setValue(value: DatePickerValue): void {
    this.updateValue(value);
    this.selectionChange.emit(value);

    if (document.activeElement !== this._input()?.nativeElement)
      this.inputText.set(null);
  }

  private _resetInputText(): void {
    if (this.keepInvalid() && this.inputText() !== null && !this.hasValue() && this.inputText()?.trim() !== "")
      return;

    this.inputText.set(null);
  }

  private _maxDatesReached(count: number): boolean {
    const max = this.maxDateCount();

    return this.selectionMode() === "multiple" && max !== null && count >= max;
  }

  private _nextEnabledDay(from: Date, step: number): Date | null {
    const constraints = this.constraints();
    let next = addDays(from, step);

    for (let i = 0; i < MAX_KEYBOARD_SKIP; i++) {
      if (!isDateDisabled(next, constraints))
        return next;

      next = addDays(next, step);
    }

    return null;
  }

  private _fromModel(value: DatePickerValue | DatePickerStringValue): DatePickerValue {
    if (value === null || value instanceof Date)
      return value;

    if (typeof value === "string")
      return parseIsoDate(value);

    const entries: (Date | string | null)[] = value;
    const dates = entries.map((entry) => (entry instanceof Date ? entry : entry === null ? null : parseIsoDate(entry)));

    if (this.selectionMode() === "range")
      return [dates[0] ?? null, dates[1] ?? null];

    return dates.filter((date): date is Date => date instanceof Date);
  }

  private _focusDate(date: Date, granularity: "month" | "year" = "month"): void {
    this.focusedDate.set(startOfDay(date));
    const visible = granularity === "month" ? this._isMonthDisplayed(date) : date.getFullYear() === this.viewDate().getFullYear();

    if (!visible || (this.currentView() === "year" && Math.floor(date.getFullYear() / 10) * 10 !== this.decadeStart())) {
      this._setViewDate(startOfMonth(date), granularity);
    }

    this._focusActiveCell();
  }

  private _isMonthDisplayed(date: Date): boolean {
    const first = this.viewDate();
    const last = addMonths(first, Math.max(1, this.numberOfMonths()));

    return date >= first && date < last;
  }

  private _setViewDate(date: Date, emit: "month" | "year"): void {
    const previous = this.viewDate();
    const next = startOfMonth(date);

    this.viewDate.set(next);

    const yearChanged = previous.getFullYear() !== next.getFullYear();
    const monthChanged = yearChanged || previous.getMonth() !== next.getMonth();
    const event: DatePickerMonthChangeEvent = { month: next.getMonth() + 1, year: next.getFullYear() };

    if (emit === "month" && monthChanged)
      this.monthChange.emit(event);

    if (yearChanged)
      this.yearChange.emit(event);
  }

  private _focusActiveCell(): void {
    afterNextRender(
      () => {
        const panel = this._panel()?.nativeElement;

        panel?.querySelector<HTMLElement>('.cube-date-picker__cell-button[tabindex="0"], .cube-date-picker__time-unit')?.focus();
      },
      { injector: this._injector },
    );
  }

  private _closeAndFocusInput(silent = false): void {
    if (this.inline())
      return;

    if (silent) {
      this._closeSilently();
    } else {
      this.close();
    }

    const inputElement = this._input()?.nativeElement;

    if (inputElement && document.activeElement !== inputElement) {
      this._suppressOpenOnFocus = true;
      inputElement.focus();
    }
  }

  private _closeSilently(): void {
    this._silentClose = true;
    this.close();
    this._silentClose = false;
  }

  /** Untracked: a pick changes the value and the limits may change at any time, and neither may scroll the calendar away from the user. */
  private _openingDate(): Date {
    return untracked(() => this._timeAnchor() ?? clampDate(startOfDay(this.defaultDate() ?? new Date()), this.constraints()));
  }

  private _resetView(): void {
    const anchor = this._openingDate();

    this.focusedDate.set(startOfDay(anchor));
    this.viewDate.set(startOfMonth(anchor));
    this.currentView.set(this.view());
  }

  /** Overlay close callback (outside click, scroll, Escape, selection, disabled ...). Only a close the user caused counts as leaving the control. */
  private _onClosed(): void {
    this._resetInputText();
    this.openedChange.emit(false);

    if (!this._silentClose)
      this.markTouched();
  }

  /** The date whose time the spinners edit: the single value, the last of multiple, or the range end (start while incomplete). */
  private _timeAnchor(): Date | null {
    const dates = this.selectedDates();

    return dates.length ? dates[dates.length - 1] : null;
  }

  private _selectedDates(value: DatePickerValue): Date[] {
    if (value === null)
      return [];

    if (value instanceof Date)
      return [value];

    // Widen the `Date[] | [Date | null, Date | null]` union to one array type so the type-guard overload of filter() applies.
    const entries: (Date | null)[] = value;

    return entries.filter((date): date is Date => date instanceof Date);
  }

  private _range(value: DatePickerValue): DatePickerRange {
    return Array.isArray(value) && this.selectionMode() === "range" ? [value[0] ?? null, value[1] ?? null] : [null, null];
  }

  private _formatValue(value: DatePickerValue): string {
    if (value === null)
      return "";

    if (value instanceof Date)
      return this._formatDate(value);

    if (this.selectionMode() === "range") {
      const [start, end] = this._range(value);

      if (!start)
        return "";

      return end ? `${this._formatDate(start)}${this.rangeSeparator()}${this._formatDate(end)}` : this._formatDate(start);
    }

    return this._selectedDates(value)
      .map((date) => this._formatDate(date))
      .join(this.multipleSeparator());
  }

  private _formatDate(date: Date): string {
    const time = this.showsTime() ? formatTime(getTimeParts(date), this.hourFormat(), this.showSeconds()) : "";

    if (this.timeOnly())
      return time;

    const day = formatDate(date, this.effectiveFormat(), this.names());

    return time ? `${day} ${time}` : day;
  }

  private _parseText(text: string): { ok: true; value: DatePickerValue } | { ok: false } {
    const mode = this.selectionMode();
    const parts =
      mode === "multiple" ? splitBySeparator(text, this.multipleSeparator()) : mode === "range" ? splitBySeparator(text, this.rangeSeparator()) : [text];
    const dates: Date[] = [];

    for (const part of parts) {
      const date = this._parseDate(part);

      if (!date)
        return { ok: false };

      dates.push(date);
    }

    if (mode === "multiple") {
      const max = this.maxDateCount();

      return max !== null && dates.length > max ? { ok: false } : { ok: true, value: dates };
    }

    if (mode === "range") {
      if (dates.length > 2 || (dates.length === 2 && compareDays(dates[1], dates[0]) < 0))
        return { ok: false };

      return { ok: true, value: [dates[0], dates[1] ?? null] };
    }

    return { ok: true, value: dates[0] };
  }

  private _parseDate(text: string): Date | null {
    const trimmed = text.trim();

    if (this.timeOnly()) {
      const time = parseTime(trimmed, this.hourFormat());

      return time ? withTime(this._timeAnchor() ?? new Date(), time) : null;
    }

    let dayText = trimmed;
    let time: TimeParts | null = null;

    if (this.showsTime()) {
      const match = TIME_SUFFIX.exec(trimmed);

      if (!match)
        return null;

      time = parseTime(match[1], this.hourFormat());

      if (!time)
        return null;

      dayText = trimmed.slice(0, match.index);
    }

    const parsed = parseDate(dayText, this.effectiveFormat(), this.names());
    const date = parsed === null ? null : this._firstEnabledDay(parsed);

    if (date === null)
      return null;

    return time ? withTime(date, time) : date;
  }

  private _buildMonths(): MonthView[] {
    const names = this.names();
    const constraints = this.constraints();
    const selected = this.selectedDates();
    const [rangeStart, rangeEnd] = this._range(this.value());
    const focused = this.focusedDate();
    const today = new Date();
    const showOtherMonths = this.showOtherMonths();
    const selectOtherMonths = this.selectOtherMonths();
    const firstDayOfWeek = this.firstDayOfWeek();
    const count = Math.max(1, this.numberOfMonths());
    const maxReached = this._maxDatesReached(selected.length);

    return Array.from({ length: count }, (_, offset) => {
      const monthDate = addMonths(this.viewDate(), offset);
      const year = monthDate.getFullYear();
      const month = monthDate.getMonth();
      const weeks = getMonthGrid(year, month, firstDayOfWeek).map((week): WeekRow => ({
        // The ISO week is keyed on the Thursday so a row that straddles a year boundary gets the right number.
        number: getWeekNumber(week[(4 - firstDayOfWeek + 7) % 7]),
        days: week.map((date): DayCell => {
          const otherMonth = date.getMonth() !== month;
          const isSelected = selected.some((d) => isSameDay(d, date));

          return {
            date,
            day: date.getDate(),
            ariaLabel: `${names.dayNames[date.getDay()]}, ${names.monthNames[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()}`,
            otherMonth,
            visible: !otherMonth || showOtherMonths,
            disabled: (otherMonth && !selectOtherMonths) || isDateDisabled(date, constraints) || (maxReached && !isSelected),
            today: isSameDay(date, today),
            selected: isSelected,
            inRange: !!rangeStart && !!rangeEnd && compareDays(date, rangeStart) > 0 && compareDays(date, rangeEnd) < 0,
            focused: !otherMonth && isSameDay(date, focused),
          };
        }),
      }));

      return { year, month, monthName: names.monthNames[month], weeks };
    });
  }

  private _buildMonthCells(): PickerCell[] {
    const year = this.viewDate().getFullYear();
    const focused = this.focusedDate();
    const selected = this.selectedDates();
    const { minDate, maxDate } = this.constraints();

    return this.names().monthNamesShort.map((label, month) => ({
      value: month,
      label,
      disabled:
        (!!minDate && compareDays(new Date(year, month, daysInMonth(year, month)), minDate) < 0) ||
        (!!maxDate && compareDays(new Date(year, month, 1), maxDate) > 0),
      selected: selected.some((date) => date.getFullYear() === year && date.getMonth() === month),
      focused: focused.getFullYear() === year && focused.getMonth() === month,
    }));
  }

  private _buildYearCells(): PickerCell[] {
    const start = this.decadeStart();
    const focused = this.focusedDate();
    const selected = this.selectedDates();
    const { minDate, maxDate } = this.constraints();
    const bounds = this.yearBounds();

    return Array.from({ length: 10 }, (_, i) => {
      const year = start + i;

      return {
        value: year,
        label: String(year),
        disabled:
          (!!minDate && year < minDate.getFullYear()) || (!!maxDate && year > maxDate.getFullYear()) || (!!bounds && (year < bounds[0] || year > bounds[1])),
        selected: selected.some((date) => date.getFullYear() === year),
        focused: focused.getFullYear() === year,
      };
    });
  }
}
