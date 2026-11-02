import { JsonPipe } from "@angular/common";
import { ChangeDetectionStrategy, Component } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from "@angular/forms";
import { ButtonComponent, PASSWORD_STRONG_REGEX, PasswordComponent } from "@cube-ui/components";
import { formValueSignal } from "../../shared/form-demo";
import { passwordsMatch } from "./password.helpers";

@Component({
  selector: "cube-password-page",
  imports: [JsonPipe, ReactiveFormsModule, ButtonComponent, PasswordComponent],
  templateUrl: "./password.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PasswordPage {
  /** Stricter rules for the custom-regex example: 10+ characters incl. a symbol counts as "strong". */
  protected readonly strictMedium = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).{8,}$/;
  protected readonly strictStrong = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^\w\s]).{10,}$/;

  protected readonly lockedControl = new FormControl<string>({ value: "s3cret-but-locked", disabled: true }, { nonNullable: true });
  protected readonly prefilled = new FormControl<string>("Correct-Horse-42", { nonNullable: true });

  protected readonly form = new FormGroup(
    {
      password: new FormControl<string>("", { nonNullable: true, validators: [Validators.required, Validators.pattern(PASSWORD_STRONG_REGEX)] }),
      confirm: new FormControl<string>("", { nonNullable: true, validators: [Validators.required] }),
    },
    { validators: [passwordsMatch] },
  );

  protected readonly formValue = formValueSignal(this.form);

  protected submit(): void {
    this.form.markAllAsTouched();
  }

  protected reset(): void {
    this.form.reset();
  }
}
