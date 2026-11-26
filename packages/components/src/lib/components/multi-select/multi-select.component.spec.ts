import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FormControl, ReactiveFormsModule, Validators } from "@angular/forms";
import { CubeSize, CubeVariant } from "../../interfaces/cube-size";
import { SelectOption, SelectOptionGroup } from "../../interfaces/select-option";
import { TextsService } from "../../services/texts.service";
import { MultiSelectComponent } from "./multi-select.component";
import { MultiSelectDisplay } from "./multi-select.types";

@Component({
  imports: [MultiSelectComponent, ReactiveFormsModule],
  template: `<cube-multi-select
    [options]="options()"
    [display]="display()"
    [filter]="filter()"
    [clearable]="true"
    [maxSelectedLabels]="maxSelectedLabels()"
    [selectedItemsLabel]="selectedItemsLabel()"
    [selectionLimit]="selectionLimit()"
    [compareWith]="compareWith()"
    [size]="size()"
    [variant]="variant()"
    [block]="block()"
    [label]="label()"
    [inputId]="inputId()"
    [ariaLabel]="ariaLabel()"
    [ariaLabelledBy]="ariaLabelledBy()"
    emptyFilterMessage="Nothing matches"
    emptyMessage="Nothing here"
    placeholder="Pick some"
    [formControl]="control"
    (selectionChange)="lastSelection = $event"
    (selectAllChange)="lastSelectAll = $event"
    (openedChange)="opened.push($event)" />`,
})
class HostComponent {
  public readonly options = signal<SelectOption<number>[] | SelectOptionGroup<number>[]>([
    { label: "One", value: 1 },
    { label: "Two", value: 2, disabled: true },
    { label: "Three", value: 3 },
    { label: "Four", value: 4 },
  ]);
  public readonly display = signal<MultiSelectDisplay>("comma");
  public readonly filter = signal(false);
  public readonly maxSelectedLabels = signal<number | null>(null);
  public readonly selectedItemsLabel = signal<string | null>(null);
  public readonly selectionLimit = signal<number | null>(null);
  public readonly compareWith = signal<(a: number, b: number) => boolean>((a, b) => a === b);
  public readonly size = signal<CubeSize>("md");
  public readonly variant = signal<CubeVariant>("outlined");
  public readonly block = signal(false);
  public readonly label = signal("");
  public readonly inputId = signal("external-multi");
  public readonly ariaLabel = signal("");
  public readonly ariaLabelledBy = signal("");
  public readonly control = new FormControl<number[]>([], { nonNullable: true, validators: [Validators.required] });
  public lastSelection: number[] | undefined;
  public lastSelectAll: boolean | undefined;
  public readonly opened: boolean[] = [];
}

