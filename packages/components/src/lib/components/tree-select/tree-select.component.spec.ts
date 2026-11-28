import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FormControl, ReactiveFormsModule, Validators } from "@angular/forms";
import { CubeSize, CubeVariant } from "../../interfaces/cube-size";
import { TreeFilterMode, TreeNode, TreeSelection, TreeSelectionMode } from "../../interfaces/tree-node";
import { TextsService } from "../../services/texts.service";
import { TreeSelectComponent } from "./tree-select.component";
import { TreeSelectDisplay } from "./tree-select.types";

const NODES: TreeNode<string>[] = [
  {
    key: "designs",
    label: "Designs",
    data: "/designs",
    children: [
      {
        key: "web",
        label: "Web",
        children: [
          { key: "export", label: "Export.csv" },
          { key: "roadmap", label: "Roadmap.md" },
        ],
      },
      { key: "handbook", label: "Handbook", children: [{ key: "icons", label: "Icons.svg" }] },
    ],
  },
  {
    key: "patches",
    label: "Patches",
    expanded: true,
    children: [
      { key: "banner", label: "banner.jpg" },
      { key: "logo", label: "logo.png", selectable: false },
    ],
  },
  { key: "empty", label: "Empty folder", leaf: false },
];

/** A group that opts out of selection even while `selectableGroups` is on. */
const SYSTEM_NODE: TreeNode<string> = { key: "system", label: "System", selectable: false, expanded: true, children: [{ key: "bin", label: "bin" }] };

const keysOf = (value: TreeSelection<string> | null | undefined): string[] =>
  value === null || value === undefined ? [] : Array.isArray(value) ? value.map((node) => node.key) : [value.key];

@Component({
  imports: [TreeSelectComponent, ReactiveFormsModule],
  template: `<span id="external-label">Files</span>
    <cube-tree-select
      [options]="nodes()"
      [selectionMode]="selectionMode()"
      [display]="display()"
      [filter]="filter()"
      [filterMode]="filterMode()"
      [filterBy]="filterBy()"
      filterAriaLabel="Search files"
      [clearable]="true"
      [maxSelectedLabels]="maxSelectedLabels()"
      [selectedItemsLabel]="selectedItemsLabel()"
      [selectableGroups]="selectableGroups()"
      [propagateSelectionDown]="propagateDown()"
      [propagateSelectionUp]="propagateUp()"
      [ariaLabel]="ariaLabel()"
      [ariaLabelledBy]="ariaLabelledBy()"
      [size]="size()"
      [variant]="variant()"
      placeholder="Pick a file"
      [formControl]="control"
      (selectionChange)="lastSelection = $event"
      (nodeExpand)="expanded.push($event.key)"
      (nodeCollapse)="collapsed.push($event.key)"
      (openedChange)="opened.push($event)" />`,
})
class HostComponent {
  public readonly nodes = signal<TreeNode<string>[]>(NODES);
  public readonly selectionMode = signal<TreeSelectionMode>("single");
  public readonly display = signal<TreeSelectDisplay>("comma");
  public readonly filter = signal(false);
  public readonly filterMode = signal<TreeFilterMode>("lenient");
  public readonly filterBy = signal<(node: TreeNode<string>, query: string) => boolean>((node, query) => node.label.toLowerCase().includes(query));
  public readonly maxSelectedLabels = signal<number | null>(null);
  public readonly selectedItemsLabel = signal<string | null>(null);
  public readonly selectableGroups = signal(true);
  public readonly propagateDown = signal(true);
  public readonly propagateUp = signal(true);
  public readonly ariaLabel = signal("");
  public readonly ariaLabelledBy = signal("");
  public readonly size = signal<CubeSize>("md");
  public readonly variant = signal<CubeVariant>("outlined");
  public readonly control = new FormControl<TreeSelection<string>>(null, { validators: [Validators.required] });
  public lastSelection: TreeSelection<string> | undefined;
  public readonly expanded: string[] = [];
  public readonly collapsed: string[] = [];
  public readonly opened: boolean[] = [];
}

@Component({
  imports: [TreeSelectComponent],
  template: `<label for="file-picker">Files</label><cube-tree-select inputId="file-picker" [options]="nodes" />`,
})
class ExternalLabelHostComponent {
  public readonly nodes = NODES;
}

@Component({
  imports: [TreeSelectComponent],
  template: `<cube-tree-select label="Files" [inputId]="''" [options]="nodes" />`,
})
class EmptyInputIdHostComponent {
  public readonly nodes = NODES;
}

