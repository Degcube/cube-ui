import { ChangeDetectionStrategy, Component, ErrorHandler, OnInit, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from "@angular/forms";
import { FormField, form, required as requiredField } from "@angular/forms/signals";
import { FormControlBase } from "./form-control.base";

@Component({
  selector: "cube-test-field",
  template: `<span class="invalid">{{ isInvalid }}</span
    ><span class="value">{{ value() }}</span>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class TestFieldComponent extends FormControlBase<string> implements OnInit {
  public initialized = false;

  constructor() {
    super("");
  }

  public ngOnInit(): void {
    this.initialized = true;
  }
}

@Component({
  selector: "cube-test-shared-field",
  template: `<span class="value">{{ value() }}</span>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class TestSharedFieldComponent extends FormControlBase<string> {
  protected override readonly followsControlValue = true;

  constructor() {
    super("");
  }
}

const required = (): FormControl<string | null> => new FormControl("", { validators: [Validators.required] });

@Component({
  imports: [ReactiveFormsModule, TestFieldComponent],
  template: `<cube-test-field [formControl]="control()" />`,
})
class HostComponent {
  public readonly control = signal(required());
}

@Component({
  imports: [ReactiveFormsModule, TestFieldComponent],
  template: `<form [formGroup]="group"><cube-test-field formControlName="name" /></form>`,
})
class GroupHostComponent {
  public readonly group = new FormGroup({ name: required() });
}

@Component({
  imports: [ReactiveFormsModule, TestSharedFieldComponent],
  template: `<cube-test-shared-field [formControl]="control()" />`,
})
class SharedHostComponent {
  public readonly control = signal(new FormControl("a"));
}

@Component({
  imports: [FormField, TestFieldComponent],
  template: `<cube-test-field [formField]="fields.name" />`,
})
class SignalFormHostComponent {
  public readonly model = signal({ name: "Ann" });
  public readonly fields = form(this.model);
}

@Component({
  imports: [FormField, TestFieldComponent],
  template: `<cube-test-field [formField]="fields.name" />`,
})
class RequiredSignalFormHostComponent {
  public readonly model = signal({ name: "" });
  public readonly fields = form(this.model, (path) => requiredField(path.name));
}

@Component({
  imports: [ReactiveFormsModule, TestFieldComponent],
  template: `<cube-test-field [formControl]="control" [invalid]="true" />`,
})
class ForcedHostComponent {
  public readonly control = new FormControl("valid");
}

describe("FormControlBase", () => {
  describe("form control", () => {
    it("marked touched from outside in a subclass with its own ngOnInit: renders the new state", async () => {
      const fixture = TestBed.createComponent(HostComponent);

      await fixture.whenStable();

      fixture.componentInstance.control().markAllAsTouched();
      await fixture.whenStable();

      expect(fixture.nativeElement.querySelector(".invalid").textContent).toBe("true");
    });

    it("swapped through its binding: renders the state of the new control", async () => {
      const fixture = TestBed.createComponent(HostComponent);
      const next = required();

      await fixture.whenStable();

      fixture.componentInstance.control.set(next);
      await fixture.whenStable();
      next.markAllAsTouched();
      await fixture.whenStable();

      expect(fixture.nativeElement.querySelector(".invalid").textContent).toBe("true");
    });

    it("swapped inside a form group: renders the state of the new control", async () => {
      const fixture = TestBed.createComponent(GroupHostComponent);
      const next = required();

      await fixture.whenStable();

      fixture.componentInstance.group.setControl("name", next);
      await fixture.whenStable();
      next.markAllAsTouched();
      await fixture.whenStable();

      expect(fixture.nativeElement.querySelector(".invalid").textContent).toBe("true");
    });

    it("swapped in a component that follows the control value: ignores the old control and follows the new one", async () => {
      const fixture = TestBed.createComponent(SharedHostComponent);
      const previous = fixture.componentInstance.control();
      const next = new FormControl("b");
      const text = (): string => fixture.nativeElement.querySelector(".value").textContent;

      await fixture.whenStable();

      fixture.componentInstance.control.set(next);
      await fixture.whenStable();
      previous.setValue("old");
      await fixture.whenStable();
      expect(text()).toBe("b");

      next.setValue("new");
      await fixture.whenStable();
      expect(text()).toBe("new");
    });
  });

  describe("[invalid]", () => {
    it("true on an untouched valid control: renders as invalid", async () => {
      const fixture = TestBed.createComponent(ForcedHostComponent);

      await fixture.whenStable();

      expect(fixture.nativeElement.querySelector(".invalid").textContent).toBe("true");
    });
  });

  describe("[formField]", () => {
    it("invalid and untouched: renders as valid", async () => {
      const fixture = TestBed.createComponent(RequiredSignalFormHostComponent);

      await fixture.whenStable();

      expect(fixture.nativeElement.querySelector(".invalid").textContent).toBe("false");
    });

    it("invalid and touched: renders as invalid", async () => {
      const fixture = TestBed.createComponent(RequiredSignalFormHostComponent);

      await fixture.whenStable();

      fixture.componentInstance.fields.name().markAsTouched();
      await fixture.whenStable();

      expect(fixture.nativeElement.querySelector(".invalid").textContent).toBe("true");
    });

    it("signal form field: renders its value without an error", async () => {
      const handleError = jest.fn();

      TestBed.configureTestingModule({ providers: [{ provide: ErrorHandler, useValue: { handleError } }] });

      const fixture = TestBed.createComponent(SignalFormHostComponent);

      await fixture.whenStable();

      expect(handleError).not.toHaveBeenCalled();
      expect(fixture.nativeElement.querySelector(".value").textContent).toBe("Ann");
    });
  });
});
