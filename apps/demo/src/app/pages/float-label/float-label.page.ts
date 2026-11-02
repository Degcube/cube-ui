import { JsonPipe } from "@angular/common";
import { ChangeDetectionStrategy, Component } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from "@angular/forms";
import {
  ButtonComponent,
  FloatLabelComponent,
  InputMaskComponent,
  InputNumberComponent,
  InputTextComponent,
  PasswordComponent,
  SelectComponent,
  TextareaComponent,
} from "@cube-ui/components";
import { ROLES } from "../../shared/demo-data";
import { formValueSignal } from "../../shared/form-demo";

@Component({
  selector: "cube-float-label-page",
  imports: [
    JsonPipe,
    ReactiveFormsModule,
    ButtonComponent,
    SelectComponent,
    FloatLabelComponent,
    InputMaskComponent,
    InputNumberComponent,
    InputTextComponent,
    PasswordComponent,
    TextareaComponent,
  ],
  templateUrl: "./float-label.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FloatLabelPage {
  protected readonly roles = ROLES;

  protected readonly prefilled = new FormControl<string>("Already filled", { nonNullable: true });
  protected readonly lockedControl = new FormControl<string>({ value: "Disabled through the form control", disabled: true }, { nonNullable: true });

  protected readonly form = new FormGroup({
    name: new FormControl<string>("", { nonNullable: true, validators: [Validators.required] }),
    email: new FormControl<string>("", { nonNullable: true, validators: [Validators.required, Validators.email] }),
    role: new FormControl<string | null>(null, { validators: [Validators.required] }),
    notes: new FormControl<string>("", { nonNullable: true }),
  });

  protected readonly formValue = formValueSignal(this.form);

  protected submit(): void {
    this.form.markAllAsTouched();
  }

  protected reset(): void {
    this.form.reset();
  }
}
