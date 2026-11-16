import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FormControl, ReactiveFormsModule, Validators } from "@angular/forms";
import { CubeSize, CubeVariant } from "../../interfaces/cube-size";
import { SelectOption, SelectOptionGroup } from "../../interfaces/select-option";
import { SelectComponent } from "./select.component";

@Component({
  imports: [SelectComponent, ReactiveFormsModule],
  template: `<label for="external-select">External</label>
    <cube-select
      [options]="options()"
      placeholder="Pick one"
      [clearable]="clearable()"
      [filter]="filter()"
      [size]="size()"
      [variant]="variant()"
      [block]="block()"
      [label]="label()"
      [inputId]="inputId()"
      [ariaLabel]="ariaLabel()"
      [ariaLabelledBy]="ariaLabelledBy()"
      emptyFilterMessage="Nothing matches"
      emptyMessage="Nothing here"
      [formControl]="control"
      (selectionChange)="lastSelection = $event"
      (openedChange)="opened.push($event)" />`,
})
class HostComponent {
  public readonly clearable = signal(false);
  public readonly filter = signal(false);
  public readonly size = signal<CubeSize>("md");
  public readonly variant = signal<CubeVariant>("outlined");
  public readonly block = signal(false);
  public readonly label = signal("");
  public readonly inputId = signal("external-select");
  public readonly ariaLabel = signal("");
  public readonly ariaLabelledBy = signal("");
  public readonly options = signal<SelectOption<number>[] | SelectOptionGroup<number>[]>([
    { label: "One", value: 1 },
    { label: "Two", value: 2, disabled: true },
    { label: "Three", value: 3 },
  ]);
  public readonly control = new FormControl<number | null>(null, { validators: [Validators.required] });
  public lastSelection: number | null | undefined;
  public readonly opened: boolean[] = [];
}

