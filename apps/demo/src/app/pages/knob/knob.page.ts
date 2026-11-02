import { JsonPipe } from "@angular/common";
import { ChangeDetectionStrategy, Component } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from "@angular/forms";
import { ButtonComponent, KnobComponent } from "@cube-ui/components";
import { formValueSignal } from "../../shared/form-demo";

@Component({
  selector: "cube-knob-page",
  imports: [JsonPipe, ReactiveFormsModule, ButtonComponent, KnobComponent],
  templateUrl: "./knob.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KnobPage {
  protected readonly basic = new FormControl<number>(35, { nonNullable: true });
  protected readonly lockedControl = new FormControl<number>({ value: 60, disabled: true }, { nonNullable: true });

  protected readonly percent = (value: number): string => `${value}%`;
  protected readonly degrees = (value: number): string => `${value}°`;
  protected readonly decibel = (value: number): string => `${value > 0 ? "+" : ""}${value} dB`;

  protected readonly form = new FormGroup({
    volume: new FormControl<number>(40, { nonNullable: true, validators: [Validators.max(80)] }),
    gain: new FormControl<number>(0, { nonNullable: true }),
    temperature: new FormControl<number>(21, { nonNullable: true }),
  });

  protected readonly formValue = formValueSignal(this.form);

  protected submit(): void {
    this.form.markAllAsTouched();
  }

  protected reset(): void {
    this.form.reset();
  }
}
