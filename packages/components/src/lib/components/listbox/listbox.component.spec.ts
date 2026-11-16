import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FormControl, ReactiveFormsModule, Validators } from "@angular/forms";
import { CubeSize, CubeVariant } from "../../interfaces/cube-size";
import { SelectOption, SelectOptionGroup } from "../../interfaces/select-option";
import { ListboxComponent } from "./listbox.component";
import { ListboxValue } from "./listbox.types";

@Component({
  imports: [ListboxComponent, ReactiveFormsModule],
  template: `<cube-listbox
    [options]="options()"
    [multiple]="multiple()"
    [checkbox]="checkbox()"
    [filter]="filter()"
    [metaKeySelection]="metaKeySelection()"
    [compareWith]="compareWith()"
    [size]="size()"
    [variant]="variant()"
    [block]="block()"
    [inputId]="inputId()"
    [ariaLabel]="ariaLabel()"
    [ariaLabelledBy]="ariaLabelledBy()"
    [formControl]="control"
    (selectionChange)="lastSelection = $event"
    (selectAllChange)="lastSelectAll = $event" />`,
})
class HostComponent {
  public readonly options = signal<SelectOption<number>[] | SelectOptionGroup<number>[]>([
    { label: "One", value: 1 },
    { label: "Two", value: 2, disabled: true },
    { label: "Three", value: 3 },
    { label: "Four", value: 4 },
  ]);
  public readonly multiple = signal(false);
  public readonly checkbox = signal(false);
  public readonly filter = signal(false);
  public readonly metaKeySelection = signal(false);
  public readonly compareWith = signal<(a: number, b: number) => boolean>((a, b) => a === b);
  public readonly size = signal<CubeSize>("md");
  public readonly variant = signal<CubeVariant>("outlined");
  public readonly block = signal(false);
  public readonly inputId = signal("external-list");
  public readonly ariaLabel = signal("");
  public readonly ariaLabelledBy = signal("");
  public readonly control = new FormControl<ListboxValue<number>>(null, { validators: [Validators.required] });
  public lastSelection: ListboxValue<number> | undefined;
  public lastSelectAll: boolean | undefined;
}