describe("TreeSelectComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let trigger: HTMLButtonElement;

  const root = (): HTMLElement => fixture.nativeElement.querySelector("cube-tree-select");
  const panel = (): HTMLElement | null => fixture.nativeElement.querySelector(".cube-tree-select__panel");
  const filterInput = (): HTMLInputElement => fixture.nativeElement.querySelector(".cube-tree-select__filter-input");
  const items = (): HTMLElement[] => Array.from(fixture.nativeElement.querySelectorAll(".cube-tree-select__item"));
  const labels = (): string[] => items().map((el) => el.textContent?.trim() ?? "");
  const item = (label: string): HTMLElement => {
    const found = items().find((el) => el.textContent?.trim() === label);

    if (!found)
      throw new Error(`No visible item "${label}"`);

    return found;
  };
  const toggler = (label: string): HTMLElement => item(label).querySelector(".cube-tree-select__toggler") as HTMLElement;
  const chipRemove = (label: string): HTMLElement => {
    const chips: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll(".cube-tree-select__chip"));
    const found = chips.find((el) => el.textContent?.trim() === label);

    if (!found)
      throw new Error(`No chip "${label}"`);

    return found.querySelector(".cube-tree-select__chip-remove") as HTMLElement;
  };
  const activeLabel = (): string | undefined => fixture.nativeElement.querySelector(".cube-tree-select__item--active")?.textContent?.trim();
  const keydown = (key: string, target: HTMLElement = trigger): void => {
    target.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  };
  const typeFilter = (text: string): void => {
    filterInput().value = text;
    filterInput().dispatchEvent(new Event("input"));
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
    trigger = fixture.nativeElement.querySelector(".cube-tree-select__trigger");
  });

  describe("[placeholder]", () => {
    it("no value: shows the placeholder", () => {
      expect(trigger.textContent).toContain("Pick a file");
    });
  });

  describe("form control", () => {
    it("value set from outside: shows the node label in the has-value state", async () => {
      host.control.setValue(NODES[1].children![0]);
      await fixture.whenStable();
      expect(trigger.textContent).toContain("banner.jpg");
      expect(root().classList).toContain("cube-tree-select--has-value");
    });

    it("disabled: disables the trigger", async () => {
      host.control.disable();
      await fixture.whenStable();

      expect(trigger.disabled).toBe(true);
      expect(root().classList).toContain("cube-tree-select--disabled");
    });
  });

  describe("click", () => {
    it("closed panel: opens the panel and emits (openedChange)", async () => {
      trigger.click();
      await fixture.whenStable();

      expect(panel()).not.toBeNull();
      expect(host.opened).toEqual([true]);
    });
  });

  describe("[options]", () => {
    const withLoadedChildren = (): TreeNode<string>[] => [...NODES.slice(0, 2), { ...NODES[2], children: [{ key: "new", label: "new.zip" }] }];

    it("children loaded below a checked node: checks them, writes the form control and emits (selectionChange)", async () => {
      host.selectionMode.set("checkbox");
      host.control.setValue([NODES[2]]);
      await fixture.whenStable();

      host.nodes.set(withLoadedChildren());
      await fixture.whenStable();

      expect(keysOf(host.control.value)).toEqual(["empty", "new"]);
      expect(keysOf(host.lastSelection)).toEqual(["empty", "new"]);
    });

    it("children loaded below a node that is not checked: leaves the form control alone", async () => {
      host.selectionMode.set("checkbox");
      host.control.setValue([NODES[1]]);
      await fixture.whenStable();

      host.nodes.set(withLoadedChildren());
      await fixture.whenStable();

      expect(keysOf(host.control.value)).toEqual(["patches"]);
      expect(host.lastSelection).toBeUndefined();
    });

    beforeEach(async () => {
      trigger.click();
      await fixture.whenStable();
    });

    it("by default: renders the children of expanded nodes only with their level and toggle state", () => {
      expect(labels()).toEqual(["Designs", "Patches", "banner.jpg", "logo.png", "Empty folder"]);
      expect(item("Designs").getAttribute("aria-expanded")).toBe("false");
      expect(item("banner.jpg").getAttribute("aria-level")).toBe("2");
      expect(item("banner.jpg").getAttribute("aria-expanded")).toBeNull();
      expect(item("Empty folder").getAttribute("aria-expanded")).toBe("false"); // leaf: false forces a toggler
    });
  });

  describe("toggler click", () => {
    beforeEach(async () => {
      trigger.click();
      await fixture.whenStable();

      toggler("Designs").click();
      await fixture.whenStable();
    });

    it("collapsed node: shows its children without selecting it and emits (nodeExpand)", () => {
      expect(labels()).toEqual(["Designs", "Web", "Handbook", "Patches", "banner.jpg", "logo.png", "Empty folder"]);
      expect(host.expanded).toEqual(["designs"]);
      expect(host.control.value).toBeNull(); // the toggler does not select
    });

    it("expanded node: hides its children without touching the input nodes", async () => {
      toggler("Patches").click();
      await fixture.whenStable();
      expect(labels()).toEqual(["Designs", "Web", "Handbook", "Patches", "Empty folder"]);
      expect(labels()).not.toContain("banner.jpg");
      expect(NODES[1].expanded).toBe(true); // input nodes are never mutated
    });
  });

  describe("(nodeCollapse)", () => {
    it("toggler click: emits the node", async () => {
      trigger.click();
      await fixture.whenStable();

      toggler("Patches").click();
      await fixture.whenStable();
      expect(host.collapsed).toEqual(["patches"]);
    });
  });

  describe("node click", () => {
    beforeEach(async () => {
      trigger.click();
      await fixture.whenStable();
    });

    it("unselectable node: keeps the value with the panel open", async () => {
      item("logo.png").click();
      await fixture.whenStable();
      expect(host.control.value).toBeNull();
      expect(panel()).not.toBeNull();
    });

    it("selectable node: closes the panel with the node written to the form control and emits (selectionChange) and (openedChange)", async () => {
      item("banner.jpg").click();
      await fixture.whenStable();
      expect(keysOf(host.control.value)).toEqual(["banner"]);
      expect(panel()).toBeNull();
      expect(keysOf(host.lastSelection)).toEqual(["banner"]);
      expect(host.opened).toEqual([true, false]);
    });
  });

  describe("[selectableGroups]", () => {
    it("on: exposes a group as selectable", async () => {
      trigger.click();
      await fixture.whenStable();

      expect(item("Designs").getAttribute("aria-selected")).toBe("false");
    });

    it("on, group clicked: closes the panel with the group selected but not expanded", async () => {
      trigger.click();
      await fixture.whenStable();

      item("Designs").click();
      await fixture.whenStable();
      expect(keysOf(host.control.value)).toEqual(["designs"]);
      expect(host.expanded).toEqual([]);
      expect(panel()).toBeNull();
    });

    it("on, Enter on a group: closes the panel with the group selected", async () => {
      keydown("ArrowDown");
      keydown("Enter");
      await fixture.whenStable();
      expect(keysOf(host.control.value)).toEqual(["designs"]);
      expect(panel()).toBeNull();
    });

    it("on, group with selectable false: exposes no selected state", async () => {
      // A node that opts out through `selectable: false` is never selectable, even as a group.
      host.nodes.set([...NODES, SYSTEM_NODE]);
      trigger.click();
      await fixture.whenStable();
      expect(item("System").getAttribute("aria-selected")).toBeNull();
    });

    it("on, group with selectable false clicked: collapses it without changing the value", async () => {
      trigger.click();
      await fixture.whenStable();

      item("Designs").click();
      await fixture.whenStable();

      host.nodes.set([...NODES, SYSTEM_NODE]);
      trigger.click();
      await fixture.whenStable();

      item("System").click();
      await fixture.whenStable();
      expect(keysOf(host.control.value)).toEqual(["designs"]);
      expect(labels()).not.toContain("bin"); // clicking the unselectable group collapsed it instead
    });

    it("off: exposes no selected state on a group", async () => {
      host.selectableGroups.set(false);
      await fixture.whenStable();

      trigger.click();
      await fixture.whenStable();
      expect(item("Designs").getAttribute("aria-selected")).toBeNull();
    });

    it("off, group clicked: expands it without selecting it or closing the panel", async () => {
      host.selectableGroups.set(false);
      await fixture.whenStable();

      trigger.click();
      await fixture.whenStable();

      item("Designs").click();
      await fixture.whenStable();
      expect(host.control.value).toBeNull();
      expect(labels()).toContain("Web");
      expect(panel()).not.toBeNull();
    });

    it("off, Enter on a group: expands it", async () => {
      host.selectableGroups.set(false);
      await fixture.whenStable();

      keydown("ArrowDown");
      keydown("ArrowRight");
      await fixture.whenStable();

      keydown("ArrowDown");
      keydown("ArrowDown");
      await fixture.whenStable();

      // Enter on a group expands it (groups are not selectable here).
      keydown("Enter");
      await fixture.whenStable();
      expect(labels()).toContain("Icons.svg");
    });

    it("off in multiple mode, group clicked: toggles it without selecting it", async () => {
      host.selectionMode.set("multiple");
      host.selectableGroups.set(false);
      await fixture.whenStable();

      trigger.click();
      await fixture.whenStable();
      item("banner.jpg").click();
      await fixture.whenStable();

      // With selectableGroups off, clicking a group collapses/expands it instead of selecting it.
      item("Patches").click();
      await fixture.whenStable();
      expect(keysOf(host.control.value)).toEqual(["banner"]);
      expect(labels()).not.toContain("banner.jpg");
      item("Patches").click();
      await fixture.whenStable();
      expect(labels()).toContain("banner.jpg");
    });

    it("off with a strict query leaving a group without children: exposes no selected state", async () => {
      host.selectableGroups.set(false);
      host.filter.set(true);
      host.filterMode.set("strict");
      await fixture.whenStable();

      trigger.click();
      await fixture.whenStable();
      typeFilter("web");
      await fixture.whenStable();
      expect(labels()).toEqual(["Designs", "Web"]);
      expect(item("Web").getAttribute("aria-selected")).toBeNull();
    });

    it("off with a strict query leaving a group without children, group clicked: keeps the value with the panel open", async () => {
      host.selectableGroups.set(false);
      host.filter.set(true);
      host.filterMode.set("strict");
      await fixture.whenStable();

      trigger.click();
      await fixture.whenStable();
      typeFilter("web");
      await fixture.whenStable();

      item("Web").click();
      await fixture.whenStable();
      expect(host.control.value).toBeNull();
      expect(panel()).not.toBeNull();
    });
  });

  describe("[selectionMode]", () => {
    beforeEach(async () => {
      host.selectionMode.set("multiple");
      await fixture.whenStable();

      trigger.click();
      await fixture.whenStable();
    });

    it("multiple, node clicked: adds it to the shown value with the panel open", async () => {
      item("banner.jpg").click();
      await fixture.whenStable();

      expect(keysOf(host.control.value)).toEqual(["banner"]);
      expect(panel()).not.toBeNull();
      expect(trigger.textContent).toContain("banner.jpg");
    });

    it("multiple, nodes clicked: keeps the click order", async () => {
      item("banner.jpg").click();
      item("Empty folder").click();
      item("Patches").click();
      await fixture.whenStable();
      expect(keysOf(host.control.value)).toEqual(["banner", "empty", "patches"]);
      expect(trigger.textContent).toContain("banner.jpg, Empty folder, Patches");
    });

    it("multiple, selected node clicked: removes it", async () => {
      item("banner.jpg").click();
      item("Empty folder").click();
      item("Patches").click();
      await fixture.whenStable();

      item("Empty folder").click();
      await fixture.whenStable();
      expect(keysOf(host.control.value)).toEqual(["banner", "patches"]);
    });
  });

  describe("[display]", () => {
    beforeEach(async () => {
      host.selectionMode.set("multiple");
      await fixture.whenStable();

      trigger.click();
      await fixture.whenStable();
      item("banner.jpg").click();
      await fixture.whenStable();

      host.display.set("chip");
      await fixture.whenStable();
    });

    it("chip: renders a chip per selected node", () => {
      const chips: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll(".cube-tree-select__chip"));

      expect(chips.map((chip) => chip.textContent?.trim())).toEqual(["banner.jpg"]);
    });

    it("chip remove click: removes its node without closing the panel", async () => {
      (fixture.nativeElement.querySelector(".cube-tree-select__chip-remove") as HTMLElement).click();
      await fixture.whenStable();
      expect(host.control.value).toEqual([]);
      expect(panel()).not.toBeNull();
    });

    it("chip remove click in checkbox mode on a node with selectable false: removes it", async () => {
      host.selectionMode.set("checkbox");
      host.control.setValue([NODES[1].children![1]]);
      await fixture.whenStable();

      chipRemove("logo.png").click();
      await fixture.whenStable();
      expect(host.control.value).toEqual([]);
    });
  });

  describe("[maxSelectedLabels]", () => {
    it("more nodes than the maximum: collapses to the count label", async () => {
      host.selectionMode.set("multiple");
      host.maxSelectedLabels.set(1);
      host.control.setValue([NODES[1], NODES[1].children![0]]);
      await fixture.whenStable();
      expect(trigger.textContent).toContain("2 selected");
    });
  });

  describe("[selectedItemsLabel]", () => {
    beforeEach(() => {
      host.selectionMode.set("multiple");
      host.maxSelectedLabels.set(0);
      host.control.setValue([NODES[1], NODES[1].children![0]]);
    });

    it("text with {count}: shows it with the number of selected nodes", async () => {
      host.selectedItemsLabel.set("{count} files chosen");
      await fixture.whenStable();
      expect(trigger.textContent).toContain("2 files chosen");
    });

    it("null with German in use: shows the German count text", async () => {
      TestBed.inject(TextsService).use("de");
      await fixture.whenStable();
      expect(trigger.textContent).toContain("2 ausgewählt");
    });
  });

  describe("[propagateSelectionDown]", () => {
    beforeEach(async () => {
      host.selectionMode.set("checkbox");
      await fixture.whenStable();
    });

    it("group checked: checks its selectable children", async () => {
      trigger.click();
      await fixture.whenStable();
      item("Patches").click();
      await fixture.whenStable();
      // logo.png is not selectable, so only the selectable child is checked and the parent counts as fully selected.
      expect(keysOf(host.control.value)).toEqual(["patches", "banner"]);
      expect(item("Patches").getAttribute("aria-checked")).toBe("true");
      expect(item("Patches").hasAttribute("aria-selected")).toBe(false);
    });

    it("off in both directions: checks the clicked nodes only", async () => {
      host.propagateDown.set(false);
      host.propagateUp.set(false);
      await fixture.whenStable();

      trigger.click();
      await fixture.whenStable();
      item("Patches").click();
      await fixture.whenStable();
      expect(keysOf(host.control.value)).toEqual(["patches"]);

      item("banner.jpg").click();
      await fixture.whenStable();
      expect(keysOf(host.control.value)).toEqual(["patches", "banner"]);
    });

    it("chip remove click on a checked group: unchecks its children and emits (selectionChange)", async () => {
      host.display.set("chip");
      host.control.setValue([NODES[1], NODES[1].children![0]]);
      await fixture.whenStable();

      chipRemove("Patches").click();
      await fixture.whenStable();
      expect(keysOf(host.control.value)).toEqual([]);
      expect(keysOf(host.lastSelection)).toEqual([]);
    });
  });

  describe("[propagateSelectionUp]", () => {
    beforeEach(async () => {
      host.selectionMode.set("checkbox");
      await fixture.whenStable();

      trigger.click();
      await fixture.whenStable();
      item("Patches").click();
      await fixture.whenStable();

      toggler("Designs").click();
      await fixture.whenStable();
      toggler("Web").click();
      await fixture.whenStable();
      item("Export.csv").click();
      await fixture.whenStable();
    });

    it("some children checked: marks the ancestors mixed", () => {
      // Checkbox mode reports the nodes in tree order.
      expect(keysOf(host.control.value)).toEqual(["export", "patches", "banner"]);
      expect(item("Web").getAttribute("aria-checked")).toBe("mixed");
      expect(item("Designs").getAttribute("aria-checked")).toBe("mixed");
      expect(item("Web").querySelector(".cube-check-indicator--partial")).not.toBeNull();
    });

    it("all children checked: checks the parent", async () => {
      item("Roadmap.md").click();
      await fixture.whenStable();
      expect(keysOf(host.control.value)).toEqual(["web", "export", "roadmap", "patches", "banner"]);
      expect(item("Web").getAttribute("aria-checked")).toBe("true");
      expect(item("Designs").getAttribute("aria-checked")).toBe("mixed"); // Handbook is still unchecked
    });

    it("checked group unchecked: unchecks its ancestors", async () => {
      item("Roadmap.md").click();
      await fixture.whenStable();

      item("Web").click();
      await fixture.whenStable();
      expect(keysOf(host.control.value)).toEqual(["patches", "banner"]);
      expect(item("Designs").getAttribute("aria-checked")).toBe("false");
    });

    it("chip remove click on a child of a checked parent: unchecks the parent", async () => {
      host.display.set("chip");
      await fixture.whenStable();

      chipRemove("banner.jpg").click();
      await fixture.whenStable();
      expect(keysOf(host.control.value)).toEqual(["export"]);
    });
  });

  describe("keydown", () => {
    it("ArrowDown on a closed panel: opens it on the first node", async () => {
      keydown("ArrowDown");
      await fixture.whenStable();
      expect(panel()).not.toBeNull();
      expect(activeLabel()).toBe("Designs");
    });

    it("ArrowDown with a selected value: opens with its ancestors expanded and highlighted", async () => {
      host.control.setValue(NODES[0].children![0].children![1]);
      await fixture.whenStable();

      keydown("ArrowDown");
      await fixture.whenStable();
      expect(labels()).toContain("Roadmap.md");
      expect(activeLabel()).toBe("Roadmap.md");
      expect(item("Roadmap.md").getAttribute("aria-selected")).toBe("true");
      expect(trigger.getAttribute("aria-activedescendant")).toBe(item("Roadmap.md").id);
    });

    it("arrow keys: expand, enter and leave groups", async () => {
      keydown("ArrowDown");
      await fixture.whenStable();

      keydown("ArrowRight");
      await fixture.whenStable();
      expect(labels()).toContain("Web");
      expect(activeLabel()).toBe("Designs");

      keydown("ArrowRight");
      await fixture.whenStable();
      expect(activeLabel()).toBe("Web");

      keydown("ArrowRight");
      keydown("ArrowDown");
      await fixture.whenStable();
      expect(activeLabel()).toBe("Export.csv");

      keydown("ArrowLeft");
      await fixture.whenStable();
      expect(activeLabel()).toBe("Web");

      keydown("ArrowLeft");
      await fixture.whenStable();
      expect(labels()).not.toContain("Export.csv");
      expect(activeLabel()).toBe("Web");
    });

    it("End and Home: jump to the last and the first visible node", async () => {
      keydown("ArrowDown");
      keydown("ArrowRight");
      await fixture.whenStable();

      keydown("End");
      await fixture.whenStable();
      expect(activeLabel()).toBe("Empty folder");

      keydown("Home");
      keydown("ArrowDown");
      keydown("ArrowDown");
      await fixture.whenStable();
      expect(activeLabel()).toBe("Handbook");
    });

    it("Enter on a leaf: closes the panel with the leaf selected", async () => {
      keydown("ArrowDown");
      keydown("ArrowRight");
      await fixture.whenStable();

      keydown("ArrowDown");
      keydown("ArrowDown");
      keydown("ArrowRight");
      await fixture.whenStable();

      keydown("ArrowDown");
      keydown("Enter");
      await fixture.whenStable();
      expect(keysOf(host.control.value)).toEqual(["icons"]);
      expect(panel()).toBeNull();
    });

    it("Escape: closes the panel", async () => {
      trigger.click();
      await fixture.whenStable();
      keydown("Escape");
      await fixture.whenStable();
      expect(panel()).toBeNull();
    });

    it("Backspace on the trigger: clears the value and emits (selectionChange)", async () => {
      host.selectionMode.set("multiple");
      host.control.setValue([NODES[2]]);
      await fixture.whenStable();

      keydown("Backspace");
      await fixture.whenStable();
      expect(host.control.value).toEqual([]);
      expect(host.lastSelection).toEqual([]);
    });

    it("Delete on the trigger: clears the value", async () => {
      host.selectionMode.set("multiple");
      host.control.setValue([NODES[2]]);
      await fixture.whenStable();

      keydown("Delete");
      await fixture.whenStable();
      expect(host.control.value).toEqual([]);
    });

    it("Delete in the filter input: keeps the value with the panel open", async () => {
      host.selectionMode.set("multiple");
      host.filter.set(true);
      host.control.setValue([NODES[2]]);
      await fixture.whenStable();

      trigger.click();
      await fixture.whenStable();
      keydown("Delete", filterInput());
      await fixture.whenStable();
      expect(keysOf(host.control.value)).toEqual(["empty"]);
      expect(panel()).not.toBeNull();
    });

    it("disabled: keeps the panel closed", async () => {
      host.control.disable();
      await fixture.whenStable();

      keydown("ArrowDown");
      await fixture.whenStable();
      expect(panel()).toBeNull();
    });
  });

  describe("mousedown", () => {
    it("on a node: is cancelled, so the focus stays on the trigger", async () => {
      trigger.click();
      await fixture.whenStable();

      const press = new MouseEvent("mousedown", { bubbles: true, cancelable: true });

      items()[0].dispatchEvent(press);

      expect(press.defaultPrevented).toBe(true);
    });
  });

  describe("pointerdown", () => {
    it("outside the component: closes the panel", async () => {
      trigger.click();
      await fixture.whenStable();
      document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
      await fixture.whenStable();
      expect(panel()).toBeNull();
    });
  });

  describe("[filter]", () => {
    const selectMatch = async (): Promise<void> => {
      typeFilter("road");
      await fixture.whenStable();

      keydown("End", filterInput());
      keydown("Enter", filterInput());
      await fixture.whenStable();
    };

    beforeEach(async () => {
      host.filter.set(true);
      await fixture.whenStable();

      trigger.click();
      await fixture.whenStable();
    });

    it("open panel: labels the input with filterAriaLabel", () => {
      expect(filterInput().getAttribute("aria-label")).toBe("Search files");
    });

    it("query: keeps the matches with their expanded ancestors and the first node active", async () => {
      typeFilter("road");
      await fixture.whenStable();

      expect(labels()).toEqual(["Designs", "Web", "Roadmap.md"]);
      expect(activeLabel()).toBe("Designs");
    });

    it("query without a match: shows the empty filter message", async () => {
      typeFilter("zzz");
      await fixture.whenStable();
      expect(items()).toHaveLength(0);
      expect(fixture.nativeElement.querySelector(".cube-tree-select__empty").textContent).toContain("No results found");
    });

    it("End and Enter on a match: closes the panel with the match selected", async () => {
      await selectMatch();
      expect(keysOf(host.control.value)).toEqual(["roadmap"]);
      expect(panel()).toBeNull();
    });

    it("reopen: resets the filter", async () => {
      await selectMatch();

      trigger.click();
      await fixture.whenStable();
      expect(filterInput().value).toBe("");
      expect(labels()).toContain("Patches");
    });

    it("toggler click on a node opened by the query: collapses it and emits (nodeCollapse)", async () => {
      typeFilter("road");
      await fixture.whenStable();

      toggler("Web").click();
      await fixture.whenStable();
      expect(labels()).toEqual(["Designs", "Web"]);
      expect(item("Web").getAttribute("aria-expanded")).toBe("false");
      expect(host.collapsed).toEqual(["web"]);
    });
  });

  describe("[filterMode]", () => {
    beforeEach(async () => {
      host.filter.set(true);
      await fixture.whenStable();

      trigger.click();
      await fixture.whenStable();
      typeFilter("web");
      await fixture.whenStable();
    });

    it("lenient, collapsed match: keeps its group collapsed", () => {
      expect(labels()).toEqual(["Designs", "Web"]);
    });

    it("lenient, match expanded: shows its whole subtree", async () => {
      // Lenient: the matched group keeps its children, so expanding it shows them.
      keydown("ArrowDown", filterInput());
      keydown("ArrowRight", filterInput());
      await fixture.whenStable();
      expect(labels()).toEqual(["Designs", "Web", "Export.csv", "Roadmap.md"]);
    });

    it("strict: keeps the matches and their ancestors only", async () => {
      keydown("ArrowDown", filterInput());
      keydown("ArrowRight", filterInput());
      await fixture.whenStable();

      // Strict: only matches and their ancestors survive; the group has nothing left to expand.
      host.filterMode.set("strict");
      await fixture.whenStable();
      expect(labels()).toEqual(["Designs", "Web"]);
      expect(item("Web").getAttribute("aria-expanded")).toBeNull();
    });
  });

  describe("[filterBy]", () => {
    beforeEach(async () => {
      host.filter.set(true);
      host.filterBy.set((node, query) => (node.data ?? "").includes(query));
      await fixture.whenStable();

      trigger.click();
      await fixture.whenStable();
    });

    it("custom matcher: decides which nodes match", async () => {
      typeFilter("/");
      await fixture.whenStable();
      expect(labels()).toEqual(["Designs"]); // only Designs carries data
    });

    it("custom matcher: replaces the label match", async () => {
      typeFilter("pat");
      await fixture.whenStable();
      expect(labels()).toEqual([]); // labels are not consulted any more
    });
  });

  describe("[clearable]", () => {
    let clearButton: HTMLButtonElement | null;

    beforeEach(async () => {
      host.control.setValue(NODES[2]);
      await fixture.whenStable();

      clearButton = fixture.nativeElement.querySelector(".cube-tree-select__clear");
    });

    it("value selected: shows the clear button", () => {
      expect(clearButton).not.toBeNull();
    });

    it("clear button: removes itself along with the value and emits (selectionChange)", async () => {
      clearButton!.click();
      await fixture.whenStable();

      expect(host.control.value).toBeNull();
      expect(fixture.nativeElement.querySelector(".cube-tree-select__clear")).toBeNull();
      expect(host.lastSelection).toBeNull();
    });
  });

  describe("blur", () => {
    it("required control without a value: marks the host invalid", async () => {
      expect(root().classList).not.toContain("cube-tree-select--invalid");

      trigger.dispatchEvent(new Event("blur"));
      await fixture.whenStable();

      expect(host.control.touched).toBe(true);
      expect(root().classList).toContain("cube-tree-select--invalid");
      expect(trigger.getAttribute("aria-invalid")).toBe("true");
    });

    it("focus moving into the filter input: keeps the control untouched", async () => {
      host.filter.set(true);
      await fixture.whenStable();

      trigger.click();
      await fixture.whenStable();
      trigger.dispatchEvent(new FocusEvent("blur", { relatedTarget: filterInput() }));
      await fixture.whenStable();
      expect(host.control.touched).toBe(false);
    });

    it("focus leaving the trigger for the outside: marks the control touched", async () => {
      host.filter.set(true);
      await fixture.whenStable();

      trigger.click();
      await fixture.whenStable();
      trigger.dispatchEvent(new FocusEvent("blur", { relatedTarget: document.body }));
      await fixture.whenStable();
      expect(host.control.touched).toBe(true);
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
    it("by default: generates the trigger id", () => {
      expect(trigger.id).toMatch(/^cube-tree-select-\d+-trigger$/);
    });

    it("set: lets an external label reference the trigger", async () => {
      const externalFixture = TestBed.createComponent(ExternalLabelHostComponent);

      await externalFixture.whenStable();
      const externalTrigger: HTMLButtonElement = externalFixture.nativeElement.querySelector(".cube-tree-select__trigger");

      expect(externalTrigger.id).toBe("file-picker");
      expect((externalFixture.nativeElement.querySelector("label") as HTMLLabelElement).control).toBe(externalTrigger);
    });

    it("empty: generates the trigger id and links the label to it", async () => {
      const emptyFixture = TestBed.createComponent(EmptyInputIdHostComponent);

      await emptyFixture.whenStable();
      const emptyTrigger: HTMLButtonElement = emptyFixture.nativeElement.querySelector(".cube-tree-select__trigger");

      expect(emptyTrigger.id).toMatch(/^cube-tree-select-\d+-trigger$/);
      expect((emptyFixture.nativeElement.querySelector("label") as HTMLLabelElement).control).toBe(emptyTrigger);
    });
  });

  describe("[ariaLabel]", () => {
    it("empty: leaves the attribute off the trigger", () => {
      expect(trigger.hasAttribute("aria-label")).toBe(false);
    });

    it("set: labels the trigger", async () => {
      host.ariaLabel.set("File picker");
      await fixture.whenStable();
      expect(trigger.getAttribute("aria-label")).toBe("File picker");
    });
  });

  describe("[ariaLabelledBy]", () => {
    it("empty: leaves the attribute off the trigger", () => {
      expect(trigger.hasAttribute("aria-labelledby")).toBe(false);
    });

    it("set: links the trigger to the label", async () => {
      host.ariaLabelledBy.set("external-label");
      await fixture.whenStable();
      expect(trigger.getAttribute("aria-labelledby")).toBe("external-label");
    });
  });

  describe("[size]", () => {
    it("by default: adds no size class", () => {
      expect(root().classList).not.toContain("cube-tree-select--sm");
    });

    it("sm: adds the size class", async () => {
      host.size.set("sm");
      await fixture.whenStable();
      expect(root().classList).toContain("cube-tree-select--sm");
    });

    it("sm changed to lg: replaces the size class", async () => {
      host.size.set("sm");
      await fixture.whenStable();

      host.size.set("lg");
      await fixture.whenStable();
      expect(root().classList).not.toContain("cube-tree-select--sm");
      expect(root().classList).toContain("cube-tree-select--lg");
    });
  });

  describe("[variant]", () => {
    it("by default: adds no variant class", () => {
      expect(root().classList).not.toContain("cube-tree-select--variant-filled");
    });

    it("filled: adds the variant class", async () => {
      host.variant.set("filled");
      await fixture.whenStable();
      expect(root().classList).toContain("cube-tree-select--variant-filled");
    });
  });
});
