import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FormControl, ReactiveFormsModule, Validators } from "@angular/forms";
import { CubeSize, CubeVariant } from "../../interfaces/cube-size";
import { SelectOption } from "../../interfaces/select-option";
import { AutoCompleteOptionTemplateDirective } from "./autocomplete-option-template.directive";
import { AutoCompleteComponent } from "./autocomplete.component";
import { AutoCompleteValue } from "./autocomplete.types";

const COUNTRIES: SelectOption<string>[] = [
  { label: "Germany", value: "de" },
  { label: "Georgia", value: "ge", disabled: true },
  { label: "Ghana", value: "gh" },
  { label: "Greece", value: "gr" },
];

@Component({
  imports: [AutoCompleteComponent, AutoCompleteOptionTemplateDirective, ReactiveFormsModule],
  template: `<cube-autocomplete
    [suggestions]="suggestions()"
    [multiple]="multiple()"
    [forceSelection]="forceSelection()"
    [completeOnFocus]="completeOnFocus()"
    [autoHighlight]="autoHighlight()"
    [readonly]="readonly()"
    [maxlength]="maxlength()"
    [minLength]="minLength()"
    [dropdown]="true"
    [clearable]="true"
    [loading]="loading()"
    [delay]="0"
    [size]="size()"
    [variant]="variant()"
    [block]="block()"
    [label]="label()"
    [inputId]="inputId()"
    [ariaLabel]="ariaLabel()"
    [ariaLabelledBy]="ariaLabelledBy()"
    [displayWith]="displayWith"
    [compareWith]="compareWith()"
    [formControl]="control"
    (queryChange)="onSearch($event)"
    (selectionChange)="lastSelection = $event"
    (openedChange)="opened.push($event)"
    (clear)="cleared = cleared + 1">
    @if (useTemplate()) {
      <ng-template cubeAutoCompleteOption [cubeAutoCompleteOptionOf]="suggestions()" let-option let-index="index">
        <em class="custom-option">{{ index }}:{{ option.value }}</em>
      </ng-template>
    }
  </cube-autocomplete>`,
})
class HostComponent {
  public readonly suggestions = signal<SelectOption<string>[]>([]);
  public readonly multiple = signal(false);
  public readonly forceSelection = signal(false);
  public readonly completeOnFocus = signal(false);
  public readonly autoHighlight = signal(true);
  public readonly readonly = signal(false);
  public readonly maxlength = signal<number | null>(null);
  public readonly minLength = signal(1);
  public readonly loading = signal(false);
  public readonly useTemplate = signal(false);
  public readonly size = signal<CubeSize>("md");
  public readonly variant = signal<CubeVariant>("outlined");
  public readonly block = signal(false);
  public readonly label = signal("");
  public readonly inputId = signal("external-ac");
  public readonly ariaLabel = signal("");
  public readonly ariaLabelledBy = signal("");
  public readonly compareWith = signal<(a: string, b: string) => boolean>((a, b) => a === b);
  /** When set, the search mutates this array in place and re-sets the same reference. */
  public sameReference: SelectOption<string>[] | null = null;
  public readonly control = new FormControl<AutoCompleteValue<string>>(null, { validators: [Validators.required] });
  public readonly queries: string[] = [];
  public readonly opened: boolean[] = [];
  public lastSelection: AutoCompleteValue<string> | undefined;
  public cleared = 0;
  public readonly displayWith = (value: string): string => `code:${value}`;

  public onSearch(query: string): void {
    this.queries.push(query);
    const prefix = query.toLowerCase();
    const result = COUNTRIES.filter((country) => country.label.toLowerCase().startsWith(prefix));

    if (this.sameReference) {
      this.sameReference.splice(0, this.sameReference.length, ...result);
      this.suggestions.set(this.sameReference);
    } else {
      this.suggestions.set(result);
    }
  }
}

