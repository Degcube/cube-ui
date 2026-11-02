import { JsonPipe } from "@angular/common";
import { ChangeDetectionStrategy, Component, signal } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from "@angular/forms";
import { ButtonComponent, SliderComponent, SliderValue } from "@cube-ui/components";
import { formValueSignal } from "../../shared/form-demo";

@Component({
  selector: "cube-slider-page",
  imports: [JsonPipe, ReactiveFormsModule, ButtonComponent, SliderComponent],
  templateUrl: "./slider.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SliderPage {
  protected readonly basic = new FormControl<number>(40, { nonNullable: true });
  protected readonly stepped = new FormControl<number>(0.5, { nonNullable: true });
  protected readonly range = new FormControl<[number, number]>([20, 80], { nonNullable: true });
  protected readonly vertical = new FormControl<number>(65, { nonNullable: true });
  protected readonly lockedControl = new FormControl<number>({ value: 30, disabled: true }, { nonNullable: true });
  protected readonly lastSlideEnd = signal<SliderValue | null>(null);

  protected readonly form = new FormGroup({
    volume: new FormControl<number>(50, { nonNullable: true, validators: [Validators.max(90)] }),
    priceRange: new FormControl<[number, number]>([100, 400], { nonNullable: true }),
    brightness: new FormControl<number>(0.7, { nonNullable: true }),
  });

  protected readonly formValue = formValueSignal(this.form);

  protected submit(): void {
    this.form.markAllAsTouched();
  }

  protected reset(): void {
    this.form.reset();
  }
}
