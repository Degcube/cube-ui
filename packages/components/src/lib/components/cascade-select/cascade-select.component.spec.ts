import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FormControl, ReactiveFormsModule, Validators } from "@angular/forms";
import { CubeSize, CubeVariant } from "../../interfaces/cube-size";
import { CascadeOption } from "./cascade-select.types";
import { CascadeSelectOptionTemplateDirective } from "./cascade-select-option-template.directive";
import { CascadeSelectComponent } from "./cascade-select.component";

@Component({
  imports: [CascadeSelectComponent, CascadeSelectOptionTemplateDirective, ReactiveFormsModule],
  template: `<cube-cascade-select
    [options]="options()"
    placeholder="Pick a city"
    emptyMessage="Nothing here"
    [clearable]="clearable()"
    [pathSeparator]="pathSeparator()"
    [loading]="loading()"
    [compareWith]="compareWith()"
    [size]="size()"
    [variant]="variant()"
    [block]="block()"
    [label]="label()"
    [inputId]="inputId()"
    [ariaLabel]="ariaLabel()"
    [ariaLabelledBy]="ariaLabelledBy()"
    [formControl]="control"
    (selectionChange)="lastSelection = $event"
    (groupChange)="groups.push($event.label)"
    (openedChange)="opened.push($event)">
    @if (useTemplate()) {
      <ng-template cubeCascadeSelectOption [cubeCascadeSelectOptionOf]="options()" let-option let-level="level" let-group="group">
        <em class="custom-option">{{ level }}:{{ option.label }}{{ group ? "*" : "" }}</em>
      </ng-template>
    }
  </cube-cascade-select>`,
})
class HostComponent {
  public readonly clearable = signal(false);
  public readonly pathSeparator = signal<string | null>(null);
  public readonly loading = signal(false);
  public readonly useTemplate = signal(false);
  public readonly compareWith = signal<(a: string, b: string) => boolean>((a, b) => a === b);
  public readonly size = signal<CubeSize>("md");
  public readonly variant = signal<CubeVariant>("outlined");
  public readonly block = signal(false);
  public readonly label = signal("");
  public readonly inputId = signal("external-cascade");
  public readonly ariaLabel = signal("");
  public readonly ariaLabelledBy = signal("");
  public readonly options = signal<CascadeOption<string>[]>([
    {
      label: "Austria",
      items: [
        {
          label: "Tyrol",
          items: [
            { label: "Innsbruck", value: "innsbruck" },
            { label: "Kufstein", value: "kufstein" },
          ],
        },
        { label: "Styria", items: [{ label: "Graz", value: "graz" }] },
      ],
    },
    { label: "Liechtenstein", disabled: true, items: [{ label: "Vaduz", value: "vaduz" }] },
    {
      label: "Germany",
      items: [
        {
          label: "Bavaria",
          items: [
            { label: "Munich", value: "munich" },
            { label: "Nuremberg", value: "nuremberg", disabled: true },
          ],
        },
      ],
    },
  ]);
  public readonly control = new FormControl<string | null>(null, { validators: [Validators.required] });
  public lastSelection: string | null | undefined;
  public readonly groups: string[] = [];
  public readonly opened: boolean[] = [];
}