describe("MultiSelectComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let trigger: HTMLButtonElement;

  const root = (): HTMLElement => fixture.nativeElement.querySelector("cube-multi-select");
  const panel = (): HTMLElement | null => fixture.nativeElement.querySelector(".cube-multi-select__panel");
  const optionElements = (): HTMLElement[] => Array.from(fixture.nativeElement.querySelectorAll(".cube-multi-select__option"));
  const labels = (): string[] => optionElements().map((el) => el.textContent?.trim() ?? "");
  const filterInput = (): HTMLInputElement => fixture.nativeElement.querySelector(".cube-multi-select__filter-input");
  const typeFilter = (text: string): void => {
    filterInput().value = text;
    filterInput().dispatchEvent(new Event("input", { bubbles: true }));
  };
  const toggle = (): HTMLButtonElement => fixture.nativeElement.querySelector(".cube-multi-select__toggle-all");
  const keydown = (key: string, init: KeyboardEventInit = {}): void => {
    trigger.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }));
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
    trigger = fixture.nativeElement.querySelector(".cube-multi-select__trigger");
  });

  describe("[placeholder]", () => {
    it("no value: shows the placeholder", () => {
      expect(trigger.textContent).toContain("Pick some");
    });
  });

  describe("form control", () => {
    it("value set from outside: shows the labels comma separated", async () => {
      host.control.setValue([3, 1]);
      await fixture.whenStable();
      expect(trigger.querySelector(".cube-multi-select__value")?.textContent).toBe("Three, One");
    });

    it("disabled: disables the trigger", async () => {
      host.control.disable();
      await fixture.whenStable();
      expect(trigger.disabled).toBe(true);
      expect(root().classList).toContain("cube-multi-select--disabled");
    });
  });

  describe("[maxSelectedLabels]", () => {
    it("more values than the maximum: collapses to the count label", async () => {
      host.maxSelectedLabels.set(1);
      host.control.setValue([1, 3]);
      await fixture.whenStable();
      expect(trigger.textContent).toContain("2 selected");
    });
  });

  describe("[selectedItemsLabel]", () => {
    beforeEach(() => {
      host.maxSelectedLabels.set(0);
      host.control.setValue([1, 3]);
    });

    it("text with {count}: shows it with the number of selected values", async () => {
      host.selectedItemsLabel.set("{count} roles picked");
      await fixture.whenStable();
      expect(trigger.textContent).toContain("2 roles picked");
    });

    it("null with German in use: shows the German count text", async () => {
      TestBed.inject(TextsService).use("de");
      await fixture.whenStable();
      expect(trigger.textContent).toContain("2 ausgewählt");
    });
  });

  describe("click", () => {
    it("closed panel: opens the panel with a check indicator per option and emits (openedChange)", async () => {
      expect(panel()).toBeNull();
      trigger.click();
      await fixture.whenStable();

      expect(panel()).not.toBeNull();
      expect(trigger.getAttribute("aria-expanded")).toBe("true");
      expect(labels()).toEqual(["One", "Two", "Three", "Four"]);
      expect(fixture.nativeElement.querySelectorAll(".cube-multi-select__option cube-check-indicator").length).toBe(4);
      expect(host.opened).toEqual([true]);
    });
  });

  describe("option click", () => {
    beforeEach(async () => {
      trigger.click();
      await fixture.whenStable();
    });

    it("unselected options: adds them in click order without closing the panel and emits (selectionChange)", async () => {
      optionElements()[0].click();
      optionElements()[2].click();
      await fixture.whenStable();
      expect(host.control.value).toEqual([1, 3]);
      expect(panel()).not.toBeNull();
      expect(host.lastSelection).toEqual([1, 3]);
    });

    it("selected option: removes it", async () => {
      optionElements()[0].click();
      optionElements()[2].click();
      await fixture.whenStable();

      optionElements()[0].click();
      await fixture.whenStable();
      expect(host.control.value).toEqual([3]);
    });

    it("disabled option: keeps the value", async () => {
      optionElements()[2].click();
      await fixture.whenStable();

      optionElements()[1].click();
      await fixture.whenStable();
      expect(host.control.value).toEqual([3]);
    });
  });

  describe("select all click", () => {
    beforeEach(async () => {
      trigger.click();
      await fixture.whenStable();
    });

    it("nothing selected: selects every enabled option and emits (selectAllChange)", async () => {
      toggle().click();
      await fixture.whenStable();
      expect(host.control.value).toEqual([1, 3, 4]);
      expect(toggle().getAttribute("aria-checked")).toBe("true");
      expect(host.lastSelectAll).toBe(true);
    });

    it("everything selected: deselects every option and emits (selectAllChange)", async () => {
      toggle().click();
      await fixture.whenStable();

      toggle().click();
      await fixture.whenStable();
      expect(host.control.value).toEqual([]);
      expect(host.lastSelectAll).toBe(false);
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
  });

  describe("pointerenter", () => {
    it("on an option of 100 with 50 selected: runs no compareWith", async () => {
      let compares = 0;

      host.compareWith.set((a, b) => {
        compares++;

        return a === b;
      });

      host.options.set(Array.from({ length: 100 }, (_, i) => ({ label: `Option ${i}`, value: i })));
      host.control.setValue(Array.from({ length: 50 }, (_, i) => i));
      trigger.click();
      await fixture.whenStable();
      compares = 0;

      optionElements()[60].dispatchEvent(new Event("pointerenter"));
      await fixture.whenStable();
      expect(optionElements()[60].classList).toContain("cube-multi-select__option--active");
      expect(compares).toBe(0);
    });
  });

  describe("[display]", () => {
    const chips = (): HTMLElement[] => Array.from(fixture.nativeElement.querySelectorAll(".cube-multi-select__chip"));

    beforeEach(async () => {
      host.display.set("chip");
      host.control.setValue([1, 4]);
      await fixture.whenStable();
    });

    it("chip: renders a chip per value", () => {
      expect(chips().map((chip) => chip.querySelector(".cube-multi-select__chip-label")?.textContent)).toEqual(["One", "Four"]);
    });

    it("chip remove click: removes its value without opening the panel", async () => {
      (chips()[0].querySelector(".cube-multi-select__chip-remove") as HTMLElement).click();
      await fixture.whenStable();
      expect(host.control.value).toEqual([4]);
      expect(panel()).toBeNull();
    });

    it("chip with options replaced by new objects of the same values: keeps the chip element", async () => {
      const chip = chips()[0];

      host.options.set([
        { label: "Uno", value: 1 },
        { label: "Cuatro", value: 4 },
      ]);

      await fixture.whenStable();
      expect(chips()[0]).toBe(chip);
      expect(chip.textContent).toContain("Uno");
    });
  });

  describe("[clearable]", () => {
    it("clear button: resets the form control and emits (selectionChange)", async () => {
      host.control.setValue([1, 3]);
      await fixture.whenStable();

      (fixture.nativeElement.querySelector(".cube-multi-select__clear") as HTMLElement).click();
      await fixture.whenStable();
      expect(host.control.value).toEqual([]);
      expect(host.lastSelection).toEqual([]);
    });
  });

  describe("keydown", () => {
    it("ArrowDown on a closed panel: opens it on the first enabled option", async () => {
      keydown("ArrowDown");
      await fixture.whenStable();
      expect(panel()).not.toBeNull();
      expect(optionElements()[0].classList).toContain("cube-multi-select__option--active");
    });

    it("ArrowDown on the open panel: skips disabled options", async () => {
      keydown("ArrowDown");
      await fixture.whenStable();

      keydown("ArrowDown");
      await fixture.whenStable();
      expect(optionElements()[2].classList).toContain("cube-multi-select__option--active");
      expect(trigger.getAttribute("aria-activedescendant")).toBe(optionElements()[2].id);
    });

    it("Enter and Space: toggle the active option without closing the panel", async () => {
      keydown("ArrowDown");
      await fixture.whenStable();

      keydown("ArrowDown");
      await fixture.whenStable();

      keydown("Enter");
      keydown("End");
      keydown(" ");
      await fixture.whenStable();
      expect(host.control.value).toEqual([3, 4]);
      expect(panel()).not.toBeNull();
    });

    it("Ctrl+A: selects every enabled option", async () => {
      host.control.setValue([3, 4]);
      keydown("ArrowDown");
      await fixture.whenStable();

      keydown("a", { ctrlKey: true });
      await fixture.whenStable();
      expect(host.control.value).toEqual([1, 3, 4]);
    });

    it("Escape: closes the panel with the focus back on the trigger and emits (openedChange)", async () => {
      keydown("ArrowDown");
      await fixture.whenStable();

      keydown("Escape");
      await fixture.whenStable();
      expect(panel()).toBeNull();
      expect(document.activeElement).toBe(trigger);
      expect(host.opened).toEqual([true, false]);
    });

    it("Backspace on a closed panel: removes the last value", async () => {
      host.control.setValue([1, 3]);
      await fixture.whenStable();

      keydown("Backspace");
      await fixture.whenStable();
      expect(host.control.value).toEqual([1]);
    });

    it("Backspace with a last value that has no option or a disabled one: removes the last value the user can see", async () => {
      host.control.setValue([1, 3, 2, 99]);
      await fixture.whenStable();

      keydown("Backspace");
      await fixture.whenStable();

      expect(host.control.value).toEqual([1, 2, 99]);
    });

    it("Backspace with only hidden or disabled values: changes nothing", async () => {
      host.control.setValue([2, 99]);
      await fixture.whenStable();

      keydown("Backspace");
      await fixture.whenStable();

      expect(host.control.value).toEqual([2, 99]);
    });

    it("selection limit reached: keeps limit-disabled options reachable and skips disabled ones", async () => {
      const active = (): HTMLElement | null => fixture.nativeElement.querySelector(".cube-multi-select__option--active");

      host.selectionLimit.set(1);
      host.control.setValue([1]);
      await fixture.whenStable();

      keydown("ArrowDown");
      await fixture.whenStable();
      expect(active()?.textContent?.trim()).toBe("One");

      keydown("ArrowDown");
      await fixture.whenStable();
      expect(active()?.textContent?.trim()).toBe("Three");
      expect(active()?.classList).toContain("cube-multi-select__option--disabled");
      expect(trigger.getAttribute("aria-activedescendant")).toBe(active()?.id);

      keydown("ArrowDown");
      await fixture.whenStable();
      expect(active()?.textContent?.trim()).toBe("Four");
    });

    it("disabled: keeps the panel closed", async () => {
      host.control.disable();
      await fixture.whenStable();

      keydown("ArrowDown");
      await fixture.whenStable();
      expect(panel()).toBeNull();
    });
  });

  describe("[filter]", () => {
    beforeEach(async () => {
      host.filter.set(true);
      await fixture.whenStable();
      trigger.click();
      await fixture.whenStable();
    });

    it("query: keeps the options with a matching label", async () => {
      typeFilter("t");
      await fixture.whenStable();
      expect(labels()).toEqual(["Two", "Three"]);
    });

    it("query without a match: shows the empty filter message", async () => {
      typeFilter("zzz");
      await fixture.whenStable();
      expect(fixture.nativeElement.querySelector(".cube-multi-select__empty").textContent).toContain("Nothing matches");
    });
  });

  describe("[emptyMessage]", () => {
    it("no options: shows the message", async () => {
      host.options.set([]);
      trigger.click();
      await fixture.whenStable();
      expect(fixture.nativeElement.querySelector(".cube-multi-select__empty").textContent).toContain("Nothing here");
    });
  });

  describe("[selectionLimit]", () => {
    beforeEach(async () => {
      host.selectionLimit.set(2);
      trigger.click();
      await fixture.whenStable();

      optionElements()[0].click();
      optionElements()[2].click();
      await fixture.whenStable();
    });

    it("limit reached: marks the host and select all with only the unselected options disabled", () => {
      expect(host.control.value).toEqual([1, 3]);
      expect(root().classList).toContain("cube-multi-select--limit-reached");
      expect(toggle().getAttribute("aria-checked")).toBe("true");
      expect(optionElements()[3].getAttribute("aria-disabled")).toBe("true");
      expect(optionElements()[3].classList).toContain("cube-multi-select__option--disabled");
      expect(optionElements()[0].getAttribute("aria-disabled")).toBeNull();
    });

    it("select all at the limit: deselects the options and emits (selectAllChange)", async () => {
      host.control.setValue([3, 4]);
      await fixture.whenStable();

      toggle().click();
      await fixture.whenStable();
      expect(host.control.value).toEqual([]);
      expect(host.lastSelectAll).toBe(false);
    });

    it("select all below the limit with a later option selected: keeps that option", async () => {
      host.control.setValue([4]);
      await fixture.whenStable();

      toggle().click();
      await fixture.whenStable();
      expect(host.control.value).toEqual([1, 4]);
      expect(host.lastSelectAll).toBe(true);
    });

    it("click on a limit-disabled option: keeps the value", async () => {
      optionElements()[3].click();
      await fixture.whenStable();
      expect(host.control.value).toEqual([1, 3]);
    });

    it("value deselected below the limit: clears the limit state", async () => {
      optionElements()[0].click();
      await fixture.whenStable();
      expect(host.control.value).toEqual([3]);
      expect(root().classList).not.toContain("cube-multi-select--limit-reached");
    });

    it("select all below the limit: stops at the limit", async () => {
      optionElements()[0].click();
      await fixture.whenStable();

      // Select all stops at the limit (visible order).
      toggle().click();
      await fixture.whenStable();
      expect(host.control.value).toEqual([1, 3]);
    });
  });

  describe("[compareWith]", () => {
    beforeEach(async () => {
      // Asymmetric comparator: only matches when the option value is the model value times 10.
      host.compareWith.set((optionValue, modelValue) => optionValue === modelValue * 10);
      host.options.set([
        { label: "Ten", value: 10 },
        { label: "Thirty", value: 30 },
        { label: "Forty", value: 40 },
      ]);

      host.control.setValue([1, 3]);
      await fixture.whenStable();
    });

    it("model values: resolves the labels as (optionValue, modelValue)", () => {
      expect(trigger.querySelector(".cube-multi-select__value")?.textContent).toBe("Ten, Thirty");
    });

    it("open panel: marks the selected options as (optionValue, modelValue)", async () => {
      trigger.click();
      await fixture.whenStable();
      expect(optionElements()[0].getAttribute("aria-selected")).toBe("true");
      expect(optionElements()[2].getAttribute("aria-selected")).toBe("false");
    });

    it("option click: removes the value as (optionValue, modelValue)", async () => {
      trigger.click();
      await fixture.whenStable();

      optionElements()[0].click();
      await fixture.whenStable();
      expect(host.control.value).toEqual([3]);
    });

    it("chip remove click: removes the value as (optionValue, modelValue)", async () => {
      host.control.setValue([3]);
      host.display.set("chip");
      await fixture.whenStable();
      (fixture.nativeElement.querySelector(".cube-multi-select__chip-remove") as HTMLElement).click();
      await fixture.whenStable();
      expect(host.control.value).toEqual([]);
    });
  });

  describe("blur", () => {
    it("required control without a value: marks the host invalid", async () => {
      expect(root().classList).not.toContain("cube-multi-select--invalid");

      trigger.dispatchEvent(new Event("blur"));
      await fixture.whenStable();
      expect(host.control.touched).toBe(true);
      expect(root().classList).toContain("cube-multi-select--invalid");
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
    it("set: becomes the trigger id", () => {
      expect(trigger.id).toBe("external-multi");
    });

    it("empty: generates the trigger id and links the label to it", async () => {
      host.inputId.set("");
      host.label.set("Numbers");
      await fixture.whenStable();

      expect(trigger.id).toMatch(/^cube-multi-select-\d+-trigger$/);
      expect((fixture.nativeElement.querySelector(".cube-multi-select__label") as HTMLLabelElement).control).toBe(trigger);
    });
  });

  describe("[ariaLabel]", () => {
    it("empty: leaves the attribute off the trigger", () => {
      expect(trigger.getAttribute("aria-label")).toBeNull();
    });

    it("set: labels the trigger", async () => {
      host.ariaLabel.set("Roles");
      await fixture.whenStable();
      expect(trigger.getAttribute("aria-label")).toBe("Roles");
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
    it("sm: adds the size class", async () => {
      host.size.set("sm");
      await fixture.whenStable();
      expect(root().classList).toContain("cube-multi-select--sm");
    });

    it("sm changed to lg: replaces the size class", async () => {
      host.size.set("sm");
      await fixture.whenStable();

      host.size.set("lg");
      await fixture.whenStable();
      expect(root().classList).toContain("cube-multi-select--lg");
      expect(root().classList).not.toContain("cube-multi-select--sm");
    });
  });

  describe("[variant]", () => {
    it("filled: adds the variant class", async () => {
      host.variant.set("filled");
      await fixture.whenStable();
      expect(root().classList).toContain("cube-multi-select--variant-filled");
    });
  });

  describe("[block]", () => {
    it("true: adds the block class", async () => {
      host.block.set(true);
      await fixture.whenStable();
      expect(root().classList).toContain("cube-multi-select--block");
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
        {
          label: "Even",
          items: [
            { label: "Two", value: 2 },
            { label: "Four", value: 4 },
          ],
        },
      ]);

      trigger.click();
      await fixture.whenStable();
    });

    it("groups: renders labelled headings with the options in flat order", () => {
      const groups: string[] = Array.from(fixture.nativeElement.querySelectorAll(".cube-multi-select__group")).map((el) =>
        (el as HTMLElement).textContent?.trim(),
      );

      const wrappers: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('[role="group"]'));

      expect(groups).toEqual(["Odd", "Even"]);
      expect(wrappers.map((el) => document.getElementById(el.getAttribute("aria-labelledby")!)?.textContent?.trim())).toEqual(["Odd", "Even"]);
      expect(labels()).toEqual(["One", "Three", "Two", "Four"]);
    });

    it("click on an option in a group: selects it by its flat position", async () => {
      optionElements()[3].click();
      await fixture.whenStable();
      expect(host.control.value).toEqual([4]);
    });

    it("replaced by new objects of the same values: keeps the option elements and the selection", async () => {
      host.control.setValue([3]);
      await fixture.whenStable();

      const row = optionElements()[1];

      host.options.set([
        {
          label: "Odd",
          items: [
            { label: "Uno", value: 1 },
            { label: "Tres", value: 3 },
          ],
        },
        {
          label: "Even",
          items: [
            { label: "Two", value: 2 },
            { label: "Four", value: 4 },
          ],
        },
      ]);

      await fixture.whenStable();
      expect(optionElements()[1]).toBe(row);
      expect(row.textContent).toContain("Tres");
      expect(row.getAttribute("aria-selected")).toBe("true");
    });
  });
});
