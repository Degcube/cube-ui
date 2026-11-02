import { AbstractControl, ValidationErrors, ValidatorFn } from "@angular/forms";

export const passwordsMatch: ValidatorFn = (group: AbstractControl): ValidationErrors | null => {
  const password: unknown = group.get("password")?.value;
  const confirm: unknown = group.get("confirm")?.value;

  return password === confirm ? null : { mismatch: true };
};
