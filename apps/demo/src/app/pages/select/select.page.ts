import { JsonPipe } from "@angular/common";
import { ChangeDetectionStrategy, Component, signal } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from "@angular/forms";
import { ButtonComponent, SelectComponent, SelectOptionGroup } from "@cube-ui/components";
import { ACTIONS, COUNTRY_OPTIONS, REGION_OPTIONS, ROLES, Region, compareRegion } from "../../shared/demo-data";
import { formValueSignal } from "../../shared/form-demo";

@Component({
  selector: "cube-select-page",
  imports: [JsonPipe, ReactiveFormsModule, ButtonComponent, SelectComponent],
  templateUrl: "./select.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SelectPage {
  protected readonly lastRegion = signal<Region | null>(null);
  protected readonly opened = signal<boolean>(false);

  protected readonly regions = REGION_OPTIONS;

  protected readonly roles = ROLES;

  protected readonly actions = ACTIONS;

  protected readonly countries = COUNTRY_OPTIONS;

  protected readonly groupedCities: SelectOptionGroup<string>[] = [
    {
      label: "Germany",
      items: [
        { label: "Berlin", value: "berlin" },
        { label: "Munich", value: "munich" },
        { label: "Hamburg", value: "hamburg" },
      ],
    },
    {
      label: "USA",
      items: [
        { label: "New York", value: "new-york" },
        { label: "San Francisco", value: "san-francisco" },
        { label: "Chicago", value: "chicago", disabled: true },
      ],
    },
    {
      label: "Japan",
      items: [
        { label: "Tokyo", value: "tokyo" },
        { label: "Osaka", value: "osaka" },
      ],
    },
  ];

  protected readonly form = new FormGroup({
    region: new FormControl<Region | null>(null, { validators: [Validators.required] }),
    role: new FormControl<string | null>("mid"),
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
