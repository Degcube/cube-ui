import { JsonPipe } from "@angular/common";
import { ChangeDetectionStrategy, Component, signal } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from "@angular/forms";
import { ButtonComponent, SelectButtonComponent, SelectOption } from "@cube-ui/components";
import { REGION_CODE_OPTIONS, Region, compareRegion } from "../../shared/demo-data";
import { formValueSignal } from "../../shared/form-demo";

@Component({
  selector: "cube-select-button-page",
  imports: [JsonPipe, ReactiveFormsModule, ButtonComponent, SelectButtonComponent],
  templateUrl: "./select-button.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SelectButtonPage {
  protected readonly lastAlignment = signal<string | string[] | null>("left");

  protected readonly alignments: SelectOption<string>[] = [
    { label: "Left", value: "left", icon: "align-left" },
    { label: "Center", value: "center", icon: "align-center" },
    { label: "Right", value: "right", icon: "align-right" },
  ];

  protected readonly formats: SelectOption<string>[] = [
    { label: "", value: "bold", icon: "bold" },
    { label: "", value: "italic", icon: "italic" },
    { label: "", value: "underline", icon: "underline" },
    { label: "", value: "strikethrough", icon: "strikethrough" },
  ];

  protected readonly periods: SelectOption<string>[] = [
    { label: "Day", value: "day" },
    { label: "Week", value: "week" },
    { label: "Month", value: "month" },
    { label: "Year", value: "year", disabled: true },
  ];

  protected readonly regions = REGION_CODE_OPTIONS;

  protected readonly alignment = new FormControl<string | null>("left");
  protected readonly format = new FormControl<string[] | null>(["bold"]);
  protected readonly period = new FormControl<string | null>("week");
  protected readonly lockedControl = new FormControl<string | null>({ value: "week", disabled: true });

  protected readonly form = new FormGroup({
    region: new FormControl<Region | null>(null, { validators: [Validators.required] }),
    period: new FormControl<string | null>("month"),
    format: new FormControl<string[]>([], { nonNullable: true }),
  });
  protected readonly formValue = formValueSignal(this.form);

  protected readonly compareRegion = compareRegion;

  protected submit(): void {
    this.form.markAllAsTouched();
  }

  protected reset(): void {
    this.form.reset();
  }
}
