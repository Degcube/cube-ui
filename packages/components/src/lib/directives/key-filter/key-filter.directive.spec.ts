import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FormControl, ReactiveFormsModule } from "@angular/forms";
import { InputTextComponent } from "../../components/input-text/input-text.component";
import { KeyFilterDirective } from "./key-filter.directive";
import { KeyFilterPattern } from "./key-filter.types";

@Component({
  imports: [KeyFilterDirective, ReactiveFormsModule],
  template: `<input [cubeKeyFilter]="pattern()" [validateOnly]="validateOnly()" [formControl]="control" />`,
})
class HostComponent {
  public readonly control = new FormControl<string>("", { nonNullable: true });
  public readonly pattern = signal<KeyFilterPattern | RegExp>("pint");
  public readonly validateOnly = signal<boolean>(false);
}

describe("KeyFilterDirective", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let input: HTMLInputElement;

  const keydown = (key: string, init: KeyboardEventInit = {}): boolean => {
    const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });

    input.dispatchEvent(event);

    return event.defaultPrevented;
  };
  const beforeInput = (data: string | null, inputType: string): boolean => {
    const event = new InputEvent("beforeinput", { data, inputType, bubbles: true, cancelable: true });

    input.dispatchEvent(event);

    return event.defaultPrevented;
  };
  /** Browsers report a paste as a `beforeinput` with inputType "insertFromPaste" before changing the value. */
  const paste = (text: string): boolean => beforeInput(text, "insertFromPaste");

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
    input = fixture.nativeElement.querySelector("input");
  });

  describe("keydown", () => {
    it("character of the preset: lets it through", () => {
      expect(keydown("5")).toBe(false);
    });

    it("character outside the preset: blocks it", () => {
      expect(keydown("a")).toBe(true);
      expect(keydown("-")).toBe(true);
    });

    it("shortcut, navigation key or deletion key: lets it through", () => {
      expect(keydown("a", { ctrlKey: true })).toBe(false);
      expect(keydown("ArrowLeft")).toBe(false);
      expect(keydown("Backspace")).toBe(false);
    });
  });

  describe("beforeinput", () => {
    it("inserted character of the preset: lets it through", () => {
      expect(beforeInput("7", "insertText")).toBe(false);
    });

    it("inserted character outside the preset: blocks it", () => {
      expect(beforeInput("x", "insertText")).toBe(true);
    });

    it("deletion: lets it through", () => {
      expect(beforeInput(null, "deleteContentBackward")).toBe(false);
    });

    it("paste of matching characters: lets it through", () => {
      expect(paste("12345")).toBe(false);
    });

    it("paste with a character outside the preset: blocks it", () => {
      expect(paste("12a45")).toBe(true);
    });

    it("drop of matching characters: lets it through", () => {
      expect(beforeInput("123", "insertFromDrop")).toBe(false);
    });

    it("drop with a character outside the preset: blocks it", () => {
      expect(beforeInput("12a45", "insertFromDrop")).toBe(true);
    });

    it("paste with a line break: lets it through for a textarea", () => {
      expect(paste("12\n34")).toBe(false);
    });
  });

  describe("form control", () => {
    it("first render: emits no value change", async () => {
      const fresh = TestBed.createComponent(HostComponent);
      const changes = jest.fn();

      fresh.componentInstance.control.valueChanges.subscribe(changes);
      await fresh.whenStable();

      expect(changes).not.toHaveBeenCalled();
    });
  });

  describe("[cubeKeyFilter]", () => {
    it("any other preset: filters the keys by it", async () => {
      const cases: [KeyFilterPattern, string, string][] = [
        ["int", "-", "."],
        ["num", ".", "a"],
        ["pnum", ".", "-"],
        ["money", ",", "a"],
        ["hex", "F", "g"],
        ["email", "@", " "],
        ["alpha", "_", "1"],
        ["alphanum", "9", "-"],
      ];

      for (const [pattern, allowed, blocked] of cases) {
        host.pattern.set(pattern);
        await fixture.whenStable();
        expect(keydown(allowed)).toBe(false);
        expect(keydown(blocked)).toBe(true);
      }
    });

    it("custom RegExp: filters the keys by it", async () => {
      host.pattern.set(/[aeiou]/);
      await fixture.whenStable();

      expect(keydown("e")).toBe(false);
      expect(keydown("z")).toBe(true);
    });

    it("changed in validateOnly mode: re-validates the value", async () => {
      host.validateOnly.set(true);
      host.control.setValue("abc");
      await fixture.whenStable();
      expect(host.control.invalid).toBe(true);

      host.pattern.set("alpha");
      await fixture.whenStable();
      expect(host.control.valid).toBe(true);
    });
  });

  describe("[validateOnly]", () => {
    beforeEach(async () => {
      host.validateOnly.set(true);
      await fixture.whenStable();
    });

    it("typed key or paste outside the pattern: blocks nothing", () => {
      expect(keydown("a")).toBe(false);
      expect(paste("abc")).toBe(false);
    });

    it("value outside the pattern: reports the keyFilter error", () => {
      host.control.setValue("12a");
      expect(host.control.errors).toEqual({ keyFilter: { pattern: "pint", actualValue: "12a" } });
    });

    it("value back inside the pattern: clears the error", () => {
      host.control.setValue("12a");
      host.control.setValue("123");
      expect(host.control.errors).toBeNull();
    });

    it("empty value: reports no error", () => {
      host.control.setValue("");
      expect(host.control.errors).toBeNull();
    });

    it("unanchored custom pattern: passes a value with one matching character", async () => {
      host.pattern.set(/[a-z]/);
      await fixture.whenStable();

      // Unanchored: one matching character anywhere makes the value pass.
      host.control.setValue("1a2");
      expect(host.control.valid).toBe(true);
    });

    it("anchored custom pattern: tests the whole value", async () => {
      host.pattern.set(/^[a-z]*$/);
      await fixture.whenStable();

      host.control.setValue("1a2");
      expect(host.control.valid).toBe(false);
      expect(host.control.errors).toEqual({ keyFilter: { pattern: "^[a-z]*$", actualValue: "1a2" } });
    });
  });
});

