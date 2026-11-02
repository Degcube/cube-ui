import { JsonPipe } from "@angular/common";
import { ChangeDetectionStrategy, Component } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from "@angular/forms";
import { ButtonComponent, RatingComponent } from "@cube-ui/components";
import { formValueSignal } from "../../shared/form-demo";

@Component({
  selector: "cube-rating-page",
  imports: [JsonPipe, ReactiveFormsModule, ButtonComponent, RatingComponent],
  templateUrl: "./rating.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RatingPage {
  protected readonly basic = new FormControl<number | null>(3);
  protected readonly readonlyControl = new FormControl<number | null>(4);
  protected readonly lockedControl = new FormControl<number | null>({ value: 2, disabled: true });

  protected readonly form = new FormGroup({
    quality: new FormControl<number | null>(null, { validators: [Validators.required] }),
    service: new FormControl<number | null>(null, { validators: [Validators.required, Validators.min(2)] }),
    value: new FormControl<number | null>(3),
  });

  protected readonly formValue = formValueSignal(this.form);

  protected submit(): void {
    this.form.markAllAsTouched();
  }

  protected reset(): void {
    this.form.reset({ value: 3 });
  }
}
