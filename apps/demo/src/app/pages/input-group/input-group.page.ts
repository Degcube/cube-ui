import { JsonPipe } from "@angular/common";
import { ChangeDetectionStrategy, Component } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from "@angular/forms";
import {
  ButtonComponent,
  SelectComponent,
  IconComponent,
  InputGroupAddonComponent,
  InputGroupComponent,
  InputTextComponent,
  SelectOption,
} from "@cube-ui/components";
import { formValueSignal } from "../../shared/form-demo";

@Component({
  selector: "cube-input-group-page",
  imports: [JsonPipe, ReactiveFormsModule, ButtonComponent, SelectComponent, IconComponent, InputGroupAddonComponent, InputGroupComponent, InputTextComponent],
  templateUrl: "./input-group.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InputGroupPage {
  protected readonly currencies: SelectOption<string>[] = [
    { label: "EUR", value: "EUR" },
    { label: "USD", value: "USD" },
    { label: "GBP", value: "GBP" },
  ];
  protected readonly domains: SelectOption<string>[] = [
    { label: ".com", value: "com" },
    { label: ".dev", value: "dev" },
    { label: ".io", value: "io" },
  ];

  protected readonly lockedControl = new FormControl<string>({ value: "locked", disabled: true }, { nonNullable: true });
  protected readonly shareLink = new FormControl<string>("https://cube-ui.dev/share/abc", { nonNullable: true });

  protected readonly form = new FormGroup({
    username: new FormControl<string>("", { nonNullable: true, validators: [Validators.required, Validators.minLength(3)] }),
    amount: new FormControl<string>("", { nonNullable: true, validators: [Validators.required] }),
    currency: new FormControl<string | null>("EUR", { validators: [Validators.required] }),
    website: new FormControl<string>("", { nonNullable: true }),
  });

  protected readonly formValue = formValueSignal(this.form);

  protected submit(): void {
    this.form.markAllAsTouched();
  }

  protected reset(): void {
    this.form.reset({ currency: "EUR" });
  }
}
