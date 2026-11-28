import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FormControl, ReactiveFormsModule, Validators } from "@angular/forms";
import { By } from "@angular/platform-browser";
import { DatePickerDateTemplateDirective, DatePickerFooterTemplateDirective, DatePickerHeaderTemplateDirective } from "./date-picker-templates.directive";
import { LocaleService } from "../../services/locale.service";
import { DatePickerComponent } from "./date-picker.component";
import { DatePickerHourFormat, DatePickerSelectionMode, DatePickerValue, DatePickerView, startOfDay } from "./date-picker.helpers";
import { DatePickerDataType, DatePickerMonthChangeEvent, DatePickerStringValue } from "./date-picker.types";

@Component({
  imports: [DatePickerComponent, ReactiveFormsModule],
  template: `<cube-date-picker
    label="Date"
    placeholder="Pick a date"
    [formControl]="control"
    [selectionMode]="selectionMode()"
    [dateFormat]="dateFormat()"
    [view]="view()"
    [inline]="inline()"
    [showTime]="showTime()"
    [timeOnly]="timeOnly()"
    [hourFormat]="hourFormat()"
    [showSeconds]="showSeconds()"
    [stepMinute]="stepMinute()"
    [showButtonBar]="showButtonBar()"
    [showIcon]="showIcon()"
    [clearable]="clearable()"
    [readonlyInput]="readonlyInput()"
    [minDate]="minDate()"
    [maxDate]="maxDate()"
    [disabledDates]="disabledDates()"
    [disabledDays]="disabledDays()"
    [numberOfMonths]="numberOfMonths()"
    [selectOtherMonths]="selectOtherMonths()"
    [firstDayOfWeek]="firstDayOfWeek()"
    [locale]="locale()"
    [showOnFocus]="showOnFocus()"
    [hideOnDateTimeSelect]="hideOnDateTimeSelect()"
    [showWeek]="showWeek()"
    [dataType]="dataType()"
    [defaultDate]="defaultDate()"
    [keepInvalid]="keepInvalid()"
    [maxDateCount]="maxDateCount()"
    [yearRange]="yearRange()"
    [iconAriaLabel]="iconAriaLabel()"
    (selectionChange)="lastSelection = $event"
    (openedChange)="opened.push($event)"
    (monthChange)="monthChanges.push($event)"
    (yearChange)="yearChanges.push($event)"
    (todayClick)="todayClicks.push($event)"
    (clearClick)="clearClicks = clearClicks + 1"
    (inputChange)="inputChanges.push($event)" />`,
})
class HostComponent {
  public readonly showOnFocus = signal(true);
  public readonly hideOnDateTimeSelect = signal(true);
  public readonly showWeek = signal(false);
  public readonly dataType = signal<DatePickerDataType>("date");
  public readonly defaultDate = signal<Date | null>(null);
  public readonly keepInvalid = signal(false);
  public readonly maxDateCount = signal<number | null>(null);
  public readonly yearRange = signal<string | null>(null);
  public readonly iconAriaLabel = signal("");
  public readonly todayClicks: Date[] = [];
  public clearClicks = 0;
  public readonly inputChanges: string[] = [];
  public readonly selectionMode = signal<DatePickerSelectionMode>("single");
  public readonly dateFormat = signal<string | null>(null);
  public readonly view = signal<DatePickerView>("date");
  public readonly inline = signal(false);
  public readonly showTime = signal(false);
  public readonly timeOnly = signal(false);
  public readonly hourFormat = signal<DatePickerHourFormat>("24");
  public readonly showSeconds = signal(false);
  public readonly stepMinute = signal(1);
  public readonly showButtonBar = signal(false);
  public readonly showIcon = signal(false);
  public readonly clearable = signal(false);
  public readonly readonlyInput = signal(false);
  public readonly minDate = signal<Date | null>(null);
  public readonly maxDate = signal<Date | null>(null);
  public readonly disabledDates = signal<Date[]>([]);
  public readonly disabledDays = signal<number[]>([]);
  public readonly numberOfMonths = signal(1);
  public readonly selectOtherMonths = signal(false);
  public readonly firstDayOfWeek = signal(0);
  public readonly locale = signal<string | null>("en-US");
  public readonly control = new FormControl<DatePickerValue | DatePickerStringValue>(null, { validators: [Validators.required] });
  public lastSelection: DatePickerValue | undefined;
  public readonly opened: boolean[] = [];
  public readonly monthChanges: DatePickerMonthChangeEvent[] = [];
  public readonly yearChanges: DatePickerMonthChangeEvent[] = [];
}

@Component({
  imports: [DatePickerComponent, DatePickerDateTemplateDirective, DatePickerHeaderTemplateDirective, DatePickerFooterTemplateDirective, ReactiveFormsModule],
  template: `<cube-date-picker label="Inline" [inline]="true" [formControl]="control">
    <ng-template cubeDatePickerHeader let-dates
      ><span class="custom-header">{{ dates.length }} selected</span></ng-template
    >
    <ng-template cubeDatePickerDate let-day let-date="date">
      <span class="custom-day" [class.custom-day--weekend]="date.getDay() === 0 || date.getDay() === 6">[{{ day.day }}]</span>
    </ng-template>
    <ng-template cubeDatePickerFooter><span class="custom-footer">Footer</span></ng-template>
  </cube-date-picker>`,
})
class TemplateHostComponent {
  public readonly control = new FormControl<DatePickerValue>(new Date(2026, 2, 10));
}

@Component({
  imports: [DatePickerComponent],
  template: `<cube-date-picker inputId="due" ariaLabel="Due date" ariaLabelledBy="due-label" [disabled]="disabled()" (openedChange)="opened.push($event)" />
    <button type="button" id="after">After</button>`,
})
class DisabledHostComponent {
  public readonly disabled = signal(false);
  public readonly opened: boolean[] = [];
}

