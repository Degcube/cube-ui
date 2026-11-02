import { JsonPipe } from "@angular/common";
import { ChangeDetectionStrategy, Component } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from "@angular/forms";
import { ButtonComponent, TextareaComponent } from "@cube-ui/components";
import { formValueSignal } from "../../shared/form-demo";

@Component({
  selector: "cube-textarea-page",
  imports: [JsonPipe, ReactiveFormsModule, ButtonComponent, TextareaComponent],
  templateUrl: "./textarea.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TextareaPage {
  protected readonly lockedControl = new FormControl<string>({ value: "Disabled through the form control", disabled: true }, { nonNullable: true });
  protected readonly prefilled = new FormControl<string>("Line one\nLine two\nLine three\nLine four", { nonNullable: true });

  protected readonly form = new FormGroup({
    title: new FormControl<string>("", { nonNullable: true, validators: [Validators.required] }),
    message: new FormControl<string>("", { nonNullable: true, validators: [Validators.required, Validators.minLength(10), Validators.maxLength(200)] }),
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
