import { JsonPipe } from "@angular/common";
import { ChangeDetectionStrategy, Component } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from "@angular/forms";
import { ButtonComponent, InputNumberComponent } from "@cube-ui/components";
import { formValueSignal } from "../../shared/form-demo";

@Component({
  selector: "cube-input-number-page",
  imports: [JsonPipe, ReactiveFormsModule, ButtonComponent, InputNumberComponent],
  templateUrl: "./input-number.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InputNumberPage {
  protected readonly lockedControl = new FormControl<number | null>({ value: 42, disabled: true });
  protected readonly clearableControl = new FormControl<number | null>(1500);

  protected readonly form = new FormGroup({
    quantity: new FormControl<number | null>(1, { validators: [Validators.required, Validators.min(1), Validators.max(99)] }),
    price: new FormControl<number | null>(19.99, { validators: [Validators.required] }),
    discount: new FormControl<number | null>(null, { validators: [Validators.max(50)] }),
    weight: new FormControl<number | null>(0.5),
  });

  protected readonly formValue = formValueSignal(this.form);

  protected submit(): void {
    this.form.markAllAsTouched();
  }

  protected reset(): void {
    this.form.reset({ quantity: 1, price: 19.99, discount: null, weight: 0.5 });
  }
}
