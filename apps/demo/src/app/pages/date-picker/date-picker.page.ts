import { JsonPipe } from "@angular/common";
import { ChangeDetectionStrategy, Component, signal } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from "@angular/forms";
import {
  ButtonComponent,
  DatePickerComponent,
  DatePickerDateTemplateDirective,
  DatePickerFooterTemplateDirective,
  DatePickerHeaderTemplateDirective,
  DatePickerMonthChangeEvent,
  DatePickerRange,
  DatePickerValue,
  addDays,
  startOfDay,
} from "@cube-ui/components";
import { formValueSignal } from "../../shared/form-demo";

@Component({
  selector: "cube-date-picker-page",
  imports: [
    JsonPipe,
    ReactiveFormsModule,
    ButtonComponent,
    DatePickerComponent,
    DatePickerDateTemplateDirective,
    DatePickerHeaderTemplateDirective,
    DatePickerFooterTemplateDirective,
  ],
  templateUrl: "./date-picker.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DatePickerPage {
  protected readonly today = startOfDay(new Date());
  protected readonly minDate = addDays(this.today, -7);
  protected readonly maxDate = addDays(this.today, 30);
  protected readonly disabledDates = [addDays(this.today, 2), addDays(this.today, 3)];
  /** 0 = Sunday. */
  protected readonly weekends = [0, 6];

  protected readonly year2030 = new Date(2030, 0, 1);

  protected readonly lastSelection = signal<DatePickerValue | undefined>(undefined);
  protected readonly lastNavigation = signal<string>("none");
  protected readonly lastInput = signal<string>("");
  protected readonly barClicks = signal<number>(0);

  protected readonly basic = new FormControl<Date | null>(null);
  protected readonly formatted = new FormControl<Date | null>(this.today);
  protected readonly multiple = new FormControl<Date[] | null>([this.today, addDays(this.today, 4)]);
  protected readonly range = new FormControl<DatePickerRange | null>([addDays(this.today, 1), addDays(this.today, 5)]);
  protected readonly month = new FormControl<Date | null>(null);
  protected readonly year = new FormControl<Date | null>(null);
  protected readonly dateTime = new FormControl<Date | null>(null);
  protected readonly twelveHour = new FormControl<Date | null>(new Date(new Date().setHours(14, 30, 0, 0)));
  protected readonly timeOnly = new FormControl<Date | null>(null);
  protected readonly constrained = new FormControl<Date | null>(null);
  protected readonly inline = new FormControl<Date | null>(this.today);
  protected readonly german = new FormControl<Date | null>(null);
  protected readonly otherMonths = new FormControl<Date | null>(null);
  protected readonly boundedYear = new FormControl<Date | null>(null);
  protected readonly manual = new FormControl<Date | null>(null);
  protected readonly keepInvalid = new FormControl<Date | null>(null);
  protected readonly defaulted = new FormControl<Date | null>(null);
  protected readonly stayOpen = new FormControl<Date | null>(null);
  protected readonly stepped = new FormControl<Date | null>(null);
  protected readonly templated = new FormControl<Date[] | null>([this.today]);
  protected readonly isoDate = new FormControl<string | null>("2026-03-10");
  protected readonly isoDateTime = new FormControl<string | null>(null);
  protected readonly isoRange = new FormControl<[string | null, string | null] | null>(null);

  protected readonly form = new FormGroup({
    start: new FormControl<Date | null>(null, { validators: [Validators.required] }),
    stay: new FormControl<DatePickerRange | null>(null),
    reminder: new FormControl<Date | null>(null),
  });

  protected readonly formValue = formValueSignal(this.form);
  protected readonly modeValues = toSignal(
    new FormGroup({ basic: this.basic, multiple: this.multiple, range: this.range, month: this.month, year: this.year }).valueChanges,
    { initialValue: { basic: this.basic.value, multiple: this.multiple.value, range: this.range.value, month: this.month.value, year: this.year.value } },
  );
  protected readonly inlineValue = toSignal(this.inline.valueChanges, { initialValue: this.inline.value });
  protected readonly isoValues = toSignal(new FormGroup({ isoDate: this.isoDate, isoDateTime: this.isoDateTime, isoRange: this.isoRange }).valueChanges, {
    initialValue: { isoDate: this.isoDate.value, isoDateTime: this.isoDateTime.value, isoRange: this.isoRange.value },
  });
  protected readonly timeValues = toSignal(new FormGroup({ dateTime: this.dateTime, twelveHour: this.twelveHour, timeOnly: this.timeOnly }).valueChanges, {
    initialValue: { dateTime: this.dateTime.value, twelveHour: this.twelveHour.value, timeOnly: this.timeOnly.value },
  });

  protected onNavigate(kind: "month" | "year", event: DatePickerMonthChangeEvent): void {
    this.lastNavigation.set(`${kind} → ${event.month}/${event.year}`);
  }

  protected submit(): void {
    this.form.markAllAsTouched();
  }

  protected reset(): void {
    this.form.reset();
  }

  protected toggleDisabled(): void {
    if (this.basic.disabled) {
      this.basic.enable();
    } else {
      this.basic.disable();
    }
  }
}