describe("AutoCompleteComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let input: HTMLInputElement;

  const root = (): HTMLElement => fixture.nativeElement.querySelector("cube-autocomplete");
  const panel = (): HTMLElement | null => fixture.nativeElement.querySelector(".cube-autocomplete__panel");
  const optionElements = (): HTMLElement[] => Array.from(fixture.nativeElement.querySelectorAll(".cube-autocomplete__option"));
  const labels = (): string[] => optionElements().map((el) => el.textContent?.trim() ?? "");
  const chips = (): HTMLElement[] => Array.from(fixture.nativeElement.querySelectorAll(".cube-autocomplete__chip"));
  const keydown = (key: string): void => {
    input.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  };
  const blur = (relatedTarget: Element | null = null): void => {
    input.dispatchEvent(new FocusEvent("blur", { relatedTarget }));
  };
  /** Types into the input and waits for the (zero) debounce to fire and the view to settle. */
  const type = async (text: string): Promise<void> => {
    input.value = text;
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 5));
    await fixture.whenStable();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
    input = fixture.nativeElement.querySelector(".cube-autocomplete__input");
  });

  describe("[suggestions]", () => {
    it("same array reference from the parent: opens the panel", async () => {
      host.sameReference = [];
      await type("gh");
      expect(labels()).toEqual(["Ghana"]);

      keydown("Escape");
      await fixture.whenStable();
      expect(panel()).toBeNull();

      await type("gr");
      expect(host.queries).toEqual(["gh", "gr"]);
      expect(panel()).not.toBeNull();
      expect(labels()).toEqual(["Greece"]);
    });

    it("same array reference holding the selected value after a new search: marks that suggestion", async () => {
      host.sameReference = [];
      host.control.setValue("gr");
      await type("gh");

      await type("gr");
      expect(optionElements()[0].getAttribute("aria-selected")).toBe("true");
    });

    it("new objects of the same values on an open panel: keeps the option elements", async () => {
      await type("g");

      const row = optionElements()[2];

      host.suggestions.set(COUNTRIES.map((country) => ({ ...country, label: `${country.label}!` })).slice(1));
      await fixture.whenStable();
      expect(optionElements()[1]).toBe(row);
      expect(row.textContent).toContain("Ghana!");
    });

    it("new objects of the same values with an option template: shows the new option in the kept element", async () => {
      host.useTemplate.set(true);
      await type("g");

      const row = optionElements()[1];

      host.suggestions.set([{ label: "New", value: "new" }, ...COUNTRIES.slice(1).map((country) => ({ ...country }))]);
      await fixture.whenStable();
      expect(optionElements()[1]).toBe(row);
      expect(row.textContent).toContain("1:ge");
    });

    it("two suggestions with an equal value: renders both", async () => {
      const warn = jest.spyOn(console, "warn").mockImplementation(() => undefined);

      await type("g");

      host.suggestions.set([
        { label: "Typed", value: "gh" },
        { label: "Ghana", value: "gh" },
      ]);

      await fixture.whenStable();
      expect(labels()).toEqual(["Typed", "Ghana"]);
      warn.mockRestore();
    });
  });

  describe("[minLength]", () => {
    it("text below it: closes the panel without searching", async () => {
      await type("g");
      expect(panel()).not.toBeNull();

      await type("");
      expect(host.queries).toEqual(["g"]);
      expect(panel()).toBeNull();
    });

    it("raised to 2: searches from two characters on", async () => {
      await type("g");
      await type("");

      host.minLength.set(2);
      await fixture.whenStable();

      await type("g");
      expect(host.queries).toEqual(["g"]);
      expect(panel()).toBeNull();

      await type("gr");
      expect(host.queries).toEqual(["g", "gr"]);
      expect(labels()).toEqual(["Greece"]);
    });
  });

  describe("[autoHighlight]", () => {
    it("by default: activates the first option", async () => {
      await type("g");

      expect(optionElements()[0].classList).toContain("cube-autocomplete__option--active");
    });

    it("false: opens without an active option", async () => {
      host.autoHighlight.set(false);
      await fixture.whenStable();
      await type("g");

      expect(panel()).not.toBeNull();
      expect(fixture.nativeElement.querySelector(".cube-autocomplete__option--active")).toBeNull();
      expect(input.getAttribute("aria-activedescendant")).toBeNull();
    });

    it("false: selects nothing on Enter", async () => {
      host.autoHighlight.set(false);
      await fixture.whenStable();
      await type("g");

      keydown("Enter");
      await fixture.whenStable();
      expect(host.control.value).toBeNull();
    });
  });

  describe("[forceSelection]", () => {
    beforeEach(async () => {
      host.forceSelection.set(true);
      await fixture.whenStable();
    });

    it("unmatched text on blur: discards the text and the value", async () => {
      host.control.setValue("de");
      await fixture.whenStable();

      await type("Germ");
      blur();
      await fixture.whenStable();
      expect(host.control.value).toBeNull();
      expect(input.value).toBe("");
    });

    it("exact match on blur: selects it without refocusing", async () => {
      await type("ghana");
      input.blur();
      blur();
      await fixture.whenStable();
      expect(host.control.value).toBe("gh");
      expect(input.value).toBe("Ghana");
      expect(document.activeElement).not.toBe(input);
    });

    it("unmatched text on blur in multiple mode: discards the text", async () => {
      host.multiple.set(true);
      await fixture.whenStable();

      await type("Germ");
      blur();
      await fixture.whenStable();
      expect(input.value).toBe("");
      expect(host.control.value).toBeNull();
    });

    it("exact match on blur in multiple mode: adds it as a chip", async () => {
      host.multiple.set(true);
      await fixture.whenStable();

      await type("greece");
      blur();
      await fixture.whenStable();
      expect(host.control.value).toEqual(["gr"]);
      expect(chips().map((chip) => chip.querySelector(".cube-autocomplete__chip-label")?.textContent)).toEqual(["Greece"]);
      expect(input.value).toBe("");
    });
  });

  describe("[completeOnFocus]", () => {
    it("true with a value: searches for its text on focus", async () => {
      host.completeOnFocus.set(true);
      host.control.setValue("gh");
      await fixture.whenStable();

      input.dispatchEvent(new Event("focus"));
      await fixture.whenStable();
      expect(host.queries).toEqual(["code:gh"]);
      expect(panel()).not.toBeNull();
    });

    it("true, click on the dropdown button: searches once with an empty query", async () => {
      host.completeOnFocus.set(true);
      host.control.setValue("gh");
      await fixture.whenStable();

      (fixture.nativeElement.querySelector(".cube-autocomplete__dropdown") as HTMLButtonElement).click();
      await fixture.whenStable();
      expect(document.activeElement).toBe(input);
      expect(host.queries).toEqual([""]);
    });
  });

  describe("[loading]", () => {
    it("true without a match: shows the loader instead of the empty message", async () => {
      await type("zzz");

      host.loading.set(true);
      await fixture.whenStable();
      expect(fixture.nativeElement.querySelector(".cube-autocomplete__empty")).toBeNull();
      expect(fixture.nativeElement.querySelector(".cube-autocomplete__loader")).not.toBeNull();
    });
  });

  describe("[displayWith]", () => {
    it("value without a suggestion: shows its result", async () => {
      host.control.setValue("xx");
      await fixture.whenStable();
      expect(input.value).toBe("code:xx");
    });
  });

  describe("[compareWith]", () => {
    beforeEach(async () => {
      host.compareWith.set((a, b) => a.toLowerCase() === b.toLowerCase());
      host.suggestions.set(COUNTRIES);
      host.control.setValue("DE");
      await fixture.whenStable();
    });

    it("value matching a suggestion: resolves its label", () => {
      expect(input.value).toBe("Germany");
    });

    it("value matching a suggestion: marks the option selected", async () => {
      keydown("ArrowDown");
      await fixture.whenStable();
      expect(optionElements()[0].getAttribute("aria-selected")).toBe("true");
    });

    it("click on the matching option: keeps the model value", async () => {
      keydown("ArrowDown");
      await fixture.whenStable();

      optionElements()[0].click();
      await fixture.whenStable();
      expect(host.control.value).toBe("DE"); // same value: the model is not rewritten
    });
  });

  describe("cubeAutoCompleteOption", () => {
    it("template set: renders the suggestions through it", async () => {
      host.useTemplate.set(true);
      await fixture.whenStable();
      await type("g");

      const custom: string[] = Array.from(fixture.nativeElement.querySelectorAll(".custom-option")).map((el) => (el as HTMLElement).textContent ?? "");

      expect(custom).toEqual(["0:de", "1:ge", "2:gh", "3:gr"]);
      expect(fixture.nativeElement.querySelector(".cube-autocomplete__option-label")).toBeNull();
    });
  });

  describe("[multiple]", () => {
    beforeEach(async () => {
      host.multiple.set(true);
      host.control.setValue(["de"]);
      await fixture.whenStable();
    });

    it("value without a suggestion: shows it as a chip", () => {
      expect(chips().map((chip) => chip.querySelector(".cube-autocomplete__chip-label")?.textContent)).toEqual(["code:de"]);
    });

    it("typed text: leaves the selected values out of the suggestions", async () => {
      await type("g");
      expect(labels()).toEqual(["Georgia", "Ghana", "Greece"]);
    });

    it("click on a suggestion: moves it from the input into a chip", async () => {
      await type("g");
      optionElements()[1].click();
      await fixture.whenStable();
      expect(host.control.value).toEqual(["de", "gh"]);
      expect(chips().map((chip) => chip.querySelector(".cube-autocomplete__chip-label")?.textContent)).toEqual(["Germany", "Ghana"]);
      expect(input.value).toBe("");
    });

    it("click on a chip button: removes its value", async () => {
      host.control.setValue(["de", "gh"]);
      await fixture.whenStable();

      (chips()[0].querySelector(".cube-autocomplete__chip-remove") as HTMLButtonElement).click();
      await fixture.whenStable();
      expect(host.control.value).toEqual(["gh"]);
    });

    it("click on a chip button with a compareWith from option to model: removes its value", async () => {
      host.compareWith.set((optionValue, modelValue) => optionValue === `${modelValue}-option`);
      host.control.setValue(["de", "gh"]);
      await fixture.whenStable();

      (chips()[0].querySelector(".cube-autocomplete__chip-remove") as HTMLButtonElement).click();
      await fixture.whenStable();
      expect(host.control.value).toEqual(["gh"]);
    });

    it("click on a suggestion equal to a removed value: shows the new label", async () => {
      const pick = async (option: SelectOption<string>): Promise<void> => {
        host.suggestions.set([option]);
        await fixture.whenStable();

        keydown("ArrowDown");
        await fixture.whenStable();
        optionElements()[0].click();
        await fixture.whenStable();
      };

      host.compareWith.set((a, b) => a.toLowerCase() === b.toLowerCase());
      host.control.setValue([]);
      await pick({ label: "Germany", value: "de" });
      (chips()[0].querySelector(".cube-autocomplete__chip-remove") as HTMLButtonElement).click();
      await fixture.whenStable();

      await pick({ label: "Deutschland", value: "DE" });
      expect(chips().map((chip) => chip.querySelector(".cube-autocomplete__chip-label")?.textContent)).toEqual(["Deutschland"]);
    });

    it("blur with forceSelection on a selected value with a new label: shows the new label", async () => {
      host.forceSelection.set(true);
      host.control.setValue([]);
      await type("ge");
      optionElements()[0].click();
      await fixture.whenStable();
      host.suggestions.set([{ label: "Deutschland", value: "de" }]);
      await fixture.whenStable();
      input.value = "Deutschland";
      input.dispatchEvent(new Event("input", { bubbles: true }));

      blur();
      await fixture.whenStable();
      expect(chips().map((chip) => chip.querySelector(".cube-autocomplete__chip-label")?.textContent)).toEqual(["Deutschland"]);
    });

    it("Backspace in the empty input: removes the last value", async () => {
      host.control.setValue(["gh"]);
      await fixture.whenStable();

      keydown("Backspace");
      await fixture.whenStable();
      expect(host.control.value).toEqual([]);
    });
  });

  describe("[readonly]", () => {
    beforeEach(async () => {
      host.readonly.set(true);
      host.control.setValue("de");
      await fixture.whenStable();
    });

    it("true: locks the input", () => {
      expect(input.readOnly).toBe(true);
      expect(root().classList).toContain("cube-autocomplete--readonly");
      expect(fixture.nativeElement.querySelector(".cube-autocomplete__clear")).toBeNull();
    });

    it("ArrowDown: neither opens the panel nor searches", async () => {
      keydown("ArrowDown");
      await fixture.whenStable();
      expect(panel()).toBeNull();
      expect(host.queries).toEqual([]);
    });
  });

  describe("[maxlength]", () => {
    it("value set: applies it to the input", async () => {
      host.maxlength.set(5);
      await fixture.whenStable();

      expect(input.getAttribute("maxlength")).toBe("5");
    });
  });

  describe("[inputId]", () => {
    it("value set: uses it for the input", () => {
      expect(input.id).toBe("external-ac");
    });

    it("empty: generates the input id and links the label to it", async () => {
      host.inputId.set("");
      host.label.set("Country");
      await fixture.whenStable();

      expect(input.id).toMatch(/^cube-autocomplete-\d+-input$/);
      expect((fixture.nativeElement.querySelector(".cube-autocomplete__label") as HTMLLabelElement).control).toBe(input);
    });
  });

  describe("[ariaLabel]", () => {
    it("by default: leaves the attribute out", () => {
      expect(input.getAttribute("aria-label")).toBeNull();
    });

    it("value set: labels the input", async () => {
      host.ariaLabel.set("Country");
      await fixture.whenStable();
      expect(input.getAttribute("aria-label")).toBe("Country");
    });
  });

  describe("[ariaLabelledBy]", () => {
    it("by default: leaves the attribute out", () => {
      expect(input.getAttribute("aria-labelledby")).toBeNull();
    });

    it("value set: points the input to the label", async () => {
      host.ariaLabelledBy.set("some-id");
      await fixture.whenStable();
      expect(input.getAttribute("aria-labelledby")).toBe("some-id");
    });
  });

  describe("[size]", () => {
    it("changed: swaps the host class", async () => {
      host.size.set("sm");
      await fixture.whenStable();
      expect(root().classList).toContain("cube-autocomplete--sm");

      host.size.set("lg");
      await fixture.whenStable();
      expect(root().classList).toContain("cube-autocomplete--lg");
      expect(root().classList).not.toContain("cube-autocomplete--sm");
    });
  });

  describe("[variant]", () => {
    it("filled: adds the host class", async () => {
      host.variant.set("filled");
      await fixture.whenStable();
      expect(root().classList).toContain("cube-autocomplete--variant-filled");
    });
  });

  describe("[block]", () => {
    it("true: adds the host class", async () => {
      host.block.set(true);
      await fixture.whenStable();
      expect(root().classList).toContain("cube-autocomplete--block");
    });
  });

  describe("form control", () => {
    it("disabled: disables the input", async () => {
      host.control.disable();
      await fixture.whenStable();
      expect(input.disabled).toBe(true);
      expect(root().classList).toContain("cube-autocomplete--disabled");
    });

    it("reset while the value is already empty and text is typed: clears the text", async () => {
      await type("xyz");

      host.control.reset();
      await fixture.whenStable();

      expect(input.value).toBe("");
    });

    it("same value written again while text is typed: shows the label of the value again", async () => {
      host.suggestions.set([{ label: "Germany", value: "de" }]);
      host.control.setValue("de");
      await fixture.whenStable();
      await type("Germ");

      host.control.setValue("de");
      await fixture.whenStable();

      expect(input.value).toBe("Germany");
    });

    it("touched and invalid: marks the host invalid", async () => {
      expect(root().classList).not.toContain("cube-autocomplete--invalid");

      blur();
      await fixture.whenStable();
      expect(host.control.touched).toBe(true);
      expect(root().classList).toContain("cube-autocomplete--invalid");
    });
  });

  describe("input", () => {
    it("typed text: opens the panel with the suggestions and emits (queryChange) and (openedChange)", async () => {
      await type("g");

      expect(panel()).not.toBeNull();
      expect(input.getAttribute("aria-expanded")).toBe("true");
      expect(labels()).toEqual(["Germany", "Georgia", "Ghana", "Greece"]);
      expect(host.queries).toEqual(["g"]);
      expect(host.opened).toEqual([true]);
    });

    it("text without a match: shows the empty message", async () => {
      await type("zzz");
      expect(fixture.nativeElement.querySelector(".cube-autocomplete__empty").textContent).toContain("No results found");
    });
  });

  describe("click", () => {
    it("on a suggestion: selects it with its label in the input, closes the panel and emits (selectionChange)", async () => {
      await type("gr");
      optionElements()[0].click();
      await fixture.whenStable();

      expect(host.control.value).toBe("gr");
      expect(input.value).toBe("Greece");
      expect(panel()).toBeNull();
      expect(host.lastSelection).toBe("gr");
    });

    it("on the dropdown button: searches with an empty query", async () => {
      (fixture.nativeElement.querySelector(".cube-autocomplete__dropdown") as HTMLButtonElement).click();
      await fixture.whenStable();

      expect(host.queries).toEqual([""]);
      expect(labels()).toEqual(["Germany", "Georgia", "Ghana", "Greece"]);
    });

    it("on the clear button: empties the value and the text and emits (selectionChange) and (clear) once", async () => {
      host.control.setValue("de");
      await fixture.whenStable();

      (fixture.nativeElement.querySelector(".cube-autocomplete__clear") as HTMLButtonElement).click();
      await fixture.whenStable();

      expect(host.control.value).toBeNull();
      expect(input.value).toBe("");
      expect(host.lastSelection).toBeNull();
      expect(host.cleared).toBe(1);
    });
  });

  describe("pointerenter", () => {
    beforeEach(async () => {
      await type("g");
    });

    it("on a disabled option: keeps the active option", async () => {
      optionElements()[1].dispatchEvent(new Event("pointerenter"));
      await fixture.whenStable();
      expect(optionElements()[1].classList).not.toContain("cube-autocomplete__option--active");
      expect(optionElements()[0].classList).toContain("cube-autocomplete__option--active");
    });

    it("on an enabled option: activates it", async () => {
      optionElements()[2].dispatchEvent(new Event("pointerenter"));
      await fixture.whenStable();
      expect(optionElements()[2].classList).toContain("cube-autocomplete__option--active");
    });

    it("on a suggestion of 100 with one selected: runs no compareWith", async () => {
      let compares = 0;

      host.compareWith.set((a, b) => {
        compares++;

        return a === b;
      });

      host.suggestions.set(Array.from({ length: 100 }, (_, i) => ({ label: `Option ${i}`, value: `v${i}` })));
      host.control.setValue("v99");
      await fixture.whenStable();
      compares = 0;

      optionElements()[60].dispatchEvent(new Event("pointerenter"));
      await fixture.whenStable();
      expect(compares).toBe(0);
    });

    it("on a suggestion of 100 with 50 chips: runs no compareWith", async () => {
      let compares = 0;

      host.compareWith.set((a, b) => {
        compares++;

        return a === b;
      });

      host.multiple.set(true);
      host.suggestions.set(Array.from({ length: 100 }, (_, i) => ({ label: `Option ${i}`, value: `v${i}` })));
      host.control.setValue(Array.from({ length: 50 }, (_, i) => `v${i + 200}`));
      await fixture.whenStable();
      compares = 0;

      optionElements()[60].dispatchEvent(new Event("pointerenter"));
      await fixture.whenStable();
      expect(compares).toBe(0);
    });
  });

  describe("keydown", () => {
    it("ArrowDown, End and Home on an open panel: move the active option past disabled ones", async () => {
      await type("g");
      keydown("ArrowDown");
      await fixture.whenStable();
      expect(optionElements()[2].classList).toContain("cube-autocomplete__option--active");
      expect(input.getAttribute("aria-activedescendant")).toBe(optionElements()[2].id);

      keydown("End");
      await fixture.whenStable();
      expect(optionElements()[3].classList).toContain("cube-autocomplete__option--active");

      keydown("Home");
      await fixture.whenStable();
      expect(optionElements()[0].classList).toContain("cube-autocomplete__option--active");
    });

    it("Enter on the active option: selects it and closes the panel", async () => {
      await type("g");
      keydown("ArrowDown");
      keydown("Enter");
      await fixture.whenStable();
      expect(host.control.value).toBe("gh");
      expect(panel()).toBeNull();
    });

    it("ArrowDown on a closed panel with suggestions: opens it", async () => {
      host.suggestions.set(COUNTRIES);
      await fixture.whenStable();

      keydown("ArrowDown");
      await fixture.whenStable();
      expect(panel()).not.toBeNull();
    });

    it("Escape on an open panel: closes it", async () => {
      host.suggestions.set(COUNTRIES);
      await fixture.whenStable();

      keydown("ArrowDown");
      await fixture.whenStable();
      expect(panel()).not.toBeNull();
      keydown("Escape");
      await fixture.whenStable();
      expect(panel()).toBeNull();
    });

    it("Tab on an open panel: closes it", async () => {
      host.suggestions.set(COUNTRIES);
      await fixture.whenStable();

      keydown("ArrowDown");
      await fixture.whenStable();
      expect(panel()).not.toBeNull();
      keydown("Tab");
      await fixture.whenStable();
      expect(panel()).toBeNull();
    });
  });

  describe("blur", () => {
    it("free text: keeps the model and the text", async () => {
      host.suggestions.set(COUNTRIES);
      host.control.setValue("de");
      await fixture.whenStable();
      expect(input.value).toBe("Germany");

      await type("Germ");
      blur();
      await fixture.whenStable();

      expect(host.control.value).toBe("de");
      expect(input.value).toBe("Germ");
    });

    it("text still waiting for the delay: emits no (queryChange) and leaves the panel closed", async () => {
      input.value = "g";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      blur();
      await new Promise((resolve) => setTimeout(resolve, 5));
      await fixture.whenStable();

      expect(host.queries).toEqual([]);
      expect(panel()).toBeNull();
    });

    it("search still waiting for its answer: leaves the panel closed when the answer arrives", async () => {
      host.sameReference = host.suggestions();
      await type("zzz");
      blur();

      host.suggestions.set(COUNTRIES);
      await fixture.whenStable();
      expect(host.queries).toEqual(["zzz"]);
      expect(panel()).toBeNull();
    });

    it("focus moving to the dropdown button: keeps the control untouched", async () => {
      blur(fixture.nativeElement.querySelector(".cube-autocomplete__dropdown"));
      await fixture.whenStable();
      expect(host.control.touched).toBe(false);
    });

    it("focus leaving the component: marks the control touched", async () => {
      blur(document.body);
      await fixture.whenStable();
      expect(host.control.touched).toBe(true);
    });
  });
});
