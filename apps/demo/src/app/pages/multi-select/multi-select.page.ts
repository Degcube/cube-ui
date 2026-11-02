import { JsonPipe } from "@angular/common";
import { ChangeDetectionStrategy, Component, signal } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from "@angular/forms";
import { ButtonComponent, MultiSelectComponent, SelectOptionGroup } from "@cube-ui/components";
import { ACTIONS, COUNTRY_OPTIONS, REGION_OPTIONS, ROLES, Region, compareRegion } from "../../shared/demo-data";
import { formValueSignal } from "../../shared/form-demo";

@Component({
  selector: "cube-multi-select-page",
  imports: [JsonPipe, ReactiveFormsModule, ButtonComponent, MultiSelectComponent],
  templateUrl: "./multi-select.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MultiSelectPage {
  protected readonly lastSelection = signal<string[]>([]);
  protected readonly lastSelectAll = signal<boolean | null>(null);
  protected readonly opened = signal<boolean>(false);

  protected readonly roles = ROLES;

  protected readonly regions = REGION_OPTIONS;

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
    roles: new FormControl<string[]>(["mid"], { nonNullable: true, validators: [Validators.required] }),
    regions: new FormControl<Region[]>([], { nonNullable: true }),
    cities: new FormControl<string[]>(["berlin", "tokyo"], { nonNullable: true }),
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