@Component({
  imports: [KeyFilterDirective, InputTextComponent, ReactiveFormsModule],
  template: `<cube-input-text [cubeKeyFilter]="pattern()" [validateOnly]="validateOnly()" [formControl]="control" />`,
})
class ComponentHostComponent {
  public readonly control = new FormControl<string>("", { nonNullable: true });
  public readonly pattern = signal<KeyFilterPattern | RegExp>("pint");
  public readonly validateOnly = signal<boolean>(false);
}

describe("KeyFilterDirective on cube-input-text", () => {
  let fixture: ComponentFixture<ComponentHostComponent>;
  let host: ComponentHostComponent;
  let input: HTMLInputElement;

  const keydown = (key: string): boolean => {
    const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });

    input.dispatchEvent(event);

    return event.defaultPrevented;
  };
  const paste = (text: string): boolean => {
    const event = new InputEvent("beforeinput", { data: text, inputType: "insertFromPaste", bubbles: true, cancelable: true });

    input.dispatchEvent(event);

    return event.defaultPrevented;
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ComponentHostComponent] }).compileComponents();
    fixture = TestBed.createComponent(ComponentHostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
    input = fixture.nativeElement.querySelector("cube-input-text input.cube-input-text__field");
  });

  describe("keydown", () => {
    it("character of the preset: lets it through", () => {
      expect(keydown("5")).toBe(false);
    });

    it("character outside the preset: blocks it", () => {
      expect(keydown("a")).toBe(true);
    });

    it("deletion key: lets it through", () => {
      expect(keydown("Backspace")).toBe(false);
    });
  });

  describe("beforeinput", () => {
    it("paste of matching characters: lets it through", () => {
      expect(paste("123")).toBe(false);
    });

    it("paste with a character outside the preset: blocks it", () => {
      expect(paste("12a")).toBe(true);
    });
  });

  describe("[validateOnly]", () => {
    beforeEach(async () => {
      host.validateOnly.set(true);
      await fixture.whenStable();
    });

    it("typed key outside the pattern: blocks nothing", () => {
      expect(keydown("a")).toBe(false);
    });

    it("value typed into the inner input: validates the form control", async () => {
      input.value = "12a";
      input.dispatchEvent(new Event("input"));
      await fixture.whenStable();
      expect(host.control.value).toBe("12a");
      expect(host.control.errors).toEqual({ keyFilter: { pattern: "pint", actualValue: "12a" } });
    });

    it("value back inside the pattern: clears the error", () => {
      host.control.setValue("12a");
      host.control.setValue("123");
      expect(host.control.errors).toBeNull();
    });
  });
});
