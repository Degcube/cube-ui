import { JsonPipe } from "@angular/common";
import { ChangeDetectionStrategy, Component, signal } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from "@angular/forms";
import { ButtonComponent, ListboxComponent, ListboxValue, SelectOption, SelectOptionGroup } from "@cube-ui/components";
import { ACTIONS, COUNTRY_OPTIONS, ROLES } from "../../shared/demo-data";
import { formValueSignal } from "../../shared/form-demo";
import { Champion } from "./listbox.types";

@Component({
  selector: "cube-listbox-page",
  imports: [JsonPipe, ReactiveFormsModule, ButtonComponent, ListboxComponent],
  templateUrl: "./listbox.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListboxPage {
  protected readonly lastSelection = signal<ListboxValue<string>>(null);
  protected readonly lastSelectAll = signal<boolean | null>(null);

  protected readonly roles = ROLES;

  protected readonly actions: SelectOption<string>[] = [
    ...ACTIONS.slice(0, 3),
    { label: "Archive", value: "archive", icon: "folder", disabled: true },
    ...ACTIONS.slice(3),
  ];

  protected readonly countries = COUNTRY_OPTIONS;

  protected readonly groupedChampions: SelectOptionGroup<Champion>[] = [
    {
      label: "Assassins",
      items: [
        { label: "Zed", value: { id: 238, name: "Zed" } },
        { label: "Talon", value: { id: 91, name: "Talon" } },
        { label: "Akali", value: { id: 84, name: "Akali" } },
      ],
    },
    {
      label: "Mages",
      items: [
        { label: "Ahri", value: { id: 103, name: "Ahri" } },
        { label: "Syndra", value: { id: 134, name: "Syndra" } },
        { label: "Orianna", value: { id: 61, name: "Orianna" } },
      ],
    },
    {
      label: "Tanks",
      items: [
        { label: "Ornn", value: { id: 516, name: "Ornn" } },
        { label: "Sion", value: { id: 14, name: "Sion" }, disabled: true },
      ],
    },
  ];

  protected readonly form = new FormGroup({
    role: new FormControl<string | null>(null, { validators: [Validators.required] }),
    champions: new FormControl<Champion[]>([{ id: 103, name: "Ahri" }], { nonNullable: true, validators: [Validators.required] }),
    countries: new FormControl<string[]>([], { nonNullable: true }),
  });

  protected readonly formValue = formValueSignal(this.form);

  protected readonly compareChampion = (a: Champion, b: Champion): boolean => a.id === b.id;

  protected submit(): void {
    this.form.markAllAsTouched();
  }

  protected reset(): void {
    this.form.reset();
  }
}
