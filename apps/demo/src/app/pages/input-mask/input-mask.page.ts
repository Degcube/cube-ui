import { JsonPipe } from "@angular/common";
import { ChangeDetectionStrategy, Component, signal } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from "@angular/forms";
import { ButtonComponent, InputMaskComponent } from "@cube-ui/components";
import { formValueSignal } from "../../shared/form-demo";

@Component({
  selector: "cube-input-mask-page",
  imports: [JsonPipe, ReactiveFormsModule, ButtonComponent, InputMaskComponent],
  templateUrl: "./input-mask.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InputMaskPage {
  protected readonly completed = signal<string[]>([]);
  /** Letters including German umlauts for the `a` mask character. */
  protected readonly umlauts = /[A-Za-zÄÖÜäöüß]/;

  protected readonly lockedControl = new FormControl<string>({ value: "(555) 010-9999", disabled: true }, { nonNullable: true });
  protected readonly prefilled = new FormControl<string>("5550109999", { nonNullable: true });
  protected readonly unmasked = new FormControl<string>("", { nonNullable: true });

  protected readonly form = new FormGroup({
    phone: new FormControl<string>("", { nonNullable: true, validators: [Validators.required] }),
    birthday: new FormControl<string>("", { nonNullable: true }),
    ssn: new FormControl<string>("", { nonNullable: true, validators: [Validators.required, Validators.minLength(9)] }),
    zip: new FormControl<string>("", { nonNullable: true }),
  });

  protected readonly formValue = formValueSignal(this.form);

  protected onComplete(value: string): void {
    this.completed.update((list) => [value, ...list].slice(0, 5));
  }

  protected submit(): void {
    this.form.markAllAsTouched();
  }

  protected reset(): void {
    this.form.reset();
  }
}
