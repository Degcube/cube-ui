import { JsonPipe } from "@angular/common";
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from "@angular/forms";
import { ButtonComponent, CheckboxComponent } from "@cube-ui/components";
import { formValueSignal } from "../../shared/form-demo";

@Component({
  selector: "cube-checkbox-page",
  imports: [JsonPipe, ReactiveFormsModule, ButtonComponent, CheckboxComponent],
  templateUrl: "./checkbox.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CheckboxPage {
  private readonly _destroyRef = inject(DestroyRef);

  protected readonly lockedControl = new FormControl<boolean>({ value: true, disabled: true }, { nonNullable: true });
  protected readonly indeterminate = signal(true);
  protected readonly subscription = new FormControl<"yes" | "no">("no", { nonNullable: true });
  protected readonly lanes = new FormControl<string[]>(["mid"], { nonNullable: true });

  // "Select all" example: the master checkbox mirrors its children and toggles them.
  protected readonly roles = new FormGroup({
    top: new FormControl<boolean>(true, { nonNullable: true }),
    jungle: new FormControl<boolean>(false, { nonNullable: true }),
    mid: new FormControl<boolean>(false, { nonNullable: true }),
  });
  protected readonly allRoles = new FormControl<boolean>(false, { nonNullable: true });
  protected readonly rolesValue = formValueSignal(this.roles);
  protected readonly someRoles = computed(() => {
    const values = Object.values(this.rolesValue()).map((checked) => checked === true);

    return values.some(Boolean) && !values.every(Boolean);
  });

  protected readonly form = new FormGroup({
    terms: new FormControl<boolean>(false, { nonNullable: true, validators: [Validators.requiredTrue] }),
    newsletter: new FormControl<boolean>(true, { nonNullable: true }),
    remember: new FormControl<boolean>(false, { nonNullable: true }),
  });
  protected readonly formValue = formValueSignal(this.form);

  constructor() {
    this.allRoles.valueChanges.pipe(takeUntilDestroyed(this._destroyRef)).subscribe((checked) => {
      this.roles.setValue({ top: checked, jungle: checked, mid: checked });
    });

    this.roles.valueChanges.pipe(takeUntilDestroyed(this._destroyRef)).subscribe((value) => {
      this.allRoles.setValue(
        Object.values(value).every((checked) => checked === true),
        { emitEvent: false },
      );
    });
  }

  protected submit(): void {
    this.form.markAllAsTouched();
  }

  protected reset(): void {
    this.form.reset();
  }
}
