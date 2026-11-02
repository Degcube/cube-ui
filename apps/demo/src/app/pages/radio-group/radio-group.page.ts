import { JsonPipe } from "@angular/common";
import { ChangeDetectionStrategy, Component, signal } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from "@angular/forms";
import { ButtonComponent, RadioButtonComponent, RadioGroupComponent } from "@cube-ui/components";
import { REGIONS, Region, compareRegion } from "../../shared/demo-data";
import { formValueSignal } from "../../shared/form-demo";

@Component({
  selector: "cube-radio-group-page",
  imports: [JsonPipe, ReactiveFormsModule, ButtonComponent, RadioButtonComponent, RadioGroupComponent],
  templateUrl: "./radio-group.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RadioGroupPage {
  protected readonly role = new FormControl<string | null>("mid");
  protected readonly difficulty = new FormControl<string | null>("normal");
  protected readonly theme = new FormControl<string | null>("dark");
  protected readonly server = new FormControl<string | null>("eu");
  protected readonly groupDisabled = signal<boolean>(true);

  protected readonly regions = REGIONS;

  protected readonly form = new FormGroup({
    region: new FormControl<Region | null>(null, { validators: [Validators.required] }),
    queue: new FormControl<"solo" | "flex" | "normal" | null>("solo"),
  });
  protected readonly formValue = formValueSignal(this.form);

  protected readonly compareRegion = compareRegion;

  protected submit(): void {
    this.form.markAllAsTouched();
  }

  protected reset(): void {
    this.form.reset();
  }
}