describe("ListboxComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;

  const root = (): HTMLElement => fixture.nativeElement.querySelector("cube-listbox");
  const list = (): HTMLElement => fixture.nativeElement.querySelector(".cube-listbox__list");
  const optionElements = (): HTMLElement[] => Array.from(fixture.nativeElement.querySelectorAll(".cube-listbox__option"));
  const labels = (): string[] => optionElements().map((el) => el.textContent?.trim() ?? "");
  const keydown = (key: string, init: KeyboardEventInit = {}): void => {
    list().dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }));
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
  });

  describe("[options]", () => {
    const setGroups = async (): Promise<void> => {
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

      await fixture.whenStable();
    };

    it("by default: renders a listbox with the labels", () => {
      expect(labels()).toEqual(["One", "Two", "Three", "Four"]);
      expect(list().getAttribute("role")).toBe("listbox");
    });

    it("groups: renders labelled headings with the options in flat order", async () => {
      await setGroups();

      const groups: string[] = Array.from(fixture.nativeElement.querySelectorAll(".cube-listbox__group")).map((el) => (el as HTMLElement).textContent?.trim());

      expect(groups).toEqual(["Odd", "Even"]);
      const wrappers: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('[role="group"]'));

      expect(wrappers.map((el) => document.getElementById(el.getAttribute("aria-labelledby")!)?.textContent?.trim())).toEqual(["Odd", "Even"]);
      expect(labels()).toEqual(["One", "Three", "Two", "Four"]);
    });

    it("groups, option click: selects the option at the flat index", async () => {
      await setGroups();

      optionElements()[2].click();
      await fixture.whenStable();
      expect(host.control.value).toBe(2);
    });

    it("replaced by new objects of the same values: keeps the option elements and the selection", async () => {
      host.control.setValue(3);
      await fixture.whenStable();

      const row = optionElements()[2];

      host.options.set([
        { label: "One", value: 1 },
        { label: "Two", value: 2 },
        { label: "Tres", value: 3 },
        { label: "Four", value: 4 },
      ]);

      await fixture.whenStable();
      expect(optionElements()[2]).toBe(row);
      expect(row.textContent).toContain("Tres");
      expect(row.getAttribute("aria-selected")).toBe("true");
    });

    it("two options with an equal value in a new order: renders the new order", async () => {
      const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);

      host.options.set([
        { label: "First", value: 1 },
        { label: "Second", value: 1 },
        { label: "Third", value: 2 },
      ]);

      await fixture.whenStable();

      host.options.set([
        { label: "Third", value: 2 },
        { label: "Second", value: 1 },
        { label: "First", value: 1 },
      ]);

      await fixture.whenStable();
      expect(labels()).toEqual(["Third", "Second", "First"]);
      warn.mockRestore();
    });
  });

  describe("pointerenter", () => {
    it("on an option of 100 with 50 selected: runs no compareWith", async () => {
      let compares = 0;

      host.compareWith.set((a, b) => {
        compares++;

        return a === b;
      });

      host.multiple.set(true);
      host.options.set(Array.from({ length: 100 }, (_, i) => ({ label: `Option ${i}`, value: i })));
      host.control.setValue(Array.from({ length: 50 }, (_, i) => i));
      await fixture.whenStable();
      compares = 0;

      optionElements()[60].dispatchEvent(new Event("pointerenter"));
      await fixture.whenStable();
      expect(optionElements()[60].classList).toContain("cube-listbox__option--active");
      expect(compares).toBe(0);
    });
  });

  describe("form control", () => {
    it("value set from outside: marks the option as selected", async () => {
      host.control.setValue(3);
      await fixture.whenStable();

      expect(optionElements()[2].classList).toContain("cube-listbox__option--selected");
      expect(optionElements()[2].getAttribute("aria-selected")).toBe("true");
    });

    it("disabled: marks the host and takes the list out of the tab order", async () => {
      host.control.disable();
      await fixture.whenStable();
      expect(root().classList).toContain("cube-listbox--disabled");
      expect(list().getAttribute("tabindex")).toBe("-1");
    });

    it("disabled: ignores option clicks", async () => {
      host.control.disable();
      await fixture.whenStable();

      optionElements()[0].click();
      await fixture.whenStable();
      expect(host.control.value).toBeNull();
    });

    it("touched and invalid: marks the host invalid", async () => {
      expect(root().classList).not.toContain("cube-listbox--invalid");

      list().dispatchEvent(new Event("blur"));
      await fixture.whenStable();
      expect(host.control.touched).toBe(true);
      expect(root().classList).toContain("cube-listbox--invalid");
    });
  });

  describe("click", () => {
    it("disabled option: keeps the value", async () => {
      optionElements()[1].click();
      await fixture.whenStable();
      expect(host.control.value).toBeNull();
    });

    it("enabled option: selects it", async () => {
      optionElements()[3].click();
      await fixture.whenStable();
      expect(host.control.value).toBe(4);
      expect(host.lastSelection).toBe(4);
    });
  });

  describe("[multiple]", () => {
    beforeEach(async () => {
      host.multiple.set(true);
      await fixture.whenStable();
    });

    it("by default: marks the list as multiselectable", () => {
      expect(list().getAttribute("aria-multiselectable")).toBe("true");
    });

    it("option clicks: collect the values in an array", async () => {
      optionElements()[0].click();
      optionElements()[2].click();
      await fixture.whenStable();
      expect(host.control.value).toEqual([1, 3]);
    });

    it("click on a selected option: removes its value", async () => {
      optionElements()[0].click();
      optionElements()[2].click();
      await fixture.whenStable();

      optionElements()[0].click();
      await fixture.whenStable();
      expect(host.control.value).toEqual([3]);
      expect(host.lastSelection).toEqual([3]);
    });

    it("Shift+ArrowDown: extends the selection to the next option", async () => {
      list().focus();
      keydown(" ");
      keydown("ArrowDown", { shiftKey: true });
      await fixture.whenStable();
      expect(host.control.value).toEqual([1, 3]);
    });

    it("Ctrl+A: selects every enabled option", async () => {
      list().focus();
      keydown(" ");
      keydown("ArrowDown", { shiftKey: true });
      await fixture.whenStable();

      keydown("a", { ctrlKey: true });
      await fixture.whenStable();
      expect(host.control.value).toEqual([1, 3, 4]);
    });

    it("Ctrl+A with everything selected: clears the selection", async () => {
      list().focus();
      keydown("a", { ctrlKey: true });
      await fixture.whenStable();

      keydown("a", { ctrlKey: true });
      await fixture.whenStable();
      expect(host.control.value).toEqual([]);
    });
  });

  describe("[checkbox]", () => {
    it("multiple: renders a check indicator per option", async () => {
      host.multiple.set(true);
      host.checkbox.set(true);
      await fixture.whenStable();

      expect(fixture.nativeElement.querySelectorAll(".cube-listbox__option cube-check-indicator").length).toBe(4);
    });
  });

  describe("[showToggleAll]", () => {
    const toggle = (): HTMLButtonElement => fixture.nativeElement.querySelector(".cube-listbox__toggle-all");

    beforeEach(async () => {
      host.multiple.set(true);
      await fixture.whenStable();
    });

    it("click: selects every enabled option and reports it", async () => {
      toggle().click();
      await fixture.whenStable();
      expect(host.control.value).toEqual([1, 3, 4]);
      expect(toggle().getAttribute("aria-checked")).toBe("true");
      expect(host.lastSelectAll).toBe(true);
    });

    it("second click: clears the selection and reports it", async () => {
      toggle().click();
      await fixture.whenStable();

      toggle().click();
      await fixture.whenStable();
      expect(host.control.value).toEqual([]);
      expect(host.lastSelectAll).toBe(false);
    });
  });

  describe("focus", () => {
    it("by default: activates the first option", async () => {
      list().focus();
      await fixture.whenStable();
      expect(optionElements()[0].classList).toContain("cube-listbox__option--active");
    });
  });

  describe("keydown", () => {
    beforeEach(async () => {
      list().focus();
      await fixture.whenStable();
    });

    it("second character typed right after the first: stays on the option while it still matches", async () => {
      host.options.set([
        { label: "Apple", value: 1 },
        { label: "Bear", value: 2 },
        { label: "Beet", value: 3 },
        { label: "Cat", value: 4 },
      ]);

      await fixture.whenStable();

      keydown("b");
      keydown("e");
      await fixture.whenStable();

      expect(optionElements()[1].classList).toContain("cube-listbox__option--active");
    });

    it("same character typed twice: moves on to the next option starting with it", async () => {
      host.options.set([
        { label: "Apple", value: 1 },
        { label: "Bear", value: 2 },
        { label: "Beet", value: 3 },
        { label: "Cat", value: 4 },
      ]);

      await fixture.whenStable();

      keydown("b");
      keydown("b");
      await fixture.whenStable();

      expect(optionElements()[2].classList).toContain("cube-listbox__option--active");
    });

    it("ArrowDown: skips the disabled option", async () => {
      keydown("ArrowDown");
      await fixture.whenStable();
      expect(optionElements()[2].classList).toContain("cube-listbox__option--active");
      expect(list().getAttribute("aria-activedescendant")).toBe(optionElements()[2].id);
    });

    it("Enter: selects the active option", async () => {
      keydown("ArrowDown");
      await fixture.whenStable();

      keydown("Enter");
      await fixture.whenStable();
      expect(host.control.value).toBe(3);
    });

    it("Space: selects the active option", async () => {
      keydown("End");
      keydown(" ");
      await fixture.whenStable();
      expect(host.control.value).toBe(4);
    });

    it("Home: activates the first option", async () => {
      keydown("End");
      keydown("Home");
      await fixture.whenStable();
      expect(optionElements()[0].classList).toContain("cube-listbox__option--active");
    });

    it("printable key: jumps to the matching option", async () => {
      keydown("f");
      await fixture.whenStable();
      expect(optionElements()[3].classList).toContain("cube-listbox__option--active");
    });
  });

  describe("[metaKeySelection]", () => {
    beforeEach(async () => {
      host.multiple.set(true);
      host.metaKeySelection.set(true);
      await fixture.whenStable();

      optionElements()[0].click();
      optionElements()[2].click();
      await fixture.whenStable();
    });

    it("plain clicks: replace the selection", () => {
      expect(host.control.value).toEqual([3]);
    });

    it("Ctrl+click: adds the option", async () => {
      optionElements()[3].dispatchEvent(new MouseEvent("click", { bubbles: true, ctrlKey: true }));
      await fixture.whenStable();
      expect(host.control.value).toEqual([3, 4]);
    });

    it("Meta+click on a selected option: removes it", async () => {
      optionElements()[3].dispatchEvent(new MouseEvent("click", { bubbles: true, ctrlKey: true }));
      await fixture.whenStable();

      optionElements()[2].dispatchEvent(new MouseEvent("click", { bubbles: true, metaKey: true }));
      await fixture.whenStable();
      expect(host.control.value).toEqual([4]);
    });
  });

  describe("[compareWith]", () => {
    it("asymmetric comparator: receives the option value first and the model value second", async () => {
      // Asymmetric comparator: only matches when the option value is the model value times 10.
      host.compareWith.set((optionValue, modelValue) => optionValue === modelValue * 10);
      host.multiple.set(true);
      host.options.set([
        { label: "Ten", value: 10 },
        { label: "Thirty", value: 30 },
      ]);

      host.control.setValue([1, 3]);
      await fixture.whenStable();
      expect(optionElements().map((el) => el.getAttribute("aria-selected"))).toEqual(["true", "true"]);

      optionElements()[0].click();
      await fixture.whenStable();
      expect(host.control.value).toEqual([3]);
    });
  });

  describe("[filter]", () => {
    let input: HTMLInputElement;

    beforeEach(async () => {
      host.filter.set(true);
      await fixture.whenStable();
      input = fixture.nativeElement.querySelector(".cube-listbox__filter-input");
    });

    it("text with matches: keeps the matching options with the first enabled one active", async () => {
      input.value = "t";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      await fixture.whenStable();
      expect(labels()).toEqual(["Two", "Three"]);
      expect(optionElements()[1].classList).toContain("cube-listbox__option--active");
    });

    it("text without a match: shows the empty filter message", async () => {
      input.value = "zzz";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      await fixture.whenStable();
      expect(labels()).toEqual([]);
      expect(fixture.nativeElement.querySelector(".cube-listbox__empty").textContent).toContain("No results found");
    });
  });

  describe("blur", () => {
    let input: HTMLInputElement;

    beforeEach(async () => {
      host.filter.set(true);
      await fixture.whenStable();
      input = fixture.nativeElement.querySelector(".cube-listbox__filter-input");
    });

    it("focus moving to the filter input: leaves the control untouched", async () => {
      list().dispatchEvent(new FocusEvent("blur", { relatedTarget: input }));
      await fixture.whenStable();
      expect(host.control.touched).toBe(false);
    });

    it("focus leaving the component: marks the control touched", async () => {
      input.dispatchEvent(new FocusEvent("blur", { relatedTarget: document.body }));
      await fixture.whenStable();
      expect(host.control.touched).toBe(true);
    });
  });

  describe("[inputId]", () => {
    it("set: becomes the id of the list", () => {
      expect(list().id).toBe("external-list");
    });

    it("empty: generates the list id and points the search box at it", async () => {
      host.inputId.set("");
      host.filter.set(true);
      await fixture.whenStable();

      expect(list().id).toMatch(/^cube-listbox-\d+-list$/);
      expect(fixture.nativeElement.querySelector(".cube-listbox__filter-input").getAttribute("aria-controls")).toBe(list().id);
    });
  });

  describe("[ariaLabel]", () => {
    it("empty: leaves the attribute out", () => {
      expect(list().getAttribute("aria-label")).toBeNull();
    });

    it("set: exposes it on the list", async () => {
      host.ariaLabel.set("Roles");
      await fixture.whenStable();
      expect(list().getAttribute("aria-label")).toBe("Roles");
    });
  });

  describe("[ariaLabelledBy]", () => {
    it("empty: leaves the attribute out", () => {
      expect(list().getAttribute("aria-labelledby")).toBeNull();
    });

    it("set: exposes it on the list", async () => {
      host.ariaLabelledBy.set("some-id");
      await fixture.whenStable();
      expect(list().getAttribute("aria-labelledby")).toBe("some-id");
    });
  });

  describe("[size]", () => {
    it("sm: adds the size class", async () => {
      host.size.set("sm");
      await fixture.whenStable();
      expect(root().classList).toContain("cube-listbox--sm");
    });

    it("changed size: replaces the size class", async () => {
      host.size.set("sm");
      await fixture.whenStable();

      host.size.set("lg");
      await fixture.whenStable();
      expect(root().classList).toContain("cube-listbox--lg");
      expect(root().classList).not.toContain("cube-listbox--sm");
    });
  });

  describe("[variant]", () => {
    it("filled: adds the variant class", async () => {
      host.variant.set("filled");
      await fixture.whenStable();
      expect(root().classList).toContain("cube-listbox--variant-filled");
    });
  });

  describe("[block]", () => {
    it("true: adds the block class", async () => {
      host.block.set(true);
      await fixture.whenStable();
      expect(root().classList).toContain("cube-listbox--block");
    });
  });

  describe("[emptyMessage]", () => {
    it("no options: shows the message", async () => {
      host.options.set([]);
      await fixture.whenStable();
      expect(fixture.nativeElement.querySelector(".cube-listbox__empty").textContent).toContain("No options");
    });
  });
});
