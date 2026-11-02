import { JsonPipe } from "@angular/common";
import { ChangeDetectionStrategy, Component, signal } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from "@angular/forms";
import { ButtonComponent, ColorFormat, ColorPickerComponent } from "@cube-ui/components";
import { formValueSignal } from "../../shared/form-demo";

@Component({
  selector: "cube-color-picker-page",
  imports: [JsonPipe, ReactiveFormsModule, ButtonComponent, ColorPickerComponent],
  templateUrl: "./color-picker.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ColorPickerPage {
  protected readonly basic = new FormControl<string>("#2dd4bf", { nonNullable: true });
  protected readonly inline = new FormControl<string>("hsl(280, 60%, 50%)", { nonNullable: true });
  protected readonly switchable = new FormControl<string>("#f59e0b", { nonNullable: true });
  protected readonly lockedControl = new FormControl<string>({ value: "#64748b", disabled: true }, { nonNullable: true });
  protected readonly format = signal<ColorFormat>("hex");
  protected readonly formats: readonly ColorFormat[] = ["hex", "rgb", "hsl"];
  protected readonly opened = signal<boolean>(false);

  protected readonly form = new FormGroup({
    primary: new FormControl<string>("", { nonNullable: true, validators: [Validators.required] }),
    accent: new FormControl<string>("rgb(245, 158, 11)", { nonNullable: true }),
    background: new FormControl<string>("hsl(220, 20%, 12%)", { nonNullable: true }),
  });

  protected readonly formValue = formValueSignal(this.form);

  protected submit(): void {
    this.form.markAllAsTouched();
  }

  protected reset(): void {
    this.form.reset();
  }
}