describe("DatePickerComponent", () => {
  const march10 = new Date(2026, 2, 10);
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let input: HTMLInputElement;

  const root = (): HTMLElement => fixture.nativeElement;
  const picker = (): HTMLElement => root().querySelector(".cube-date-picker")!;
  const panel = (): HTMLElement | null => root().querySelector(".cube-date-picker__panel");
  /** Header text of a month, e.g. "March 2026" (the month and year buttons are separate elements). */
  const titleOf = (container: ParentNode): string =>
    Array.from(container.querySelector(".cube-date-picker__title")?.children ?? [])
      .map((child) => child.textContent?.trim())
      .join(" ");
  const title = (): string => titleOf(root());
  const cellButtons = (): HTMLButtonElement[] => Array.from(root().querySelectorAll(".cube-date-picker__cell-button"));
  /** Day button of the displayed month (other-month days excluded). */
  const dayButton = (day: number, monthIndex = 0): HTMLButtonElement => {
    const month = root().querySelectorAll(".cube-date-picker__month")[monthIndex];
    const buttons = Array.from(
      month.querySelectorAll<HTMLButtonElement>(".cube-date-picker__cell:not(.cube-date-picker__cell--other-month) .cube-date-picker__cell-button"),
    );

    return buttons.find((button) => button.textContent?.trim() === String(day))!;
  };
  const focusedCell = (): HTMLButtonElement | null => root().querySelector('.cube-date-picker__cell-button[tabindex="0"]');
  const timeUnit = (label: string): HTMLElement => root().querySelector(`.cube-date-picker__time-unit[aria-label="${label}"]`)!;
  const timeButton = (label: string): HTMLButtonElement => root().querySelector(`.cube-date-picker__time-button[aria-label="${label}"]`)!;
  const keydown = (target: Element, key: string, init: KeyboardEventInit = {}): void => {
    target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }));
  };
  const gridKey = async (key: string, init: KeyboardEventInit = {}): Promise<void> => {
    keydown(focusedCell()!, key, init);
    await fixture.whenStable();
  };
  const type = async (text: string): Promise<void> => {
    input.focus();
    input.value = text;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await fixture.whenStable();
  };
  const open = async (): Promise<void> => {
    input.click();
    await fixture.whenStable();
  };
  const focusedLabel = (): string | undefined => focusedCell()?.textContent?.trim();
  const headerText = (): string | undefined => root().querySelector(".cube-date-picker__title")?.textContent?.trim();
  const monthGrid = (): HTMLElement | null => root().querySelector(".cube-date-picker__grid--months");
  const yearGrid = (): HTMLElement | null => root().querySelector(".cube-date-picker__grid--years");
  const navButtons = (): HTMLButtonElement[] => Array.from(root().querySelectorAll(".cube-date-picker__nav"));
  const openView = async (view: "month" | "year", date = march10): Promise<void> => {
    host.control.setValue(date);
    await open();
    root().querySelector<HTMLButtonElement>(`.cube-date-picker__title-button[aria-label="Choose ${view}"]`)!.click();
    await fixture.whenStable();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
    input = root().querySelector(".cube-date-picker__input")!;
  });

  describe("[label]", () => {
    it("by default: links the label to the input", () => {
      const label: HTMLLabelElement = root().querySelector(".cube-date-picker__label")!;

      expect(label.textContent).toBe("Date");
      expect(label.htmlFor).toBe(input.id);
    });
  });

  describe("[placeholder]", () => {
    it("no value: shows it in the empty input", () => {
      expect(input.placeholder).toBe("Pick a date");
      expect(input.value).toBe("");
    });
  });

  describe("[dateFormat]", () => {
    beforeEach(async () => {
      host.dateFormat.set("DD, d MM yy");
      await fixture.whenStable();
    });

    it("value set from outside: formats it for the input", async () => {
      host.control.setValue(march10);
      await fixture.whenStable();
      expect(input.value).toBe("Tuesday, 10 March 2026");
    });

    it("typed text: parses it with the format", async () => {
      await type("friday, 13 march 2026");
      expect(host.control.value).toEqual(new Date(2026, 2, 13));
    });
  });

  describe("[clearable]", () => {
    beforeEach(async () => {
      host.clearable.set(true);
      host.control.setValue(march10);
      await fixture.whenStable();
    });

    it("press on the clear button: keeps the focus in the input", () => {
      const clear: HTMLButtonElement = root().querySelector(".cube-date-picker__clear")!;
      // The press is cancelled so the input keeps focus; clearing is not a "touch".
      const press = new Event("pointerdown", { bubbles: true, cancelable: true });

      clear.dispatchEvent(press);
      expect(press.defaultPrevented).toBe(true);
    });

    it("click on the clear button: clears the value as a reported, untouched change", async () => {
      root().querySelector<HTMLButtonElement>(".cube-date-picker__clear")!.click();
      await fixture.whenStable();

      expect(host.control.value).toBeNull();
      expect(host.lastSelection).toBeNull();
      expect(root().querySelector(".cube-date-picker__clear")).toBeNull();
      expect(host.control.touched).toBe(false);
      expect(host.clearClicks).toBe(1);
    });

    it("click on the clear button with an open panel: closes it without touching the control", async () => {
      await open();

      root().querySelector<HTMLButtonElement>(".cube-date-picker__clear")!.click();
      await fixture.whenStable();

      expect(host.control.value).toBeNull();
      expect(panel()).toBeNull();
      expect(host.control.touched).toBe(false);
    });
  });

  describe("[showOnFocus]", () => {
    beforeEach(async () => {
      host.showOnFocus.set(false);
      await fixture.whenStable();
    });

    it("off: keeps the panel closed on focus and click", async () => {
      input.dispatchEvent(new Event("focus"));
      input.click();
      await fixture.whenStable();
      expect(panel()).toBeNull();
    });

    it("off: still opens on ArrowDown", async () => {
      keydown(input, "ArrowDown");
      await fixture.whenStable();
      expect(panel()).not.toBeNull();
    });
  });

  describe("[hideOnDateTimeSelect]", () => {
    it("off: keeps the panel open after a picked day", async () => {
      host.hideOnDateTimeSelect.set(false);
      host.control.setValue(march10);
      await open();

      dayButton(21).click();
      await fixture.whenStable();
      expect(host.control.value).toEqual(new Date(2026, 2, 21));
      expect(panel()).not.toBeNull();
    });
  });

  describe("[keepInvalid]", () => {
    beforeEach(async () => {
      host.keepInvalid.set(true);
      host.control.setValue(march10);
      await fixture.whenStable();
    });

    it("unparsable text: keeps it in the input after blur", async () => {
      await type("garbage");
      expect(host.control.value).toBeNull();
      input.dispatchEvent(new FocusEvent("blur"));
      await fixture.whenStable();
      expect(input.value).toBe("garbage");
    });

    it("valid text: follows the value after blur", async () => {
      // Valid text and an empty field still follow the value.
      await type("03/08/2026");
      input.dispatchEvent(new FocusEvent("blur"));
      await fixture.whenStable();
      expect(input.value).toBe("03/08/2026");
    });

    it("blank text: empties the input after blur", async () => {
      await type("   ");
      input.dispatchEvent(new FocusEvent("blur"));
      await fixture.whenStable();
      expect(host.control.value).toBeNull();
      expect(input.value).toBe("");
    });
  });

  describe("[iconAriaLabel]", () => {
    const icon = (): HTMLButtonElement => root().querySelector(".cube-date-picker__icon-button")!;

    beforeEach(async () => {
      host.showIcon.set(true);
      await fixture.whenStable();
    });

    it("by default: falls back to a generic label", () => {
      expect(icon().getAttribute("aria-label")).toBe("Choose date");
    });

    it("set: labels the icon button", async () => {
      host.iconAriaLabel.set("Open the calendar");
      await fixture.whenStable();
      expect(icon().getAttribute("aria-label")).toBe("Open the calendar");
    });
  });

  describe("[defaultDate]", () => {
    it("no value: opens on it without selecting it", async () => {
      host.defaultDate.set(new Date(2031, 7, 1));
      await fixture.whenStable();
      await open();
      expect(title()).toBe("August 2031");
      expect(focusedCell()?.textContent?.trim()).toBe("1");
      expect(host.control.value).toBeNull();
    });
  });

  describe("[showIcon]", () => {
    it("click on the icon button: toggles the panel", async () => {
      host.showIcon.set(true);
      await fixture.whenStable();

      const icon: HTMLButtonElement = root().querySelector(".cube-date-picker__icon-button")!;

      icon.click();
      await fixture.whenStable();
      expect(panel()).not.toBeNull();

      icon.click();
      await fixture.whenStable();
      expect(panel()).toBeNull();
    });
  });

  describe("[dataType]", () => {
    beforeEach(() => {
      host.dataType.set("string");
    });

    it("ISO date from outside: formats it for the input", async () => {
      host.control.setValue("2026-03-10");
      await fixture.whenStable();
      expect(input.value).toBe("03/10/2026");
    });

    it("day picked: writes a local ISO date while (selectionChange) still emits a Date", async () => {
      host.control.setValue("2026-03-10");
      await fixture.whenStable();

      await open();
      dayButton(21).click();
      await fixture.whenStable();
      expect(host.control.value).toBe("2026-03-21");
      expect(host.lastSelection).toEqual(new Date(2026, 2, 21));
    });

    it("ISO date-time from outside with a time picker: formats it for the input", async () => {
      host.showTime.set(true);
      host.control.setValue("2026-03-10T09:30:00");
      await fixture.whenStable();
      expect(input.value).toBe("03/10/2026 09:30");
    });

    it("typed date and time with a time picker: writes a local ISO date-time", async () => {
      host.showTime.set(true);
      host.control.setValue("2026-03-10T09:30:00");
      await fixture.whenStable();
      await type("03/10/2026 10:15");
      expect(host.control.value).toBe("2026-03-10T10:15:00");
    });
  });

  describe("[readonlyInput]", () => {
    it("set: makes the input read-only", async () => {
      host.readonlyInput.set(true);
      await fixture.whenStable();
      expect(input.readOnly).toBe(true);
    });

    it("set with clearable, Delete on the input: clears the value", async () => {
      host.readonlyInput.set(true);
      host.clearable.set(true);
      host.control.setValue(march10);
      await fixture.whenStable();

      keydown(input, "Delete");
      await fixture.whenStable();

      expect(host.control.value).toBeNull();
    });

    it("not set, Backspace on the input: leaves the key to the text", async () => {
      host.clearable.set(true);
      host.control.setValue(march10);
      await fixture.whenStable();

      keydown(input, "Backspace");
      await fixture.whenStable();

      expect(host.control.value).toEqual(march10);
    });
  });

  describe("[inputId], [ariaLabel], [ariaLabelledBy]", () => {
    it("set: reach the text field", async () => {
      const named = TestBed.createComponent(DisabledHostComponent);

      await named.whenStable();
      const field: HTMLInputElement = named.nativeElement.querySelector(".cube-date-picker__input");

      expect(field.id).toBe("due");
      expect(field.getAttribute("aria-label")).toBe("Due date");
      expect(field.getAttribute("aria-labelledby")).toBe("due-label");
    });

    it("by default: generate an id and leave the names off", () => {
      expect(input.id).toMatch(/^cube-date-picker-\d+-input$/);
      expect(input.hasAttribute("aria-label")).toBe(false);
      expect(input.hasAttribute("aria-labelledby")).toBe(false);
    });
  });

  describe("focusout", () => {
    it("from the panel to an element outside the component: closes the panel and marks the control touched", async () => {
      const outside = document.createElement("button");

      document.body.append(outside);
      await open();
      focusedCell()!.dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: outside }));
      await fixture.whenStable();
      outside.remove();

      expect(panel()).toBeNull();
      expect(host.control.touched).toBe(true);
    });

    it("from the panel to another part of the component: keeps the panel open", async () => {
      await open();
      focusedCell()!.dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: input }));
      await fixture.whenStable();

      expect(panel()).not.toBeNull();
    });

    it("from the panel to nothing, as a press on a part without focus does: keeps the panel open", async () => {
      await open();
      focusedCell()!.dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: null }));
      await fixture.whenStable();

      expect(panel()).not.toBeNull();
    });
  });

  describe('[selectionMode]="multiple"', () => {
    beforeEach(async () => {
      host.selectionMode.set("multiple");
      await fixture.whenStable();
    });

    it("value set from outside: formats it for the input", async () => {
      host.control.setValue([march10]);
      await fixture.whenStable();
      expect(input.value).toBe("03/10/2026");
    });

    it("unselected day picked: adds it with the panel left open", async () => {
      host.control.setValue([march10]);
      await open();
      dayButton(12).click();
      await fixture.whenStable();
      expect(host.control.value).toEqual([march10, new Date(2026, 2, 12)]);
      expect(panel()).not.toBeNull();
      expect(input.value).toBe("03/10/2026, 03/12/2026");
    });

    it("selected day picked: removes it", async () => {
      host.control.setValue([march10, new Date(2026, 2, 12)]);
      await open();
      dayButton(10).click();
      await fixture.whenStable();
      expect(host.control.value).toEqual([new Date(2026, 2, 12)]);
    });

    it("last selected day picked: clears the value", async () => {
      host.control.setValue([new Date(2026, 2, 12)]);
      await open();
      dayButton(12).click();
      await fixture.whenStable();
      expect(host.control.value).toBeNull();
    });

    it("typed list: parses every date", async () => {
      await type("03/01/2026, 03/02/2026");
      expect(host.control.value).toEqual([new Date(2026, 2, 1), new Date(2026, 2, 2)]);
    });

    it("typed list with an invalid entry: clears the value", async () => {
      await type("03/01/2026, 03/02/2026");
      await type("03/01/2026, nope");
      expect(host.control.value).toBeNull();
    });

    it("dataType string: reads ISO strings", async () => {
      host.dataType.set("string");
      host.control.setValue(["2026-03-10", "2026-03-12"]);
      await fixture.whenStable();
      expect(input.value).toBe("03/10/2026, 03/12/2026");
    });

    it("dataType string: writes ISO strings", async () => {
      host.dataType.set("string");
      host.control.setValue(["2026-03-10", "2026-03-12"]);
      await fixture.whenStable();

      await open();
      dayButton(14).click();
      await fixture.whenStable();
      expect(host.control.value).toEqual(["2026-03-10", "2026-03-12", "2026-03-14"]);
    });
  });

  describe("[maxDateCount]", () => {
    beforeEach(async () => {
      host.selectionMode.set("multiple");
      await fixture.whenStable();
      host.maxDateCount.set(2);
      host.control.setValue([march10, new Date(2026, 2, 12)]);
      await open();
    });

    it("limit reached: disables the unselected days", () => {
      expect(dayButton(14).closest("td")?.getAttribute("aria-disabled")).toBe("true");
      expect(dayButton(12).closest("td")?.getAttribute("aria-disabled")).toBeNull();
    });

    it("limit reached: ignores a click on an unselected day", async () => {
      dayButton(14).click();
      await fixture.whenStable();
      expect(host.control.value).toEqual([march10, new Date(2026, 2, 12)]);
    });

    it("day deselected: enables the other days again", async () => {
      // Deselecting frees a slot again.
      dayButton(12).click();
      await fixture.whenStable();
      expect(dayButton(14).closest("td")?.getAttribute("aria-disabled")).toBeNull();
    });

    it("typed list over the limit: clears the value", async () => {
      await type("03/01/2026, 03/02/2026, 03/03/2026");
      expect(host.control.value).toBeNull();
    });
  });

  describe('[selectionMode]="range"', () => {
    beforeEach(async () => {
      host.selectionMode.set("range");
      await fixture.whenStable();
    });

    it("end day picked: completes the range and closes the panel", async () => {
      host.control.setValue([march10, null]);
      await fixture.whenStable();
      expect(input.value).toBe("03/10/2026");

      await open();
      dayButton(14).click();
      await fixture.whenStable();

      expect(host.control.value).toEqual([march10, new Date(2026, 2, 14)]);
      expect(input.value).toBe("03/10/2026 - 03/14/2026");
      expect(panel()).toBeNull();
    });

    it("complete range: marks the days in between", async () => {
      host.control.setValue([march10, new Date(2026, 2, 14)]);
      await open();
      expect(dayButton(12).closest("td")?.classList).toContain("cube-date-picker__cell--in-range");
      expect(dayButton(10).closest("td")?.classList).toContain("cube-date-picker__cell--selected");
      expect(dayButton(14).closest("td")?.classList).toContain("cube-date-picker__cell--selected");
    });

    it("day picked after a complete range: starts a new one", async () => {
      host.control.setValue([march10, new Date(2026, 2, 14)]);
      await open();

      // The next pick after a complete range starts a new one.
      dayButton(3).click();
      await fixture.whenStable();
      expect(host.control.value).toEqual([new Date(2026, 2, 3), null]);
      expect(panel()).not.toBeNull();
    });

    it("day before an open start: restarts the range", async () => {
      host.control.setValue([march10, null]);
      await open();

      dayButton(3).click();
      await fixture.whenStable();
      expect(host.control.value).toEqual([new Date(2026, 2, 3), null]);
      expect(panel()).not.toBeNull();
    });

    it("start day picked again: accepts it as the end", async () => {
      host.control.setValue([new Date(2026, 2, 3), null]);
      await open();

      dayButton(3).click();
      await fixture.whenStable();
      expect(host.control.value).toEqual([new Date(2026, 2, 3), new Date(2026, 2, 3)]);
      expect(panel()).toBeNull();
    });

    it("typed range: parses both ends", async () => {
      await type("03/05/2026 - 03/09/2026");
      expect(host.control.value).toEqual([new Date(2026, 2, 5), new Date(2026, 2, 9)]);
    });

    it("inverted typed range: clears the value", async () => {
      await type("03/05/2026 - 03/09/2026");
      await type("03/09/2026 - 03/05/2026");
      expect(host.control.value).toBeNull();
    });

    it("typed single date: keeps the range open", async () => {
      await type("03/05/2026");
      expect(host.control.value).toEqual([new Date(2026, 2, 5), null]);
    });

    it("dataType string: reads ISO string tuples", async () => {
      host.dataType.set("string");
      host.control.setValue(["2026-03-10", null]);
      await fixture.whenStable();
      expect(input.value).toBe("03/10/2026");
    });

    it("dataType string: writes ISO string tuples", async () => {
      host.dataType.set("string");
      host.control.setValue(["2026-03-10", null]);
      await fixture.whenStable();

      await open();
      dayButton(14).click();
      await fixture.whenStable();
      expect(host.control.value).toEqual(["2026-03-10", "2026-03-14"]);
    });

    it("format containing the separator: splits on the trimmed separator", async () => {
      host.dateFormat.set("yy-mm-dd");
      await fixture.whenStable();

      await type("2026-03-05 - 2026-03-09");
      expect(host.control.value).toEqual([new Date(2026, 2, 5), new Date(2026, 2, 9)]);
    });
  });

  describe("[minDate]", () => {
    beforeEach(async () => {
      host.minDate.set(new Date(2026, 2, 5));
      await fixture.whenStable();
    });

    it("typed date before it: clears the value", async () => {
      await type("03/05/2026");
      await type("03/04/2026");
      expect(host.control.value).toBeNull();
    });

    it("typed date on it: accepts the date", async () => {
      await type("03/05/2026");
      expect(host.control.value).toEqual(new Date(2026, 2, 5));
    });
  });

  describe("[selectOtherMonths]", () => {
    beforeEach(async () => {
      host.control.setValue(march10);
      await open();
    });

    it("by default: disables the days of other months", () => {
      const otherMonth = (): HTMLButtonElement | null => root().querySelector(".cube-date-picker__cell--other-month .cube-date-picker__cell-button");

      expect(otherMonth()?.closest("td")?.getAttribute("aria-disabled")).toBe("true");
    });

    it("set: selects a day of another month", async () => {
      host.selectOtherMonths.set(true);
      await fixture.whenStable();
      // March 2026 starts on a Sunday, so the trailing cells belong to April.
      const april = cellButtons().find((button) => button.getAttribute("aria-label")?.includes("April"))!;

      april.click();
      await fixture.whenStable();
      expect(host.control.value).toEqual(new Date(2026, 3, 1));
    });
  });

  describe('[view]="month"', () => {
    beforeEach(async () => {
      host.view.set("month");
      host.control.setValue(march10);
      await fixture.whenStable();
    });

    it("value set from outside: formats month and year for the input", () => {
      expect(input.value).toBe("03/2026");
    });

    it("month whose first day is before minDate, picked: writes its first allowed day", async () => {
      host.minDate.set(new Date(2026, 5, 15));
      await fixture.whenStable();
      await open();
      cellButtons()
        .find((button) => button.textContent?.trim() === "Jun")!
        .click();

      await fixture.whenStable();

      expect(host.control.value).toEqual(new Date(2026, 5, 15));
    });

    it("month whose first day is before minDate, typed: writes its first allowed day as well", async () => {
      host.minDate.set(new Date(2026, 5, 15));
      await fixture.whenStable();

      await type("06/2026");

      expect(host.control.value).toEqual(new Date(2026, 5, 15));
    });

    it("month before minDate, typed: is no value", async () => {
      host.minDate.set(new Date(2026, 5, 15));
      await fixture.whenStable();

      await type("05/2026");

      expect(host.control.value).toBeNull();
    });

    it("month picked: writes its first day and closes the panel", async () => {
      await open();
      cellButtons()
        .find((button) => button.textContent?.trim() === "Jun")!
        .click();

      await fixture.whenStable();
      expect(host.control.value).toEqual(new Date(2026, 5, 1));
      expect(panel()).toBeNull();
    });

    it("typed month: writes its first day", async () => {
      await type("11/2027");
      expect(host.control.value).toEqual(new Date(2027, 10, 1));
    });
  });

  describe('[view]="year"', () => {
    beforeEach(async () => {
      host.view.set("year");
      host.control.setValue(march10);
      await fixture.whenStable();
    });

    it("value set from outside: formats the year for the input", () => {
      expect(input.value).toBe("2026");
    });

    it("year picked: writes its first day", async () => {
      await open();
      cellButtons()
        .find((button) => button.textContent?.trim() === "2029")!
        .click();

      await fixture.whenStable();
      expect(host.control.value).toEqual(new Date(2029, 0, 1));
    });
  });

  describe("[yearRange]", () => {
    const disabledYears = (): (string | undefined)[] =>
      Array.from(root().querySelectorAll(".cube-date-picker__cell--disabled .cube-date-picker__cell-button")).map((b) => b.textContent?.trim());

    it.each(["2022:2027", "2027:2022"])("%s: blocks the years outside it", async (yearRange) => {
      host.yearRange.set(yearRange);
      host.control.setValue(march10);
      await open();
      root().querySelector<HTMLButtonElement>('.cube-date-picker__title-button[aria-label="Choose year"]')!.click();
      await fixture.whenStable();

      expect(disabledYears()).toEqual(["2020", "2021", "2028", "2029"]);
      cellButtons()
        .find((button) => button.textContent?.trim() === "2029")!
        .click();

      await fixture.whenStable();
      expect(root().querySelector(".cube-date-picker__grid--years")).not.toBeNull();
    });

    it("malformed: ignores it", async () => {
      host.yearRange.set("2022:2027");
      host.control.setValue(march10);
      await open();
      root().querySelector<HTMLButtonElement>('.cube-date-picker__title-button[aria-label="Choose year"]')!.click();
      await fixture.whenStable();

      host.yearRange.set("20:30");
      await fixture.whenStable();
      expect(disabledYears()).toEqual([]);
    });
  });

  describe("[showTime]", () => {
    beforeEach(async () => {
      host.showTime.set(true);
      await fixture.whenStable();
    });

    it("value set from outside: formats the time for the input", async () => {
      host.control.setValue(new Date(2026, 2, 10, 9, 30));
      await fixture.whenStable();
      expect(input.value).toBe("03/10/2026 09:30");
    });

    it("open panel: shows the time in the spinners", async () => {
      host.control.setValue(new Date(2026, 2, 10, 9, 30));
      await open();
      expect(timeUnit("hours").textContent?.trim()).toBe("09");
      expect(timeUnit("minutes").textContent?.trim()).toBe("30");
    });

    it("spinner buttons: change the time", async () => {
      host.control.setValue(new Date(2026, 2, 10, 9, 30));
      await open();

      timeButton("Increase hours").click();
      timeButton("Decrease minutes").click();
      await fixture.whenStable();
      expect(host.control.value).toEqual(new Date(2026, 2, 10, 10, 29));
      expect(input.value).toBe("03/10/2026 10:29");
    });

    it("day picked: keeps the time with the panel left open", async () => {
      host.control.setValue(new Date(2026, 2, 10, 10, 29));
      await open();

      dayButton(11).click();
      await fixture.whenStable();
      expect(host.control.value).toEqual(new Date(2026, 2, 11, 10, 29));
      expect(panel()).not.toBeNull();
    });

    it("typed date and time: parses them", async () => {
      await type("03/10/2026 08:15");
      expect(host.control.value).toEqual(new Date(2026, 2, 10, 8, 15));
    });

    it("typed date without a time: clears the value", async () => {
      await type("03/10/2026 08:15");
      await type("03/10/2026");
      expect(host.control.value).toBeNull();
    });
  });

  describe("[stepMinute]", () => {
    it("arrow keys on the time units: step by it with wrap-around", async () => {
      host.showTime.set(true);
      host.stepMinute.set(15);
      host.control.setValue(new Date(2026, 2, 10, 23, 50));
      await open();

      keydown(timeUnit("hours"), "ArrowUp");
      keydown(timeUnit("minutes"), "ArrowUp");
      await fixture.whenStable();
      expect(host.control.value).toEqual(new Date(2026, 2, 10, 0, 5));

      keydown(timeUnit("hours"), "ArrowDown");
      keydown(timeUnit("minutes"), "ArrowDown");
      await fixture.whenStable();
      expect(host.control.value).toEqual(new Date(2026, 2, 10, 23, 50));
    });
  });

  describe('[hourFormat]="12"', () => {
    beforeEach(async () => {
      host.showTime.set(true);
      host.hourFormat.set("12");
      host.showSeconds.set(true);
      host.control.setValue(new Date(2026, 2, 10, 14, 5, 9));
      await fixture.whenStable();
    });

    it("value set from outside: formats it with seconds and AM/PM", () => {
      expect(input.value).toBe("03/10/2026 02:05:09 PM");
    });

    it("open panel: shows the 12 hour time in the spinners", async () => {
      await open();
      expect(timeUnit("hours").textContent?.trim()).toBe("02");
      expect(timeUnit("hours").getAttribute("aria-valuenow")).toBe("2");
      expect(timeUnit("AM/PM").textContent?.trim()).toBe("PM");
    });

    it("AM/PM and seconds buttons: change the time", async () => {
      await open();

      timeButton("Toggle AM/PM").click();
      timeButton("Increase seconds").click();
      await fixture.whenStable();
      expect(host.control.value).toEqual(new Date(2026, 2, 10, 2, 5, 10));
    });

    it("typed pm time: parses it to 24 hours", async () => {
      await type("03/10/2026 11:59:59 pm");
      expect(host.control.value).toEqual(new Date(2026, 2, 10, 23, 59, 59));
    });
  });

  describe("[timeOnly]", () => {
    beforeEach(async () => {
      host.timeOnly.set(true);
      host.control.setValue(new Date(2026, 2, 10, 7, 45));
      await fixture.whenStable();
    });

    it("value set from outside: formats only the time for the input", () => {
      expect(input.value).toBe("07:45");
    });

    it("open panel: hides the day grid", async () => {
      await open();
      expect(root().querySelector(".cube-date-picker__grid")).toBeNull();
    });

    it("spinner button: changes the time", async () => {
      await open();
      timeButton("Increase minutes").click();
      await fixture.whenStable();
      expect(host.control.value).toEqual(new Date(2026, 2, 10, 7, 46));
    });

    it("typed time: keeps the date", async () => {
      await type("18:30");
      expect(host.control.value).toEqual(new Date(2026, 2, 10, 18, 30));
    });
  });

  describe("[showButtonBar]", () => {
    beforeEach(async () => {
      host.showButtonBar.set(true);
      host.control.setValue(march10);
      await open();
    });

    it("Today button: selects today with (todayClick) and closes the panel", async () => {
      const [today] = Array.from(root().querySelectorAll<HTMLButtonElement>(".cube-date-picker__bar-button"));

      today.click();
      await fixture.whenStable();
      expect(host.control.value).toEqual(startOfDay(new Date()));
      expect(panel()).toBeNull();
      expect(host.todayClicks).toEqual([startOfDay(new Date())]);
    });

    it("Clear button: clears the value with (clearClick) and closes the panel", async () => {
      const [, clear] = Array.from(root().querySelectorAll<HTMLButtonElement>(".cube-date-picker__bar-button"));

      clear.click();
      await fixture.whenStable();
      expect(host.control.value).toBeNull();
      expect(panel()).toBeNull();
      expect(host.clearClicks).toBe(1);
    });
  });

  describe("[inline]", () => {
    beforeEach(async () => {
      host.inline.set(true);
      await fixture.whenStable();
    });

    it("Escape: leaves the key to the browser, there is nothing to close", () => {
      const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });

      panel()!.dispatchEvent(event);

      expect(event.defaultPrevented).toBe(false);
    });

    it("by default: renders the panel in place of the input", async () => {
      host.control.setValue(march10);
      await fixture.whenStable();

      expect(root().querySelector(".cube-date-picker__input")).toBeNull();
      expect(panel()?.classList).toContain("cube-date-picker__panel--inline");
      expect(title()).toBe("March 2026");
    });

    it("value set from outside: moves the calendar to it", async () => {
      host.control.setValue(new Date(2027, 6, 4));
      await fixture.whenStable();
      expect(title()).toBe("July 2027");
      expect(focusedCell()?.textContent?.trim()).toBe("4");
    });

    it("view changed to month: shows the month grid", async () => {
      host.view.set("month");
      await fixture.whenStable();

      expect(monthGrid()).not.toBeNull();
    });

    it("defaultDate arriving without a value: moves the calendar to it", async () => {
      host.defaultDate.set(new Date(2031, 7, 12));
      await fixture.whenStable();

      expect(title()).toBe("August 2031");
      expect(focusedCell()?.textContent?.trim()).toBe("12");
    });

    it("defaultDate arriving with a value: stays on the value", async () => {
      host.control.setValue(march10);
      await fixture.whenStable();

      host.defaultDate.set(new Date(2031, 7, 12));
      await fixture.whenStable();

      expect(title()).toBe("March 2026");
    });

    it("defaultDate replaced by the same day: keeps the month the user moved to", async () => {
      host.defaultDate.set(new Date(2031, 7, 12));
      await fixture.whenStable();
      navButtons()[1].click();
      await fixture.whenStable();

      host.defaultDate.set(new Date(2031, 7, 12, 9));
      await fixture.whenStable();

      expect(title()).toBe("September 2031");
    });

    it("day picked in the second month: keeps the displayed months", async () => {
      host.numberOfMonths.set(2);
      host.control.setValue(march10);
      await fixture.whenStable();

      dayButton(15, 1).click();
      await fixture.whenStable();

      expect(title()).toBe("March 2026");
    });

    it("day picked: selects it with the panel left open", async () => {
      host.control.setValue(new Date(2027, 6, 4));
      await fixture.whenStable();

      dayButton(20).click();
      await fixture.whenStable();
      expect(host.control.value).toEqual(new Date(2027, 6, 20));
      expect(panel()).not.toBeNull();
    });

    it("label given: labels the panel through the text instead of a dangling for", () => {
      const label = root().querySelector(".cube-date-picker__label")!;

      expect(label.tagName).toBe("SPAN");
      expect(label.hasAttribute("for")).toBe(false);
      expect(panel()?.getAttribute("aria-labelledby")).toBe(label.id);
      expect(panel()?.hasAttribute("aria-label")).toBe(false);
    });

    describe("disabled", () => {
      beforeEach(async () => {
        host.control.setValue(march10);
        host.control.disable();
        await fixture.whenStable();
      });

      it("day clicked: keeps the value and emits nothing", async () => {
        dayButton(20).click();
        await fixture.whenStable();
        expect(host.control.value).toEqual(march10);
        expect(host.lastSelection).toBeUndefined();
      });

      it("Enter on a day: keeps the value and emits nothing", async () => {
        await gridKey("Enter");
        expect(host.control.value).toEqual(march10);
        expect(host.lastSelection).toBeUndefined();
      });

      it("time spinner clicked: keeps the value and emits nothing", async () => {
        host.showTime.set(true);
        await fixture.whenStable();

        timeButton("Increase hours").click();
        await fixture.whenStable();
        expect(host.control.value).toEqual(march10);
        expect(host.lastSelection).toBeUndefined();
      });

      it("Today clicked: keeps the value and emits nothing", async () => {
        host.showButtonBar.set(true);
        await fixture.whenStable();

        root().querySelector<HTMLButtonElement>(".cube-date-picker__bar-button")!.click();
        await fixture.whenStable();
        expect(host.control.value).toEqual(march10);
        expect(host.lastSelection).toBeUndefined();
        expect(host.todayClicks).toEqual([]);
      });
    });
  });

  describe("[numberOfMonths]", () => {
    beforeEach(async () => {
      host.numberOfMonths.set(2);
      host.control.setValue(march10);
      await open();
    });

    it("2: shows two months side by side", () => {
      const months = root().querySelectorAll(".cube-date-picker__month");

      expect(months).toHaveLength(2);
      expect(titleOf(months[1])).toBe("April 2026");
    });

    it("day picked in the second month: selects it", async () => {
      dayButton(15, 1).click();
      await fixture.whenStable();
      expect(host.control.value).toEqual(new Date(2026, 3, 15));
    });
  });

  describe("[firstDayOfWeek]", () => {
    const firstRow = (): string[] =>
      Array.from(root().querySelectorAll(".cube-date-picker__grid tbody tr:first-child .cube-date-picker__cell-button")).map(
        (b) => b.textContent?.trim() ?? "",
      );

    beforeEach(async () => {
      host.control.setValue(march10);
      await open();
    });

    it("by default: starts the week on Sunday", () => {
      // March 1st 2026 is a Sunday: with the default Sunday start it is the first cell of the first row.
      expect(firstRow()).toEqual(["1", "2", "3", "4", "5", "6", "7"]);
      expect(Array.from(root().querySelectorAll(".cube-date-picker__weekday")).map((th) => th.textContent?.trim())).toEqual([
        "Su",
        "Mo",
        "Tu",
        "We",
        "Th",
        "Fr",
        "Sa",
      ]);
    });

    it("1: starts the week on Monday", async () => {
      host.firstDayOfWeek.set(1);
      await fixture.whenStable();
      expect(Array.from(root().querySelectorAll(".cube-date-picker__weekday")).map((th) => th.textContent?.trim())).toEqual([
        "Mo",
        "Tu",
        "We",
        "Th",
        "Fr",
        "Sa",
        "Su",
      ]);

      // Monday start: the row begins with six February days and ends with Sunday March 1st.
      expect(firstRow()).toEqual(["23", "24", "25", "26", "27", "28", "1"]);
      expect(root().querySelector(".cube-date-picker__grid tbody tr:first-child td:last-child")?.classList).not.toContain(
        "cube-date-picker__cell--other-month",
      );
    });

    it("6: starts the week on Saturday", async () => {
      host.firstDayOfWeek.set(6);
      await fixture.whenStable();
      expect(firstRow()).toEqual(["28", "1", "2", "3", "4", "5", "6"]);
    });
  });

  describe("[locale]", () => {
    beforeEach(async () => {
      host.firstDayOfWeek.set(1);
      host.locale.set("de-DE");
      host.control.setValue(march10);
      await open();
    });

    it("de-DE with a Monday start: translates the weekdays and the month title", () => {
      const weekdays = Array.from(root().querySelectorAll(".cube-date-picker__weekday")).map((th) => th.textContent?.trim());

      expect(weekdays).toEqual(["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"]);
      expect(title()).toBe("März 2026");
    });

    it("null with a locale set through LocaleService: takes the names of that locale", async () => {
      TestBed.inject(LocaleService).use("fr-FR");
      host.locale.set(null);
      await fixture.whenStable();

      expect(title()).toBe("mars 2026");
    });

    it("own tag with a locale set through LocaleService: keeps its own", async () => {
      TestBed.inject(LocaleService).use("fr-FR");
      await fixture.whenStable();

      expect(title()).toBe("März 2026");
    });
  });

  describe("[showWeek]", () => {
    const weeks = (): (string | undefined)[] => Array.from(root().querySelectorAll(".cube-date-picker__week-number")).map((td) => td.textContent?.trim());

    beforeEach(async () => {
      host.showWeek.set(true);
      host.firstDayOfWeek.set(1);
      host.control.setValue(march10);
      await open();
    });

    it("Monday start: shows ISO week numbers", () => {
      const header = root().querySelector(".cube-date-picker__week-header");

      expect(header?.textContent?.trim()).toBe("Wk");
      expect(weeks()).toEqual(["9", "10", "11", "12", "13", "14"]);
      expect(root().querySelector(".cube-date-picker__week-number")?.getAttribute("role")).toBe("rowheader");
    });

    it("Sunday start: takes the number from the Thursday of the row", async () => {
      // A Sunday-first row spans two ISO weeks, so its number comes from the row's Thursday, not its first cell.
      host.firstDayOfWeek.set(0);
      await fixture.whenStable();
      expect(weeks()).toEqual(["10", "11", "12", "13", "14", "15"]);
    });
  });

  describe("ng-template", () => {
    let element: HTMLElement;

    beforeEach(async () => {
      await TestBed.resetTestingModule()
        .configureTestingModule({ imports: [TemplateHostComponent] })
        .compileComponents();

      const templateFixture = TestBed.createComponent(TemplateHostComponent);

      await templateFixture.whenStable();
      element = templateFixture.nativeElement;
    });

    it("cubeDatePickerHeader: renders above the calendar with the selected dates", () => {
      expect(element.querySelector(".cube-date-picker__custom-header .custom-header")?.textContent).toBe("1 selected");
    });

    it("cubeDatePickerFooter: renders below the calendar", () => {
      expect(element.querySelector(".cube-date-picker__custom-footer .custom-footer")?.textContent).toBe("Footer");
    });

    it("cubeDatePickerDate: renders every day with its date", () => {
      const days = Array.from(element.querySelectorAll(".custom-day"));

      expect(days.length).toBe(42);
      expect(days.find((day) => day.textContent === "[10]")).toBeDefined();
      // 1 March 2026 is a Sunday.
      expect(days.find((day) => day.textContent === "[1]")?.classList).toContain("custom-day--weekend");
    });
  });

  describe("click", () => {
    // The month block is keyed by month, so its buttons are re-created after every navigation.
    const nav = async (index: 0 | 1): Promise<void> => {
      root().querySelectorAll<HTMLButtonElement>(".cube-date-picker__nav")[index].click();
      await fixture.whenStable();
    };

    it("input: opens the panel on the month of the value", async () => {
      expect(panel()).toBeNull();
      host.control.setValue(march10);
      await open();

      expect(panel()).not.toBeNull();
      expect(input.getAttribute("aria-expanded")).toBe("true");
      expect(title()).toBe("March 2026");
      expect(dayButton(10).closest("td")?.getAttribute("aria-selected")).toBe("true");
    });

    it("input: links aria-controls only while the panel is rendered", async () => {
      expect(input.hasAttribute("aria-controls")).toBe(false);
      await open();
      expect(input.getAttribute("aria-controls")).toBe(panel()!.id);
    });

    it("input near the right viewport edge: aligns the measured panel to the end of the input", async () => {
      const offsetWidth = jest.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(320);

      // jsdom reports a 1024 x 768 window.
      jest.spyOn(input, "getBoundingClientRect").mockReturnValue({ left: 900, right: 1000, top: 100, bottom: 130, width: 100 } as DOMRect);
      await open();
      offsetWidth.mockRestore();

      expect(panel()!.style.left).toBe("");
      expect(panel()!.style.right).toBe("24px");
    });

    it("day: selects it, closes the panel and emits (selectionChange) and both (openedChange) states", async () => {
      host.control.setValue(march10);
      await open();
      expect(host.opened).toEqual([true]);

      dayButton(21).click();
      await fixture.whenStable();

      expect(host.control.value).toEqual(new Date(2026, 2, 21));
      expect(input.value).toBe("03/21/2026");
      expect(panel()).toBeNull();
      expect(host.lastSelection).toEqual(new Date(2026, 2, 21));
      expect(host.opened).toEqual([true, false]);
    });

    it("day blocked by min, max, list or weekday: stays unselectable", async () => {
      host.minDate.set(new Date(2026, 2, 5));
      host.maxDate.set(new Date(2026, 2, 20));
      host.disabledDates.set([new Date(2026, 2, 12)]);
      host.disabledDays.set([0]);
      host.control.setValue(march10);
      await open();

      for (const day of [4, 21, 12, 8]) {
        expect(dayButton(day).closest("td")?.getAttribute("aria-disabled")).toBe("true");
        dayButton(day).click();
        await fixture.whenStable();
        expect(host.control.value).toEqual(march10);
      }

      expect(dayButton(11).closest("td")?.getAttribute("aria-disabled")).toBeNull();
    });

    it("prev and next buttons: move by a month with (monthChange)", async () => {
      host.control.setValue(march10);
      await open();

      await nav(1);
      expect(title()).toBe("April 2026");
      await nav(0);
      await nav(0);
      expect(title()).toBe("February 2026");
      expect(host.monthChanges.map((e) => e.month)).toEqual([4, 3, 2]);
    });

    it("Choose year button: shows the year grid on the decade of the value", async () => {
      await openView("year");
      expect(root().querySelector(".cube-date-picker__title-text")?.textContent).toContain("2020");
      expect(focusedCell()?.textContent?.trim()).toBe("2026");
      expect(yearGrid()?.getAttribute("aria-label")).toBe("Choose year");
      expect(yearGrid()?.getAttribute("role")).toBe("grid");
      expect(monthGrid()).toBeNull();
      expect(navButtons().map((button) => button.getAttribute("aria-label"))).toEqual(["Previous decade", "Next decade"]);
      expect(root().querySelector(".cube-date-picker__title-button")).toBeNull();
      expect(headerText()).toBe("2020 - 2029");
    });

    it("year in the year grid: shows the month grid", async () => {
      await openView("year");

      cellButtons()
        .find((button) => button.textContent?.trim() === "2028")!
        .click();

      await fixture.whenStable();
      expect(root().querySelector(".cube-date-picker__grid--months")).not.toBeNull();
    });

    it("month in the month grid: shows the days of that month", async () => {
      await openView("year");

      cellButtons()
        .find((button) => button.textContent?.trim() === "2028")!
        .click();

      await fixture.whenStable();

      cellButtons()
        .find((button) => button.textContent?.trim() === "Jan")!
        .click();

      await fixture.whenStable();
      expect(title()).toBe("January 2028");
    });

    it("Choose month button: shows the month grid with year navigation", async () => {
      await openView("month");

      expect(monthGrid()?.getAttribute("aria-label")).toBe("Choose month");
      expect(monthGrid()?.getAttribute("role")).toBe("grid");
      expect(monthGrid()?.querySelectorAll('[aria-selected="true"]')).toHaveLength(1);
      expect(focusedLabel()).toBe("Mar");
      expect(yearGrid()).toBeNull();
      expect(navButtons().map((button) => button.getAttribute("aria-label"))).toEqual(["Previous year", "Next year"]);
      expect(root().querySelector(".cube-date-picker__title-text")).toBeNull();
    });

    it("Choose year button on the month grid: moves the focus into the year grid", async () => {
      await openView("month");

      root().querySelector<HTMLButtonElement>('.cube-date-picker__title-button[aria-label="Choose year"]')!.click();
      await fixture.whenStable();
      expect(yearGrid()).not.toBeNull();
      expect(monthGrid()).toBeNull();
      expect(document.activeElement).toBe(focusedCell());
      expect(focusedLabel()).toBe("2026");
    });

    it("prev and next buttons on the month grid: move by a year", async () => {
      await openView("month", new Date(2028, 1, 29));
      navButtons()[1].click();
      await fixture.whenStable();
      expect(headerText()).toBe("2029");
      expect(focusedLabel()).toBe("Feb");

      navButtons()[0].click();
      await fixture.whenStable();
      expect(headerText()).toBe("2028");
    });

    it("prev and next buttons on the year grid: move by a decade", async () => {
      await openView("year", new Date(2028, 1, 29));
      navButtons()[0].click();
      await fixture.whenStable();
      expect(headerText()).toBe("2010 - 2019");
      expect(focusedLabel()).toBe("2018");
      navButtons()[1].click();
      navButtons()[1].click();
      await fixture.whenStable();
      expect(headerText()).toBe("2030 - 2039");
      expect(focusedLabel()).toBe("2038");
    });
  });

  describe("input", () => {
    it("full date: parses it", async () => {
      await type("03/07/2026");
      expect(host.control.value).toEqual(new Date(2026, 2, 7));
    });

    it("two-digit year: parses it", async () => {
      await type("03/07/20");
      expect(host.control.value).toEqual(new Date(2020, 2, 7));
    });

    it("invalid text: clears the value", async () => {
      await type("03/07/2026");
      await type("not a date");
      expect(host.control.value).toBeNull();
      expect(host.lastSelection).toBeNull();
    });

    it("valid text after invalid text: parses it", async () => {
      await type("not a date");
      await type("03/07/2026");
      expect(host.control.value).toEqual(new Date(2026, 2, 7));
    });

    it("empty text: clears the value", async () => {
      await type("03/07/2026");
      await type("");
      expect(host.control.value).toBeNull();
    });

    it("unparsable text: leaves it in the input until blur", async () => {
      host.control.setValue(march10);
      await fixture.whenStable();

      await type("garbage");
      expect(input.value).toBe("garbage");
      expect(host.control.value).toBeNull();
    });
  });

  describe("blur", () => {
    it("unparsable text: re-syncs the input with the value", async () => {
      host.control.setValue(march10);
      await fixture.whenStable();

      await type("garbage");
      input.dispatchEvent(new FocusEvent("blur"));
      await fixture.whenStable();
      expect(input.value).toBe("");
    });

    it("by default: marks the control touched", async () => {
      input.dispatchEvent(new FocusEvent("blur"));
      await fixture.whenStable();
      expect(host.control.touched).toBe(true);
    });
  });

  describe("keydown on the input", () => {
    it("ArrowDown: opens the panel with the focus on the value", async () => {
      host.control.setValue(march10);
      await fixture.whenStable();

      keydown(input, "ArrowDown");
      await fixture.whenStable();
      expect(panel()).not.toBeNull();
      expect(focusedCell()?.textContent?.trim()).toBe("10");
    });

    it("Escape: closes the panel", async () => {
      host.control.setValue(march10);
      await open();

      keydown(input, "Escape");
      await fixture.whenStable();
      expect(panel()).toBeNull();
    });
  });

  describe("keydown on the day grid", () => {
    beforeEach(async () => {
      host.control.setValue(march10);
      await open();
    });

    it("arrows, Home and End: move the roving focus", async () => {
      expect(focusedCell()?.textContent?.trim()).toBe("10");
      await gridKey("ArrowRight");
      expect(focusedCell()?.textContent?.trim()).toBe("11");
      await gridKey("ArrowDown");
      expect(focusedCell()?.textContent?.trim()).toBe("18");
      await gridKey("ArrowLeft");
      expect(focusedCell()?.textContent?.trim()).toBe("17");
      await gridKey("ArrowUp");
      expect(focusedCell()?.textContent?.trim()).toBe("10");
      await gridKey("End");
      expect(focusedCell()?.textContent?.trim()).toBe("31");
      await gridKey("Home");
      expect(focusedCell()?.textContent?.trim()).toBe("1");
      expect(focusedCell()).toBe(document.activeElement);
    });

    it("disabled days in the way: skips them", async () => {
      // Wednesdays (11, 18, 25 March 2026) are disabled; the 12th is blocked individually.
      host.disabledDays.set([3]);
      host.disabledDates.set([new Date(2026, 2, 12)]);
      await fixture.whenStable();

      await gridKey("ArrowRight");
      expect(focusedCell()?.textContent?.trim()).toBe("13");
      await gridKey("ArrowUp");
      expect(focusedCell()?.textContent?.trim()).toBe("6");
      await gridKey("ArrowDown");
      await gridKey("ArrowDown");
      expect(focusedCell()?.textContent?.trim()).toBe("20");
      await gridKey("ArrowLeft");
      await gridKey("ArrowLeft");
      expect(focusedCell()?.textContent?.trim()).toBe("17");
    });

    it("nothing enabled in reach: keeps the focus on a selectable day", async () => {
      await gridKey("ArrowDown");
      host.disabledDays.set([3]);
      host.disabledDates.set([new Date(2026, 2, 12)]);

      // Nothing enabled in reach: the focus stays put.
      host.maxDate.set(new Date(2026, 2, 17));
      await fixture.whenStable();
      await gridKey("ArrowRight");
      expect(focusedCell()?.textContent?.trim()).toBe("17");
      await gridKey("Enter");
      expect(host.control.value).toEqual(new Date(2026, 2, 17));
    });

    it("ArrowLeft on the first day: shows the previous month and emits (monthChange)", async () => {
      await gridKey("Home");
      await gridKey("ArrowLeft");
      expect(title()).toBe("February 2026");
      expect(focusedCell()?.textContent?.trim()).toBe("28");
      expect(host.monthChanges).toEqual([{ month: 2, year: 2026 }]);
    });

    it("paging keys: move by a month, with Shift by a year", async () => {
      await gridKey("PageDown");
      expect(title()).toBe("April 2026");
      expect(focusedCell()?.textContent?.trim()).toBe("10");

      await gridKey("PageUp", { shiftKey: true });
      expect(title()).toBe("April 2025");

      await gridKey("PageDown", { shiftKey: true });
      await gridKey("PageUp");
      expect(title()).toBe("March 2026");
    });

    it("Enter: selects the focused day", async () => {
      await gridKey("ArrowRight");
      await gridKey("Enter");
      expect(host.control.value).toEqual(new Date(2026, 2, 11));
    });

    it("Enter: closes the panel", async () => {
      await gridKey("Enter");
      expect(panel()).toBeNull();
    });

    it("Escape: closes the panel with the focus back on the input", async () => {
      keydown(panel()!, "Escape");
      await fixture.whenStable();
      expect(panel()).toBeNull();
      expect(document.activeElement).toBe(input);
    });
  });

  describe("keydown on the month or year grid", () => {
    /** Presses a key on the focused cell and reports whether its default action was cancelled. */
    const press = async (key: string, init: KeyboardEventInit = {}): Promise<boolean> => {
      const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });

      focusedCell()!.dispatchEvent(event);
      await fixture.whenStable();

      return event.defaultPrevented;
    };
    const expectMoves = async (moves: [key: string, label: string, header?: string][]): Promise<void> => {
      for (const [key, label, header] of moves) {
        expect(await press(key)).toBe(true);
        expect(focusedLabel()).toBe(label);
        expect(document.activeElement).toBe(focusedCell());

        if (header)
          expect(headerText()).toBe(header);
      }
    };

    it.each([
      ["month", "Mar"],
      ["year", "2026"],
    ] as const)("%s grid, any other key: leaves it to the browser", async (view, label) => {
      await openView(view);

      for (const key of ["Tab", "a", "F1"]) {
        expect(await press(key)).toBe(false);
        expect(focusedLabel()).toBe(label);
      }
    });

    it("month grid, arrow keys inside the year: move by a month or a row without emitting", async () => {
      await openView("month");
      await expectMoves([
        ["ArrowLeft", "Feb", "2026"],
        ["ArrowRight", "Mar", "2026"],
        ["ArrowDown", "Jun", "2026"],
        ["ArrowUp", "Mar", "2026"],
      ]);

      expect(host.yearChanges).toEqual([]);
      expect(host.monthChanges).toEqual([]);
    });

    it("month grid, arrow keys over the year boundary: change the year and emit only (yearChange)", async () => {
      await openView("month", new Date(2026, 0, 15));
      await expectMoves([
        ["ArrowLeft", "Dec", "2025"],
        ["ArrowRight", "Jan", "2026"],
        ["ArrowUp", "Oct", "2025"],
        ["ArrowDown", "Jan", "2026"],
      ]);

      expect(host.yearChanges).toEqual([
        { month: 12, year: 2025 },
        { month: 1, year: 2026 },
        { month: 10, year: 2025 },
        { month: 1, year: 2026 },
      ]);

      expect(host.monthChanges).toEqual([]);
    });

    it("month grid, paging keys: move by a year, with or without Shift, and emit every (yearChange)", async () => {
      await openView("month");
      await expectMoves([
        ["PageDown", "Mar", "2027"],
        ["PageUp", "Mar", "2026"],
      ]);

      expect(await press("PageUp", { shiftKey: true })).toBe(true);
      expect(headerText()).toBe("2025");
      expect(focusedLabel()).toBe("Mar");
      expect(host.yearChanges).toEqual([
        { month: 3, year: 2027 },
        { month: 3, year: 2026 },
        { month: 3, year: 2025 },
      ]);
    });

    it("month grid, Home and End: go to the first and last month without emitting", async () => {
      await openView("month");
      await expectMoves([
        ["End", "Dec", "2026"],
        ["Home", "Jan", "2026"],
      ]);

      expect(host.yearChanges).toEqual([]);
    });

    it("month grid, day missing in the target month: clamps it instead of overflowing", async () => {
      await openView("month", new Date(2026, 0, 31));
      await expectMoves([["ArrowRight", "Feb", "2026"]]);
      await press("Enter");
      expect(title()).toBe("February 2026");
      expect(focusedCell()?.textContent?.trim()).toBe("1");
    });

    it("month grid, PageDown from a leap day: keeps February", async () => {
      await openView("month", new Date(2028, 1, 29));
      await expectMoves([["PageDown", "Feb", "2029"]]);
    });

    it("month grid, Enter: opens the focused month", async () => {
      await openView("month");
      await expectMoves([["ArrowRight", "Apr", "2026"]]);
      expect(await press("Enter")).toBe(true);
      expect(monthGrid()).toBeNull();
      expect(title()).toBe("April 2026");
      expect(focusedCell()?.textContent?.trim()).toBe("1");
      expect(document.activeElement).toBe(focusedCell());
    });

    it("month grid, Space: opens the focused month without changing the value", async () => {
      await openView("month");
      await expectMoves([
        ["ArrowRight", "Apr", "2026"],
        ["ArrowLeft", "Mar", "2026"],
      ]);

      expect(await press(" ")).toBe(true);
      expect(monthGrid()).toBeNull();
      expect(title()).toBe("March 2026");
      expect(host.control.value).toEqual(march10);
    });

    it("month grid, disabled month: takes the focus without being picked", async () => {
      host.minDate.set(new Date(2026, 2, 1));
      await openView("month");

      await expectMoves([["ArrowLeft", "Feb", "2026"]]);
      expect(focusedCell()?.closest("td")?.getAttribute("aria-disabled")).toBe("true");
      expect(await press("Enter")).toBe(true);
      expect(await press(" ")).toBe(true);
      expect(monthGrid()).not.toBeNull();
    });

    it("month view, Enter: selects the focused month", async () => {
      host.view.set("month");
      host.control.setValue(march10);
      await fixture.whenStable();
      await open();

      await expectMoves([["ArrowRight", "Apr", "2026"]]);
      await press("Enter");
      expect(host.control.value).toEqual(new Date(2026, 3, 1));
      expect(panel()).toBeNull();
    });

    it("month view, Space: selects the focused month", async () => {
      host.view.set("month");
      host.control.setValue(new Date(2026, 3, 1));
      await fixture.whenStable();
      await open();

      await expectMoves([["ArrowRight", "May", "2026"]]);
      await press(" ");
      expect(host.control.value).toEqual(new Date(2026, 4, 1));
      expect(panel()).toBeNull();
    });

    it("year grid, arrow keys inside the decade: move by a year or a row", async () => {
      await openView("year");
      await expectMoves([
        ["ArrowLeft", "2025", "2020 - 2029"],
        ["ArrowRight", "2026", "2020 - 2029"],
        ["ArrowDown", "2028", "2020 - 2029"],
        ["ArrowUp", "2026", "2020 - 2029"],
      ]);
    });

    it("year grid, arrow keys over the decade boundary: change the decade and emit only (yearChange)", async () => {
      await openView("year", new Date(2029, 5, 1));
      await expectMoves([
        ["ArrowRight", "2030", "2030 - 2039"],
        ["ArrowLeft", "2029", "2020 - 2029"],
        ["ArrowDown", "2031", "2030 - 2039"],
        ["ArrowUp", "2029", "2020 - 2029"],
      ]);

      expect(host.yearChanges).toEqual([
        { month: 6, year: 2030 },
        { month: 6, year: 2029 },
        { month: 6, year: 2031 },
        { month: 6, year: 2029 },
      ]);

      expect(host.monthChanges).toEqual([]);
    });

    it("year grid, paging keys: move by a decade, with or without Shift", async () => {
      await openView("year");
      await expectMoves([
        ["PageUp", "2016", "2010 - 2019"],
        ["PageDown", "2026", "2020 - 2029"],
      ]);

      expect(await press("PageDown", { shiftKey: true })).toBe(true);
      expect(focusedLabel()).toBe("2036");
      expect(headerText()).toBe("2030 - 2039");
    });

    it("year grid, Home and End: go to the first and last year of the decade", async () => {
      await openView("year");
      await expectMoves([
        ["End", "2029", "2020 - 2029"],
        ["Home", "2020", "2020 - 2029"],
      ]);
    });

    it("year grid, Enter: opens the month grid on the focused month", async () => {
      await openView("year");
      expect(await press("Enter")).toBe(true);
      expect(yearGrid()).toBeNull();
      expect(monthGrid()).not.toBeNull();
      expect(headerText()).toBe("2026");
      expect(focusedLabel()).toBe("Mar");
    });

    it("year grid, Space after an arrow key: keeps the focused month", async () => {
      await openView("year");
      await expectMoves([["ArrowLeft", "2025", "2020 - 2029"]]);
      expect(await press(" ")).toBe(true);
      expect(monthGrid()).not.toBeNull();
      expect(headerText()).toBe("2025");
      expect(focusedLabel()).toBe("Mar");
      expect(document.activeElement).toBe(focusedCell());
    });

    it("year grid, Enter after End: keeps the focused month", async () => {
      await openView("year");
      await expectMoves([["End", "2029", "2020 - 2029"]]);
      expect(await press("Enter")).toBe(true);
      expect(headerText()).toBe("2029");
      expect(focusedLabel()).toBe("Mar");
    });

    it("year grid, disabled year: takes the focus without being picked", async () => {
      host.yearRange.set("2022:2027");
      await openView("year");

      await expectMoves([["End", "2029", "2020 - 2029"]]);
      expect(focusedCell()?.closest("td")?.getAttribute("aria-disabled")).toBe("true");
      expect(await press("Enter")).toBe(true);
      expect(await press(" ")).toBe(true);
      expect(yearGrid()).not.toBeNull();
    });

    it("year view, Enter: selects the focused year", async () => {
      host.view.set("year");
      host.control.setValue(march10);
      await fixture.whenStable();
      await open();

      await expectMoves([["ArrowRight", "2027", "2020 - 2029"]]);
      await press("Enter");
      expect(host.control.value).toEqual(new Date(2027, 0, 1));
      expect(panel()).toBeNull();
    });

    it("year view, Space: selects the focused year", async () => {
      host.view.set("year");
      host.control.setValue(new Date(2027, 0, 1));
      await fixture.whenStable();
      await open();

      await expectMoves([["ArrowRight", "2028", "2020 - 2029"]]);
      await press(" ");
      expect(host.control.value).toEqual(new Date(2028, 0, 1));
      expect(panel()).toBeNull();
    });
  });

  describe("pointerdown", () => {
    beforeEach(async () => {
      await open();
      document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
      await fixture.whenStable();
    });

    it("outside the picker: closes the panel with the control touched", () => {
      expect(panel()).toBeNull();
      expect(host.opened).toEqual([true, false]);
      expect(host.control.touched).toBe(true);
    });
  });

  describe("form control", () => {
    it("value set from outside: formats it for the input", async () => {
      host.control.setValue(march10);
      await fixture.whenStable();
      expect(input.value).toBe("03/10/2026");
      expect(picker().classList).toContain("cube-date-picker--has-value");
    });

    it("value set while open: moves the calendar to it", async () => {
      await open();
      host.control.setValue(new Date(2030, 0, 15));
      await fixture.whenStable();
      expect(title()).toBe("January 2030");
    });

    it("disabled: disables the input", async () => {
      host.control.disable();
      await fixture.whenStable();

      expect(input.disabled).toBe(true);
      expect(picker().classList).toContain("cube-date-picker--disabled");
    });

    it("disabled while open: closes the panel without marking the control touched", async () => {
      await open();
      host.control.disable();
      await fixture.whenStable();
      expect(panel()).toBeNull();
      expect(host.opened).toEqual([true, false]);
      expect(host.control.touched).toBe(false);
    });

    it("touched and invalid: marks the picker invalid", async () => {
      expect(host.control.invalid).toBe(true);
      expect(picker().classList).not.toContain("cube-date-picker--invalid");

      await open();
      keydown(input, "Escape");
      await fixture.whenStable();

      expect(host.control.touched).toBe(true);
      expect(picker().classList).toContain("cube-date-picker--invalid");
      expect(input.getAttribute("aria-invalid")).toBe("true");
    });
  });

  describe("[disabled]", () => {
    it("true while open: closes the panel without reporting a touch", async () => {
      const disabledFixture = TestBed.createComponent(DisabledHostComponent);
      const touched = jest.fn();

      await disabledFixture.whenStable();
      (disabledFixture.debugElement.query(By.directive(DatePickerComponent)).componentInstance as DatePickerComponent).registerOnTouched(touched);
      disabledFixture.nativeElement.querySelector(".cube-date-picker__input").click();
      await disabledFixture.whenStable();

      disabledFixture.componentInstance.disabled.set(true);
      await disabledFixture.whenStable();
      expect(disabledFixture.nativeElement.querySelector(".cube-date-picker__panel")).toBeNull();
      expect(disabledFixture.componentInstance.opened).toEqual([true, false]);
      expect(touched).not.toHaveBeenCalled();
    });
  });

  describe("show()", () => {
    it("disabled control: keeps the panel closed", async () => {
      host.control.disable();
      await fixture.whenStable();

      // A click never reaches a disabled input, so only the public API exercises the guard.
      const component: DatePickerComponent = fixture.debugElement.query(By.directive(DatePickerComponent)).componentInstance;

      component.show();
      await fixture.whenStable();
      expect(panel()).toBeNull();
    });
  });

  describe("(inputChange)", () => {
    it("typed text: emits it raw", async () => {
      await type("03/0");
      await type("03/07/2026");
      expect(host.inputChanges).toEqual(["03/0", "03/07/2026"]);
    });
  });

  describe("(yearChange)", () => {
    it("Shift+PageUp on the day grid: emits the new year", async () => {
      host.control.setValue(march10);
      await open();

      await gridKey("PageDown");
      await gridKey("PageUp", { shiftKey: true });
      expect(host.yearChanges).toEqual([{ month: 4, year: 2025 }]);
    });

    it("next button on the month grid: emits only the year", async () => {
      await openView("month", new Date(2028, 1, 29));
      navButtons()[1].click();
      await fixture.whenStable();
      expect(host.yearChanges).toEqual([{ month: 2, year: 2029 }]);
      expect(host.monthChanges).toEqual([]);
    });
  });
});
