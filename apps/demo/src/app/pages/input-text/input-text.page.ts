import { JsonPipe } from "@angular/common";
import { ChangeDetectionStrategy, Component } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from "@angular/forms";
import { ButtonComponent, InputTextComponent } from "@cube-ui/components";
import { formValueSignal } from "../../shared/form-demo";

@Component({
  selector: "cube-input-text-page",
  imports: [JsonPipe, ReactiveFormsModule, ButtonComponent, InputTextComponent],
  templateUrl: "./input-text.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InputTextPage {
  protected readonly lockedControl = new FormControl<string>({ value: "Disabled through the form control", disabled: true }, { nonNullable: true });
  protected readonly readonlyControl = new FormControl<string>("Read-only value", { nonNullable: true });
  protected readonly prefilledControl = new FormControl<string>("Already filled", { nonNullable: true });

  protected readonly form = new FormGroup({
    username: new FormControl<string>("", { nonNullable: true, validators: [Validators.required, Validators.minLength(3)] }),
    email: new FormControl<string>("", { nonNullable: true, validators: [Validators.email] }),
    website: new FormControl<string>("", { nonNullable: true }),
  });

  protected readonly formValue = formValueSignal(this.form);

  protected submit(): void {
    this.form.markAllAsTouched();
  }

  protected reset(): void {
    this.form.reset();
  }
}