describe("SelectComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let trigger: HTMLButtonElement;

  const root = (): HTMLElement => fixture.nativeElement.querySelector("cube-select");
  const panel = (): HTMLElement | null => fixture.nativeElement.querySelector(".cube-select__panel");
  const optionElements = (): HTMLElement[] => Array.from(fixture.nativeElement.querySelectorAll(".cube-select__option"));
  const filterInput = (): HTMLInputElement => fixture.nativeElement.querySelector(".cube-select__filter-input");
  const keydown = (key: string): void => {
    trigger.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
    trigger = fixture.nativeElement.querySelector(".cube-select__trigger");
  });

  describe("[placeholder]", () => {
    it("no value: shows the placeholder", () => {
      expect(trigger.textContent).toContain("Pick one");
    });
  });

  describe("form control", () => {
    it("value set from outside: shows the label of its option", async () => {
      host.control.setValue(3);
      await fixture.whenStable();

      expect(trigger.textContent).toContain("Three");
    });

    it("disabled: disables the trigger", async () => {
      host.control.disable();
      await fixture.whenStable();

      expect(trigger.disabled).toBe(true);
      expect(root().classList).toContain("cube-select--disabled");
    });
  });

  describe("click", () => {
    it("closed panel: opens the panel with the options and emits (openedChange)", async () => {
      expect(panel()).toBeNull();

      trigger.click();
      await fixture.whenStable();

      expect(panel()).not.toBeNull();
      expect(trigger.getAttribute("aria-expanded")).toBe("true");
      expect(optionElements().map((el) => el.textContent?.trim())).toEqual(["One", "Two", "Three"]);
      expect(host.opened).toEqual([true]);
    });
  });

  describe("option click", () => {
    beforeEach(async () => {
      trigger.click();
      await fixture.whenStable();
    });

    it("enabled option: closes the panel with its value in the form control and emits (selectionChange) and (openedChange)", async () => {
      optionElements()[2].click();
      await fixture.whenStable();

      expect(host.control.value).toBe(3);
      expect(panel()).toBeNull();
      expect(host.lastSelection).toBe(3);
      expect(host.opened).toEqual([true, false]);
    });

    it("disabled option: keeps the value with the panel open", async () => {
      optionElements()[1].click();
      await fixture.whenStable();

      expect(host.control.value).toBeNull();
      expect(panel()).not.toBeNull();
    });
  });

  describe("mousedown", () => {
    it("on an option: is cancelled, so the focus stays on the trigger", async () => {
      trigger.click();
      await fixture.whenStable();

      const press = new MouseEvent("mousedown", { bubbles: true, cancelable: true });

      optionElements()[0].dispatchEvent(press);

      expect(press.defaultPrevented).toBe(true);
    });

    it("on the filter input: is left alone, so the input can take the focus", async () => {
      host.filter.set(true);
      trigger.click();
      await fixture.whenStable();

      const press = new MouseEvent("mousedown", { bubbles: true, cancelable: true });

      filterInput().dispatchEvent(press);

      expect(press.defaultPrevented).toBe(false);
    });
  });

  describe("pointerenter", () => {
    beforeEach(async () => {
      trigger.click();
      await fixture.whenStable();
    });

    it("disabled option: leaves it inactive", async () => {
      optionElements()[1].dispatchEvent(new Event("pointerenter"));
      await fixture.whenStable();
      expect(optionElements()[1].classList).not.toContain("cube-select__option--active");
    });

    it("enabled option: makes it active", async () => {
      optionElements()[2].dispatchEvent(new Event("pointerenter"));
      await fixture.whenStable();
      expect(optionElements()[2].classList).toContain("cube-select__option--active");
    });
  });

  describe("keydown", () => {
    it("ArrowDown on a closed panel: opens it on the first enabled option", async () => {
      keydown("ArrowDown");
      await fixture.whenStable();
      expect(panel()).not.toBeNull();
      expect(optionElements()[0].classList).toContain("cube-select__option--active");
    });

    it("arrow and jump keys: skip disabled options", async () => {
      keydown("ArrowDown");
      await fixture.whenStable();

      keydown("ArrowDown");
      await fixture.whenStable();
      expect(optionElements()[2].classList).toContain("cube-select__option--active");

      keydown("Home");
      await fixture.whenStable();
      expect(optionElements()[0].classList).toContain("cube-select__option--active");

      keydown("End");
      await fixture.whenStable();
      expect(optionElements()[2].classList).toContain("cube-select__option--active");
    });

    it("Enter on the active option: closes the panel with the option selected", async () => {
      keydown("ArrowDown");
      await fixture.whenStable();

      keydown("End");
      keydown("Enter");
      await fixture.whenStable();
      expect(host.control.value).toBe(3);
      expect(panel()).toBeNull();
    });

    it("Escape: closes the panel with the focus back on the trigger", async () => {
      trigger.click();
      await fixture.whenStable();
      keydown("Escape");
      await fixture.whenStable();
      expect(panel()).toBeNull();
      expect(document.activeElement).toBe(trigger);
    });

    it("disabled: keeps the panel closed", async () => {
      host.control.disable();
      await fixture.whenStable();

      keydown("ArrowDown");
      await fixture.whenStable();
      expect(panel()).toBeNull();
    });
  });

  describe("[clearable]", () => {
    let clearButton: HTMLButtonElement | null;

    beforeEach(async () => {
      host.clearable.set(true);
      host.control.setValue(1);
      await fixture.whenStable();

      clearButton = fixture.nativeElement.querySelector(".cube-select__clear");
    });

    it("value selected: shows the clear button", () => {
      expect(clearButton).not.toBeNull();
    });

    it("Delete on the trigger: clears the value and emits (selectionChange)", async () => {
      keydown("Delete");
      await fixture.whenStable();

      expect(host.control.value).toBeNull();
      expect(host.lastSelection).toBeNull();
    });

    it("Backspace in the filter input: edits the query and keeps the value", async () => {
      host.filter.set(true);
      trigger.click();
      await fixture.whenStable();

      filterInput().dispatchEvent(new KeyboardEvent("keydown", { key: "Backspace", bubbles: true, cancelable: true }));
      await fixture.whenStable();

      expect(host.control.value).toBe(1);
    });

    it("clear button: removes itself along with the value and emits (selectionChange)", async () => {
      clearButton!.click();
      await fixture.whenStable();

      expect(host.control.value).toBeNull();
      expect(fixture.nativeElement.querySelector(".cube-select__clear")).toBeNull();
      expect(host.lastSelection).toBeNull();
    });
  });

  describe("[filter]", () => {
    const typeFilter = (text: string): void => {
      filterInput().value = text;
      filterInput().dispatchEvent(new Event("input"));
    };
    const selectMatch = async (): Promise<void> => {
      typeFilter("thr");
      await fixture.whenStable();
      filterInput().dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
      await fixture.whenStable();
    };

    beforeEach(async () => {
      host.filter.set(true);
      await fixture.whenStable();

      trigger.click();
      await fixture.whenStable();
    });

    it("query: keeps the options with a matching label and the first match active", async () => {
      typeFilter("thr");
      await fixture.whenStable();

      expect(optionElements().map((el) => el.textContent?.trim())).toEqual(["Three"]);
      expect(optionElements()[0].classList).toContain("cube-select__option--active");
    });

    it("query without a match: shows the empty filter message", async () => {
      typeFilter("zzz");
      await fixture.whenStable();
      expect(optionElements()).toHaveLength(0);
      expect(fixture.nativeElement.querySelector(".cube-select__empty").textContent).toContain("Nothing matches");
    });

    it("Enter on a match: closes the panel with the match selected", async () => {
      await selectMatch();
      expect(host.control.value).toBe(3);
      expect(panel()).toBeNull();
    });

    it("reopen: resets the filter", async () => {
      await selectMatch();

      trigger.click();
      await fixture.whenStable();
      expect(optionElements()).toHaveLength(3);
    });
  });

  describe("[emptyMessage]", () => {
    it("no options: shows the message", async () => {
      host.options.set([]);
      trigger.click();
      await fixture.whenStable();
      expect(fixture.nativeElement.querySelector(".cube-select__empty").textContent).toContain("Nothing here");
    });
  });

  describe("show()", () => {
    it("selected option that is disabled: highlights the first enabled option", async () => {
      host.options.set([
        { label: "Off", value: 1, disabled: true },
        { label: "On", value: 2 },
      ]);

      host.control.setValue(1);
      await fixture.whenStable();

      trigger.click();
      await fixture.whenStable();

      expect(trigger.getAttribute("aria-expanded")).toBe("true");
      expect(trigger.getAttribute("aria-activedescendant")).toMatch(/-option-1$/);
    });

    it("options replaced after it, with a new list: leaves Enter without a selection", async () => {
      trigger.click();
      await fixture.whenStable();
      keydown("ArrowDown");

      host.options.set([{ label: "New", value: 9 }]);
      await fixture.whenStable();

      keydown("Enter");

      expect(host.control.value).toBeNull();
      expect(panel()).not.toBeNull();
    });
  });

  describe("[options]", () => {
    beforeEach(async () => {
      host.options.set([
        {
          label: "Odd",
          items: [
            { label: "One", value: 1 },
            { label: "Three", value: 3 },
          ],
        },
        { label: "Even", items: [{ label: "Two", value: 2 }] },
      ]);

      trigger.click();
      await fixture.whenStable();
    });

    it("replaced by new objects of the same values: keeps the highlight on the option", async () => {
      keydown("ArrowDown");
      host.options.set([
        { label: "Two", value: 2 },
        { label: "Uno", value: 1 },
        { label: "Tres", value: 3 },
      ]);

      await fixture.whenStable();
      expect(optionElements()[2].classList).toContain("cube-select__option--active");
      expect(trigger.getAttribute("aria-activedescendant")).toBe(optionElements()[2].id);
    });

    it("groups: renders labelled headings with the options in flat order", () => {
      const headings: string[] = Array.from(fixture.nativeElement.querySelectorAll(".cube-select__group")).map((el) => (el as HTMLElement).textContent?.trim());
      const groups: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll("[role='group']"));

      expect(headings).toEqual(["Odd", "Even"]);
      expect(groups).toHaveLength(2);
      expect(groups[0].getAttribute("aria-labelledby")).toBe(fixture.nativeElement.querySelector(".cube-select__group").id);
      expect(optionElements().map((el) => el.textContent?.trim())).toEqual(["One", "Three", "Two"]);
    });

    it("End and Enter across groups: selects the last option", async () => {
      keydown("End");
      keydown("Enter");
      await fixture.whenStable();
      expect(host.control.value).toBe(2);
      expect(trigger.textContent).toContain("Two");
    });

    it("replaced by new objects of the same values: keeps the option elements", async () => {
      const row = optionElements()[1];

      host.options.set([
        {
          label: "Odd",
          items: [
            { label: "One", value: 1 },
            { label: "Tres", value: 3 },
          ],
        },
        { label: "Even", items: [{ label: "Two", value: 2 }] },
      ]);

      await fixture.whenStable();
      expect(optionElements()[1]).toBe(row);
      expect(row.textContent).toContain("Tres");
    });
  });

  describe("blur", () => {
    it("required control without a value: marks the host invalid", async () => {
      expect(root().classList).not.toContain("cube-select--invalid");

      trigger.dispatchEvent(new Event("blur"));
      await fixture.whenStable();

      expect(host.control.touched).toBe(true);
      expect(root().classList).toContain("cube-select--invalid");
      expect(trigger.getAttribute("aria-invalid")).toBe("true");
    });

    it("focus moving to the filter input: keeps the control untouched", async () => {
      host.filter.set(true);
      await fixture.whenStable();
      trigger.click();
      await fixture.whenStable();

      trigger.dispatchEvent(new FocusEvent("blur", { relatedTarget: filterInput() }));
      await fixture.whenStable();
      expect(host.control.touched).toBe(false);
    });

    it("focus leaving through the filter input: marks the control touched", async () => {
      host.filter.set(true);
      await fixture.whenStable();
      trigger.click();
      await fixture.whenStable();

      filterInput().dispatchEvent(new FocusEvent("blur", { relatedTarget: document.body }));
      await fixture.whenStable();
      expect(host.control.touched).toBe(true);
    });
  });

  describe("[inputId]", () => {
    it("set: becomes the trigger id so an external label can reference it", () => {
      expect(trigger.id).toBe("external-select");
    });

    it("empty: generates the trigger id and links the label to it", async () => {
      host.inputId.set("");
      host.label.set("Number");
      await fixture.whenStable();

      expect(trigger.id).toMatch(/^cube-select-\d+-trigger$/);
      expect((fixture.nativeElement.querySelector(".cube-select__label") as HTMLLabelElement).control).toBe(trigger);
    });
  });

  describe("[ariaLabel]", () => {
    it("empty: leaves the attribute off the trigger", () => {
      expect(trigger.getAttribute("aria-label")).toBeNull();
    });

    it("set: labels the trigger", async () => {
      host.ariaLabel.set("Choose a number");
      await fixture.whenStable();
      expect(trigger.getAttribute("aria-label")).toBe("Choose a number");
    });
  });

  describe("[ariaLabelledBy]", () => {
    it("empty: leaves the attribute off the trigger", () => {
      expect(trigger.getAttribute("aria-labelledby")).toBeNull();
    });

    it("set: links the trigger to the label", async () => {
      host.ariaLabelledBy.set("some-id");
      await fixture.whenStable();
      expect(trigger.getAttribute("aria-labelledby")).toBe("some-id");
    });
  });

  describe("[size]", () => {
    it("by default: adds no size class", () => {
      expect(root().classList).not.toContain("cube-select--sm");
    });

    it("sm: adds the size class", async () => {
      host.size.set("sm");
      await fixture.whenStable();
      expect(root().classList).toContain("cube-select--sm");
    });

    it("sm changed to lg: replaces the size class", async () => {
      host.size.set("sm");
      await fixture.whenStable();

      host.size.set("lg");
      await fixture.whenStable();
      expect(root().classList).toContain("cube-select--lg");
      expect(root().classList).not.toContain("cube-select--sm");
    });
  });

  describe("[variant]", () => {
    it("by default: adds no variant class", () => {
      expect(root().classList).not.toContain("cube-select--variant-filled");
    });

    it("filled: adds the variant class", async () => {
      host.variant.set("filled");
      await fixture.whenStable();
      expect(root().classList).toContain("cube-select--variant-filled");
    });
  });

  describe("[block]", () => {
    it("true: adds the block class", async () => {
      host.block.set(true);
      await fixture.whenStable();
      expect(root().classList).toContain("cube-select--block");
    });
  });
});
