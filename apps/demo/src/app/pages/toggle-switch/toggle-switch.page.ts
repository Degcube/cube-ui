import { JsonPipe } from "@angular/common";
import { ChangeDetectionStrategy, Component } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from "@angular/forms";
import { ButtonComponent, ToggleSwitchComponent } from "@cube-ui/components";
import { formValueSignal } from "../../shared/form-demo";

@Component({
  selector: "cube-toggle-switch-page",
  imports: [JsonPipe, ReactiveFormsModule, ButtonComponent, ToggleSwitchComponent],
  templateUrl: "./toggle-switch.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToggleSwitchPage {
  protected readonly checkedControl = new FormControl<boolean>(true, { nonNullable: true });
  protected readonly lockedControl = new FormControl<boolean>({ value: true, disabled: true }, { nonNullable: true });
  protected readonly status = new FormControl<"active" | "inactive">("active", { nonNullable: true });

  protected readonly form = new FormGroup({
    twoFactor: new FormControl<boolean>(false, { nonNullable: true, validators: [Validators.requiredTrue] }),
    notifications: new FormControl<boolean>(true, { nonNullable: true }),
    darkMode: new FormControl<boolean>(false, { nonNullable: true }),
  });
  protected readonly formValue = formValueSignal(this.form);

  protected submit(): void {
    this.form.markAllAsTouched();
  }

  protected reset(): void {
    this.form.reset();
  }
}