describe("CascadeSelectComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let trigger: HTMLButtonElement;

  const root = (): HTMLElement => fixture.nativeElement.querySelector("cube-cascade-select");
  const panel = (): HTMLElement | null => fixture.nativeElement.querySelector(".cube-cascade-select__panel");
  const lists = (): HTMLElement[] => Array.from(fixture.nativeElement.querySelectorAll(".cube-cascade-select__list"));
  const optionsOf = (level: number): HTMLElement[] => Array.from(lists()[level]?.querySelectorAll(".cube-cascade-select__option") ?? []);
  const labelsOf = (level: number): string[] => optionsOf(level).map((el) => el.textContent?.trim() ?? "");
  /** Label of the deepest highlighted option (every group on the active path is highlighted too). */
  const activeLabel = (): string | undefined => {
    const active: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll(".cube-cascade-select__option--active"));

    return active.at(-1)?.textContent?.trim();
  };
  const keydown = (key: string): void => {
    trigger.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
    trigger = fixture.nativeElement.querySelector(".cube-cascade-select__trigger");
  });

  describe("[placeholder]", () => {
    it("no value: shows the placeholder", () => {
      expect(trigger.textContent).toContain("Pick a city");
    });
  });

  describe("form control", () => {
    it("value set from outside: shows the leaf label only", async () => {
      host.control.setValue("graz");
      await fixture.whenStable();
      expect(trigger.textContent).toContain("Graz");
      expect(trigger.textContent).not.toContain("Styria");
    });

    it("disabled: disables the trigger", async () => {
      host.control.disable();
      await fixture.whenStable();

      expect(trigger.disabled).toBe(true);
      expect(root().classList).toContain("cube-cascade-select--disabled");
    });
  });

  describe("[pathSeparator]", () => {
    beforeEach(async () => {
      host.control.setValue("graz");
      await fixture.whenStable();
    });

    it("text: joins the full path with it", async () => {
      host.pathSeparator.set(" / ");
      await fixture.whenStable();
      expect(trigger.textContent).toContain("Austria / Styria / Graz");
    });

    it("empty text: joins the full path without a gap", async () => {
      host.pathSeparator.set("");
      await fixture.whenStable();
      expect(trigger.textContent).toContain("AustriaStyriaGraz");
    });
  });

  describe("click", () => {
    it("closed panel: opens the panel on the root level and the level of the first enabled group and emits (openedChange)", async () => {
      expect(panel()).toBeNull();

      trigger.click();
      await fixture.whenStable();

      expect(panel()).not.toBeNull();
      expect(trigger.getAttribute("aria-expanded")).toBe("true");
      expect(labelsOf(0)).toEqual(["Austria", "Liechtenstein", "Germany"]);
      expect(labelsOf(1)).toEqual(["Tyrol", "Styria"]);
      expect(host.opened).toEqual([true]);
      expect(lists().length).toBe(2); // the first enabled root option is a group, so its level opens right away
    });

    it("closed panel: exposes the levels as one tree that the trigger controls", async () => {
      trigger.click();
      await fixture.whenStable();

      const attributes = (el: HTMLElement): (string | null)[] =>
        ["role", "aria-level", "aria-posinset", "aria-setsize", "aria-expanded", "aria-selected"].map((name) => el.getAttribute(name));

      expect(trigger.getAttribute("aria-haspopup")).toBe("tree");
      expect(panel()!.getAttribute("role")).toBe("tree");
      expect(trigger.getAttribute("aria-controls")).toBe(panel()!.id);
      expect(lists().map((list) => list.getAttribute("role"))).toEqual(["group", "group"]);
      expect(attributes(optionsOf(0)[0])).toEqual(["treeitem", "1", "1", "3", "true", null]);
      expect(attributes(optionsOf(0)[2])).toEqual(["treeitem", "1", "3", "3", "false", null]);
      expect(attributes(optionsOf(1)[0])).toEqual(["treeitem", "2", "1", "2", "false", null]);
      expect(fixture.nativeElement.querySelector('[role="option"], [role="listbox"]')).toBeNull();
    });
  });

  describe("mousedown", () => {
    it("on an option: is cancelled, so the focus stays on the trigger", async () => {
      trigger.click();
      await fixture.whenStable();

      const press = new MouseEvent("mousedown", { bubbles: true, cancelable: true });

      optionsOf(0)[0].dispatchEvent(press);

      expect(press.defaultPrevented).toBe(true);
    });
  });

  describe("pointerenter", () => {
    beforeEach(async () => {
      trigger.click();
      await fixture.whenStable();
    });

    it("root group: opens its level and emits (groupChange)", async () => {
      optionsOf(0)[2].dispatchEvent(new Event("pointerenter"));
      await fixture.whenStable();
      expect(labelsOf(1)).toEqual(["Bavaria"]);
      expect(host.groups).toEqual(["Germany"]);
    });

    it("nested group: opens the next level", async () => {
      optionsOf(0)[2].dispatchEvent(new Event("pointerenter"));
      await fixture.whenStable();

      optionsOf(1)[0].dispatchEvent(new Event("pointerenter"));
      await fixture.whenStable();
      expect(lists().length).toBe(3);
      expect(labelsOf(2)).toEqual(["Munich", "Nuremberg"]);
    });
  });

  describe("option click", () => {
    beforeEach(async () => {
      trigger.click();
      await fixture.whenStable();
    });

    it("group: keeps the value with the panel open", async () => {
      optionsOf(0)[0].click();
      await fixture.whenStable();
      expect(host.control.value).toBeNull();
      expect(panel()).not.toBeNull();
    });

    it("disabled group: keeps the open level", async () => {
      optionsOf(0)[1].click();
      await fixture.whenStable();
      expect(labelsOf(1)).toEqual(["Tyrol", "Styria"]); // the disabled group did not open
    });

    it("leaf: closes the panel with its value in the form control and emits (selectionChange) and (openedChange)", async () => {
      optionsOf(1)[1].click();
      await fixture.whenStable();
      optionsOf(2)[0].click();
      await fixture.whenStable();

      expect(host.control.value).toBe("graz");
      expect(panel()).toBeNull();
      expect(host.lastSelection).toBe("graz");
      expect(host.opened).toEqual([true, false]);
    });
  });

  describe("keydown", () => {
    it("ArrowDown on a closed panel: opens it on the first enabled option", async () => {
      keydown("ArrowDown");
      await fixture.whenStable();
      expect(panel()).not.toBeNull();
      expect(activeLabel()).toBe("Austria");
    });

    it("ArrowDown with a selected value: opens on the selected path", async () => {
      host.control.setValue("kufstein");
      await fixture.whenStable();

      keydown("ArrowDown");
      await fixture.whenStable();
      expect(lists().length).toBe(3);
      expect(activeLabel()).toBe("Kufstein");
      expect(optionsOf(0)[0].classList).toContain("cube-cascade-select__option--selected");
      expect(optionsOf(2)[1].getAttribute("aria-selected")).toBe("true");
    });

    it("Space on a closed panel: opens it on the first enabled option", async () => {
      keydown(" ");
      await fixture.whenStable();
      expect(panel()).not.toBeNull();
      expect(activeLabel()).toBe("Austria");
    });

    it("arrow keys and Enter: walk the levels past disabled options", async () => {
      keydown("ArrowDown");
      await fixture.whenStable();

      keydown("ArrowDown");
      await fixture.whenStable();
      expect(activeLabel()).toBe("Germany"); // Liechtenstein is disabled
      expect(labelsOf(1)).toEqual(["Bavaria"]);

      keydown("ArrowRight");
      await fixture.whenStable();
      expect(activeLabel()).toBe("Bavaria");
      expect(trigger.getAttribute("aria-activedescendant")).toBe(optionsOf(1)[0].id);

      keydown("Enter");
      await fixture.whenStable();
      expect(activeLabel()).toBe("Munich");
      expect(lists().length).toBe(3);

      keydown("ArrowDown");
      await fixture.whenStable();
      expect(activeLabel()).toBe("Munich"); // Nuremberg is disabled

      keydown("ArrowLeft");
      await fixture.whenStable();
      expect(activeLabel()).toBe("Bavaria");
      expect(lists().length).toBe(3); // the highlighted group keeps its level open
    });

    it("Home and End: jump inside the focused level", async () => {
      keydown(" ");
      await fixture.whenStable();

      keydown("End");
      await fixture.whenStable();
      expect(activeLabel()).toBe("Germany");

      keydown("Home");
      await fixture.whenStable();
      expect(activeLabel()).toBe("Austria");

      keydown("ArrowRight");
      keydown("End");
      await fixture.whenStable();
      expect(activeLabel()).toBe("Styria");
    });

    it("Enter on a leaf: closes the panel with the leaf selected", async () => {
      keydown("ArrowDown");
      keydown("ArrowDown");
      keydown("ArrowRight");
      keydown("ArrowRight");
      keydown("Enter");
      await fixture.whenStable();
      expect(host.control.value).toBe("munich");
      expect(panel()).toBeNull();
    });

    it("Space on a leaf: closes the panel with the leaf selected", async () => {
      keydown(" ");
      keydown("ArrowRight");
      keydown("End");
      keydown("ArrowRight");
      keydown(" ");
      await fixture.whenStable();
      expect(host.control.value).toBe("graz");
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
      host.control.setValue("innsbruck");
      await fixture.whenStable();

      clearButton = fixture.nativeElement.querySelector(".cube-cascade-select__clear");
    });

    it("value selected: shows the clear button", () => {
      expect(clearButton).not.toBeNull();
    });

    it("Backspace on the trigger: clears the value and emits (selectionChange)", async () => {
      keydown("Backspace");
      await fixture.whenStable();

      expect(host.control.value).toBeNull();
      expect(host.lastSelection).toBeNull();
    });

    it("clear button: removes itself along with the value and emits (selectionChange)", async () => {
      clearButton!.click();
      await fixture.whenStable();

      expect(host.control.value).toBeNull();
      expect(fixture.nativeElement.querySelector(".cube-cascade-select__clear")).toBeNull();
      expect(host.lastSelection).toBeNull();
    });
  });

  describe("blur", () => {
    it("required control without a value: marks the host invalid", async () => {
      expect(root().classList).not.toContain("cube-cascade-select--invalid");

      trigger.dispatchEvent(new Event("blur"));
      await fixture.whenStable();

      expect(host.control.touched).toBe(true);
      expect(root().classList).toContain("cube-cascade-select--invalid");
      expect(trigger.getAttribute("aria-invalid")).toBe("true");
    });

    it("focus moving to the clear button: keeps the control untouched", async () => {
      host.clearable.set(true);
      host.control.setValue("innsbruck");
      await fixture.whenStable();
      const clearButton: HTMLButtonElement = fixture.nativeElement.querySelector(".cube-cascade-select__clear");

      trigger.dispatchEvent(new FocusEvent("blur", { relatedTarget: clearButton }));
      await fixture.whenStable();
      expect(host.control.touched).toBe(false);
    });

    it("focus leaving the component: marks the control touched", async () => {
      host.clearable.set(true);
      host.control.setValue("innsbruck");
      await fixture.whenStable();

      trigger.dispatchEvent(new FocusEvent("blur", { relatedTarget: document.body }));
      await fixture.whenStable();
      expect(host.control.touched).toBe(true);
    });
  });

  describe("[emptyMessage]", () => {
    it("level without options: shows the message", async () => {
      host.options.set([]);
      trigger.click();
      await fixture.whenStable();
      expect(fixture.nativeElement.querySelector(".cube-cascade-select__empty").textContent).toContain("Nothing here");
    });
  });

  describe("[compareWith]", () => {
    beforeEach(async () => {
      host.compareWith.set((optionValue, modelValue) => optionValue.toLowerCase() === modelValue.toLowerCase());
      host.control.setValue("GRAZ");
      await fixture.whenStable();
    });

    it("value matching a leaf: shows the leaf label", () => {
      expect(trigger.textContent).toContain("Graz");
    });

    it("click on the matching leaf: keeps the model value", async () => {
      trigger.click();
      await fixture.whenStable();
      optionsOf(2)[0].click();
      await fixture.whenStable();
      expect(host.control.value).toBe("GRAZ"); // same leaf: the model is not rewritten
    });
  });

  describe("[loading]", () => {
    it("by default: shows the chevron", () => {
      expect(fixture.nativeElement.querySelector(".cube-cascade-select__chevron")).not.toBeNull();
    });

    it("true: replaces the chevron with a spinner on a busy host", async () => {
      host.loading.set(true);
      await fixture.whenStable();
      expect(fixture.nativeElement.querySelector(".cube-cascade-select__loader")).not.toBeNull();
      expect(fixture.nativeElement.querySelector(".cube-cascade-select__chevron")).toBeNull();
      expect(root().classList).toContain("cube-cascade-select--loading");
      expect(trigger.getAttribute("aria-busy")).toBe("true");
    });
  });

  describe("cubeCascadeSelectOption", () => {
    it("template: replaces the default option content", async () => {
      host.useTemplate.set(true);
      await fixture.whenStable();
      trigger.click();
      await fixture.whenStable();

      const custom: string[] = Array.from(fixture.nativeElement.querySelectorAll(".custom-option")).map((el) => (el as HTMLElement).textContent ?? "");

      expect(custom.slice(0, 3)).toEqual(["0:Austria*", "0:Liechtenstein*", "0:Germany*"]);
      expect(custom).toContain("1:Tyrol*");
      expect(fixture.nativeElement.querySelector(".cube-cascade-select__option-label")).toBeNull();
    });
  });

  describe("[inputId]", () => {
    it("set: becomes the trigger id", () => {
      expect(trigger.id).toBe("external-cascade");
    });

    it("empty: generates the trigger id and links the label to it", async () => {
      host.inputId.set("");
      host.label.set("City");
      await fixture.whenStable();

      expect(trigger.id).toMatch(/^cube-cascade-select-\d+-trigger$/);
      expect((fixture.nativeElement.querySelector(".cube-cascade-select__label") as HTMLLabelElement).control).toBe(trigger);
    });
  });

  describe("[ariaLabel]", () => {
    it("empty: leaves the attribute off the trigger", () => {
      expect(trigger.getAttribute("aria-label")).toBeNull();
    });

    it("set: labels the trigger", async () => {
      host.ariaLabel.set("City");
      await fixture.whenStable();
      expect(trigger.getAttribute("aria-label")).toBe("City");
    });
  });

  describe("[ariaLabelledBy]", () => {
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
      expect(root().classList).toContain("cube-cascade-select--sm");
    });

    it("sm changed to lg: replaces the size class", async () => {
      host.size.set("sm");
      await fixture.whenStable();

      host.size.set("lg");
      await fixture.whenStable();
      expect(root().classList).toContain("cube-cascade-select--lg");
      expect(root().classList).not.toContain("cube-cascade-select--sm");
    });
  });

  describe("[variant]", () => {
    it("filled: adds the variant class", async () => {
      host.variant.set("filled");
      await fixture.whenStable();
      expect(root().classList).toContain("cube-cascade-select--variant-filled");
    });
  });

  describe("[block]", () => {
    it("true: adds the block class", async () => {
      host.block.set(true);
      await fixture.whenStable();
      expect(root().classList).toContain("cube-cascade-select--block");
    });
  });
});
