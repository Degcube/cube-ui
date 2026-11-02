import { JsonPipe } from "@angular/common";
import { ChangeDetectionStrategy, Component } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from "@angular/forms";
import { ButtonComponent, ToggleButtonComponent } from "@cube-ui/components";
import { formValueSignal } from "../../shared/form-demo";

@Component({
  selector: "cube-toggle-button-page",
  imports: [JsonPipe, ReactiveFormsModule, ButtonComponent, ToggleButtonComponent],
  templateUrl: "./toggle-button.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToggleButtonPage {
  protected readonly checkedControl = new FormControl<boolean>(true, { nonNullable: true });
  protected readonly lockedControl = new FormControl<boolean>({ value: true, disabled: true }, { nonNullable: true });

  protected readonly form = new FormGroup({
    published: new FormControl<boolean>(false, { nonNullable: true, validators: [Validators.requiredTrue] }),
    favourite: new FormControl<boolean>(true, { nonNullable: true }),
    bold: new FormControl<boolean>(false, { nonNullable: true }),
  });
  protected readonly formValue = formValueSignal(this.form);

  protected submit(): void {
    this.form.markAllAsTouched();
  }

  protected reset(): void {
    this.form.reset();
  }
}
