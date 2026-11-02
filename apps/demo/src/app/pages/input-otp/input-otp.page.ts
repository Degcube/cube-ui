import { JsonPipe } from "@angular/common";
import { ChangeDetectionStrategy, Component, signal } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from "@angular/forms";
import { ButtonComponent, InputOtpComponent } from "@cube-ui/components";
import { formValueSignal } from "../../shared/form-demo";

@Component({
  selector: "cube-input-otp-page",
  imports: [JsonPipe, ReactiveFormsModule, ButtonComponent, InputOtpComponent],
  templateUrl: "./input-otp.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InputOtpPage {
  protected readonly completed = signal<string[]>([]);

  protected readonly lockedControl = new FormControl<string>({ value: "1234", disabled: true }, { nonNullable: true });
  protected readonly prefilled = new FormControl<string>("42", { nonNullable: true });

  protected readonly form = new FormGroup({
    code: new FormControl<string>("", { nonNullable: true, validators: [Validators.required, Validators.minLength(6)] }),
    pin: new FormControl<string>("", { nonNullable: true, validators: [Validators.required, Validators.minLength(4)] }),
  });

  protected readonly formValue = formValueSignal(this.form);

  protected onComplete(code: string): void {
    this.completed.update((list) => [code, ...list].slice(0, 5));
  }

  protected submit(): void {
    this.form.markAllAsTouched();
  }

  protected reset(): void {
    this.form.reset();
  }
}
