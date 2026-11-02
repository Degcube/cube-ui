import { JsonPipe } from "@angular/common";
import { ChangeDetectionStrategy, Component } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from "@angular/forms";
import { ButtonComponent, InputTextComponent, KeyFilterDirective, KeyFilterPattern, TextareaComponent } from "@cube-ui/components";
import { formValueSignal } from "../../shared/form-demo";

@Component({
  selector: "cube-key-filter-page",
  imports: [JsonPipe, ReactiveFormsModule, ButtonComponent, InputTextComponent, TextareaComponent, KeyFilterDirective],
  templateUrl: "./key-filter.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KeyFilterPage {
  protected readonly presets: { pattern: KeyFilterPattern; hint: string }[] = [
    { pattern: "int", hint: "Integers (with sign)" },
    { pattern: "pint", hint: "Positive integers" },
    { pattern: "num", hint: "Numbers (with sign and dot)" },
    { pattern: "pnum", hint: "Positive numbers" },
    { pattern: "money", hint: "Digits, dot, comma, space" },
    { pattern: "hex", hint: "Hexadecimal" },
    { pattern: "email", hint: "Email characters" },
    { pattern: "alpha", hint: "Letters and underscore" },
    { pattern: "alphanum", hint: "Letters, digits, underscore" },
  ];

  protected readonly noSpaces = /\S/;
  /** Blocking mode tests single characters. */
  protected readonly slugChars = /[a-z0-9-]/;
  /** The same for `validateOnly`: the whole value is tested, so the pattern must be anchored. */
  protected readonly slugValue = /^[a-z0-9-]*$/;

  protected readonly validated = new FormControl<string>("", { nonNullable: true });

  protected readonly form = new FormGroup({
    quantity: new FormControl<string>("", { nonNullable: true, validators: [Validators.required] }),
    price: new FormControl<string>("", { nonNullable: true }),
    slug: new FormControl<string>("", { nonNullable: true, validators: [Validators.required] }),
    tags: new FormControl<string>("", { nonNullable: true }),
  });

  protected readonly formValue = formValueSignal(this.form);

  protected submit(): void {
    this.form.markAllAsTouched();
  }

  protected reset(): void {
    this.form.reset();
  }
}
