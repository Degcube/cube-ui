import { Component, signal, viewChild } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { TreeFilterMode, TreeNode, TreeSelection, TreeSelectionMode } from "../../interfaces/tree-node";
import { TreeNodeTemplateDirective } from "./tree-node-template.directive";
import { TreeComponent } from "./tree.component";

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

const keysOf = (value: TreeSelection<string>): string[] => (value === null ? [] : Array.isArray(value) ? value.map((node) => node.key) : [value.key]);

@Component({
  imports: [TreeComponent, TreeNodeTemplateDirective],
  template: `<cube-tree
    [nodes]="nodes()"
    [selectionMode]="selectionMode()"
    [(selection)]="selection"
    [metaKeySelection]="metaKeySelection()"
    [propagateSelectionDown]="propagateDown()"
    [propagateSelectionUp]="propagateUp()"
    [filter]="filter()"
    [filterMode]="filterMode()"
    [loading]="loading()"
    [disabled]="disabled()"
    (nodeSelect)="selected.push($event.key)"
    (nodeUnselect)="unselected.push($event.key)"
    (nodeExpand)="expanded.push($event.key)"
    (nodeCollapse)="collapsed.push($event.key)">
    @if (useTemplate()) {
      <ng-template cubeTreeNode [cubeTreeNodeOf]="nodes()" let-node let-level="level">
        <em>{{ node.label }} (level {{ level }})</em>
        <input class="rename" [value]="node.label" />
        <button type="button" class="more" aria-label="More"></button>
      </ng-template>
    }
  </cube-tree>`,
})
class HostComponent {
  public readonly tree = viewChild.required(TreeComponent<string>);
  public readonly nodes = signal<TreeNode<string>[]>(NODES);
  public readonly selectionMode = signal<TreeSelectionMode | null>(null);
  public readonly selection = signal<TreeSelection<string>>(null);
  public readonly metaKeySelection = signal(false);
  public readonly propagateDown = signal(true);
  public readonly propagateUp = signal(true);
  public readonly filter = signal(false);
  public readonly filterMode = signal<TreeFilterMode>("lenient");
  public readonly loading = signal(false);
  public readonly disabled = signal(false);
  public readonly useTemplate = signal(false);
  public readonly selected: string[] = [];
  public readonly unselected: string[] = [];
  public readonly expanded: string[] = [];
  public readonly collapsed: string[] = [];
}

describe("TreeComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;

  const items = (): HTMLElement[] => Array.from(fixture.nativeElement.querySelectorAll(".cube-tree__item"));
  const labels = (): string[] => items().map((el) => el.textContent?.trim() ?? "");
  const filterInput = (): HTMLInputElement => fixture.nativeElement.querySelector(".cube-tree__filter-input");
  const typeFilter = (text: string): void => {
    filterInput().value = text;
    filterInput().dispatchEvent(new Event("input"));
  };
  const item = (label: string): HTMLElement => {
    const found = items().find((el) => el.textContent?.trim() === label);

    if (!found)
      throw new Error(`No item "${label}"`);

    return found;
  };
  const key = (el: HTMLElement, name: string, init: KeyboardEventInit = {}): void => {
    el.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true, ...init }));
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
  });

  describe("[nodes]", () => {
    const withLoadedChildren = (): TreeNode<string>[] => [
      ...NODES.slice(0, 2),
      {
        ...NODES[2],
        expanded: true,
        children: [
          { key: "new", label: "new.zip" },
          { key: "locked", label: "locked.zip", selectable: false },
        ],
      },
    ];

    it("children loaded below a checked node: checks the selectable ones as well", async () => {
      host.selectionMode.set("checkbox");
      await fixture.whenStable();
      item("Empty folder").click();
      await fixture.whenStable();

      host.nodes.set(withLoadedChildren());
      await fixture.whenStable();

      expect(keysOf(host.selection())).toEqual(["empty", "new"]);
      expect(item("new.zip").getAttribute("aria-checked")).toBe("true");
      expect(item("Empty folder").getAttribute("aria-checked")).toBe("true");
    });

    it("children loaded below a node that is not checked: leaves the selection alone", async () => {
      host.selectionMode.set("checkbox");
      await fixture.whenStable();

      host.nodes.set(withLoadedChildren());
      await fixture.whenStable();

      expect(keysOf(host.selection())).toEqual([]);
      expect(item("new.zip").getAttribute("aria-checked")).toBe("false");
    });

    it("children loaded below a checked node with [propagateSelectionDown] off: leaves them unchecked", async () => {
      host.selectionMode.set("checkbox");
      host.propagateDown.set(false);
      await fixture.whenStable();
      item("Empty folder").click();
      await fixture.whenStable();

      host.nodes.set(withLoadedChildren());
      await fixture.whenStable();

      expect(keysOf(host.selection())).toEqual(["empty"]);
    });

    it("by default: renders the children of expanded nodes only with their position and toggle state", () => {
      expect(labels()).toEqual(["Designs", "Patches", "banner.jpg", "logo.png", "Empty folder"]);
      expect(item("Designs").getAttribute("aria-expanded")).toBe("false");
      expect(item("Patches").getAttribute("aria-expanded")).toBe("true");
      expect(item("banner.jpg").getAttribute("aria-level")).toBe("2");
      expect(item("banner.jpg").getAttribute("aria-posinset")).toBe("1");
      expect(item("banner.jpg").getAttribute("aria-setsize")).toBe("2");
      expect(item("banner.jpg").getAttribute("aria-expanded")).toBeNull();
      // Lazy nodes get a toggle without children.
      expect(item("Empty folder").getAttribute("aria-expanded")).toBe("false");
    });

    it("node loading: shows a spinner on its toggler", async () => {
      host.nodes.set([...NODES.slice(0, 2), { ...NODES[2], loading: true }]);
      await fixture.whenStable();
      expect(item("Empty folder").querySelector(".cube-tree__toggler .cube-icon--spin")).not.toBeNull();
    });

    it("children arriving for an expanded lazy node: keeps it expanded", async () => {
      item("Empty folder").querySelector<HTMLElement>(".cube-tree__toggler")?.click();
      await fixture.whenStable();

      host.nodes.set([...NODES.slice(0, 2), { ...NODES[2], children: [{ key: "old", label: "old.zip" }] }]);
      await fixture.whenStable();
      expect(labels()).toContain("old.zip");
    });

    it("empty: shows the empty message", async () => {
      host.nodes.set([]);
      await fixture.whenStable();
      expect(fixture.nativeElement.querySelector(".cube-tree__empty")?.textContent?.trim()).toBe("No nodes");
    });
  });

  describe("toggler click", () => {
    it("collapsed node: shows its children without touching the input nodes and emits (nodeExpand)", async () => {
      item("Designs").querySelector<HTMLElement>(".cube-tree__toggler")?.click();
      await fixture.whenStable();
      expect(labels()).toContain("Web");
      expect(NODES[0].expanded).toBeUndefined();
      expect(host.expanded).toEqual(["designs"]);
    });

    it("expanded node: hides its children and emits (nodeCollapse)", async () => {
      item("Designs").querySelector<HTMLElement>(".cube-tree__toggler")?.click();
      await fixture.whenStable();

      item("Designs").querySelector<HTMLElement>(".cube-tree__toggler")?.click();
      await fixture.whenStable();
      expect(labels()).not.toContain("Web");
      expect(host.collapsed).toEqual(["designs"]);
    });
  });

  describe("(nodeExpand)", () => {
    it("toggler click on a lazy node: emits the node", async () => {
      item("Empty folder").querySelector<HTMLElement>(".cube-tree__toggler")?.click();
      await fixture.whenStable();
      expect(host.expanded).toEqual(["empty"]);
    });
  });

  describe("[selectionMode]", () => {
    it("none, group clicked: toggles the group without selecting it", async () => {
      item("Designs").click();
      await fixture.whenStable();
      expect(labels()).toContain("Web");
      expect(host.selection()).toBeNull();
    });

    it("none, leaf clicked: selects nothing", async () => {
      item("banner.jpg").click();
      await fixture.whenStable();
      expect(host.selection()).toBeNull();
      expect(item("banner.jpg").getAttribute("aria-selected")).toBeNull();
    });

    it("single, node clicked: selects it and emits (nodeSelect)", async () => {
      host.selectionMode.set("single");
      await fixture.whenStable();

      item("banner.jpg").click();
      await fixture.whenStable();
      expect(keysOf(host.selection())).toEqual(["banner"]);
      expect(item("banner.jpg").getAttribute("aria-selected")).toBe("true");
      expect(item("banner.jpg").classList).toContain("cube-tree__item--selected");
      expect(host.selected).toEqual(["banner"]);
    });

    it("single, selected node clicked: unselects it and emits (nodeUnselect)", async () => {
      host.selectionMode.set("single");
      await fixture.whenStable();

      item("banner.jpg").click();
      await fixture.whenStable();

      item("banner.jpg").click();
      await fixture.whenStable();
      expect(host.selection()).toBeNull();
      expect(host.unselected).toEqual(["banner"]);
    });

    it("single, other node clicked: replaces the selection", async () => {
      host.selectionMode.set("single");
      await fixture.whenStable();

      item("banner.jpg").click();
      item("Patches").click();
      await fixture.whenStable();
      expect(keysOf(host.selection())).toEqual(["patches"]);
    });

    it("single, group clicked: keeps its expansion", async () => {
      host.selectionMode.set("single");
      await fixture.whenStable();

      item("Patches").click();
      await fixture.whenStable();
      // Selecting a group does not toggle its expansion.
      expect(labels()).toContain("banner.jpg");
    });

    it("multiple, nodes clicked: keeps the selection in tree order", async () => {
      host.selectionMode.set("multiple");
      await fixture.whenStable();

      item("banner.jpg").click();
      item("Patches").click();
      await fixture.whenStable();
      expect(keysOf(host.selection())).toEqual(["patches", "banner"]);
    });

    it("multiple, selected node clicked: removes it and emits (nodeUnselect)", async () => {
      host.selectionMode.set("multiple");
      await fixture.whenStable();

      item("banner.jpg").click();
      item("Patches").click();
      await fixture.whenStable();

      item("Patches").click();
      await fixture.whenStable();
      expect(keysOf(host.selection())).toEqual(["banner"]);
      expect(host.unselected).toEqual(["patches"]);
    });

    it("node with selectable false clicked: ignores the click", async () => {
      host.selectionMode.set("multiple");
      await fixture.whenStable();

      item("logo.png").click();
      await fixture.whenStable();
      expect(host.selection()).toBeNull();
      expect(item("logo.png").getAttribute("aria-selected")).toBeNull();
      expect(item("logo.png").classList).toContain("cube-tree__item--unselectable");
    });
  });

  describe("[selection]", () => {
    it("value set from outside: marks the node selected", async () => {
      host.selectionMode.set("single");
      host.selection.set(NODES[1]);
      await fixture.whenStable();
      expect(item("Patches").getAttribute("aria-selected")).toBe("true");
    });
  });

  describe("[metaKeySelection]", () => {
    beforeEach(async () => {
      host.selectionMode.set("multiple");
      host.metaKeySelection.set(true);
      await fixture.whenStable();
    });

    it("plain click: replaces the selection", async () => {
      item("banner.jpg").click();
      item("Patches").click();
      await fixture.whenStable();
      expect(keysOf(host.selection())).toEqual(["patches"]);
    });

    it("ctrl click: adds to the selection", async () => {
      item("Patches").click();
      await fixture.whenStable();

      item("banner.jpg").dispatchEvent(new MouseEvent("click", { bubbles: true, ctrlKey: true }));
      await fixture.whenStable();
      expect(keysOf(host.selection())).toEqual(["patches", "banner"]);
    });

    it("plain clicks on a node of several selected: narrows down, then clears the selection", async () => {
      item("Patches").click();
      await fixture.whenStable();

      item("banner.jpg").dispatchEvent(new MouseEvent("click", { bubbles: true, ctrlKey: true }));
      await fixture.whenStable();

      item("Patches").click();
      item("Patches").click();
      await fixture.whenStable();
      expect(host.selection()).toEqual([]);
    });
  });

  describe("[propagateSelectionDown]", () => {
    beforeEach(async () => {
      host.selectionMode.set("checkbox");
      await fixture.whenStable();
    });

    it("group checked: selects its descendants", async () => {
      item("Designs").click();
      await fixture.whenStable();
      expect(keysOf(host.selection())).toEqual(["designs", "web", "export", "roadmap", "handbook", "icons"]);
      expect(item("Designs").getAttribute("aria-checked")).toBe("true");
      expect(item("Designs").hasAttribute("aria-selected")).toBe(false);
    });

    it("unselectable child: skips it", async () => {
      item("Patches").click();
      await fixture.whenStable();
      expect(keysOf(host.selection())).toEqual(["patches", "banner"]);
      expect(item("logo.png").querySelector("cube-check-indicator")).toBeNull();
    });

    it("off in both directions: selects the clicked node only", async () => {
      host.propagateDown.set(false);
      host.propagateUp.set(false);
      await fixture.whenStable();
      item("Patches").click();
      await fixture.whenStable();
      expect(keysOf(host.selection())).toEqual(["patches"]);
    });
  });

  describe("[propagateSelectionUp]", () => {
    beforeEach(async () => {
      host.selectionMode.set("checkbox");
      await fixture.whenStable();

      item("Designs").click();
      await fixture.whenStable();

      host.tree().setExpanded(NODES[0], true);
      host.tree().setExpanded(NODES[0].children![0], true);
      await fixture.whenStable();
      item("Export.csv").click();
      await fixture.whenStable();
    });

    it("child unchecked: marks its ancestors partial", () => {
      expect(keysOf(host.selection())).toEqual(["roadmap", "handbook", "icons"]);
      expect(item("Designs").getAttribute("aria-checked")).toBe("mixed");
      expect(item("Web").getAttribute("aria-checked")).toBe("mixed");
      expect(item("Web").classList).toContain("cube-tree__item--partial");
    });

    it("all children checked again: checks the ancestors", async () => {
      item("Export.csv").click();
      await fixture.whenStable();
      expect(item("Web").getAttribute("aria-checked")).toBe("true");
      expect(item("Designs").getAttribute("aria-checked")).toBe("true");
    });
  });

  describe("keydown", () => {
    const expandDesigns = async (): Promise<void> => {
      const designs = item("Designs");

      designs.focus();
      key(designs, "ArrowRight");
      await fixture.whenStable();
    };

    beforeEach(async () => {
      host.selectionMode.set("single");
      await fixture.whenStable();
    });

    it("by default: keeps only the first item in the tab order", () => {
      expect(items().map((el) => el.tabIndex)).toEqual([0, -1, -1, -1, -1]);
    });

    it("ArrowRight on a collapsed node: expands it", async () => {
      const designs = item("Designs");

      designs.focus();
      key(designs, "ArrowRight");
      await fixture.whenStable();
      expect(labels()).toContain("Web");
      expect(designs.getAttribute("aria-expanded")).toBe("true");
    });

    it("ArrowRight on an expanded node: moves focus and the tab stop to its first child", async () => {
      await expandDesigns();

      key(item("Designs"), "ArrowRight");
      await fixture.whenStable();
      expect(document.activeElement).toBe(item("Web"));
      expect(item("Web").tabIndex).toBe(0);
      expect(item("Designs").tabIndex).toBe(-1);
    });

    it("ArrowLeft on a collapsed child: moves focus to its parent", async () => {
      await expandDesigns();

      key(item("Designs"), "ArrowRight");
      await fixture.whenStable();

      key(item("Web"), "ArrowLeft");
      await fixture.whenStable();
      expect(document.activeElement).toBe(item("Designs"));
    });

    it("ArrowLeft on an expanded node: collapses it", async () => {
      await expandDesigns();

      key(item("Designs"), "ArrowLeft");
      await fixture.whenStable();
      expect(labels()).not.toContain("Web");
    });

    it("End, ArrowUp and Home: move focus through the visible items", async () => {
      key(item("Designs"), "End");
      await fixture.whenStable();
      expect(document.activeElement).toBe(item("Empty folder"));

      key(item("Empty folder"), "ArrowUp");
      await fixture.whenStable();
      expect(document.activeElement).toBe(item("logo.png"));

      key(item("logo.png"), "Home");
      await fixture.whenStable();
      expect(document.activeElement).toBe(item("Designs"));
    });

    it("Enter: selects the focused node", async () => {
      key(item("Designs"), "ArrowDown");
      key(item("Patches"), "Enter");
      await fixture.whenStable();
      expect(keysOf(host.selection())).toEqual(["patches"]);
    });

    it("Space on the selected node: unselects it", async () => {
      key(item("Designs"), "ArrowDown");
      key(item("Patches"), "Enter");
      await fixture.whenStable();

      key(item("Patches"), " ");
      await fixture.whenStable();
      expect(host.selection()).toBeNull();
    });
  });

  describe("[filter]", () => {
    beforeEach(async () => {
      host.filter.set(true);
      await fixture.whenStable();
    });

    it("query: shows the matches below their opened ancestors", async () => {
      typeFilter("web");
      await fixture.whenStable();
      // Ancestors of a match are forced open; the match itself keeps its own expansion state but its subtree stays available.
      expect(labels()).toEqual(["Designs", "Web"]);
      expect(item("Web").getAttribute("aria-expanded")).toBe("false");
    });

    it("query without a match: shows the empty filter message", async () => {
      typeFilter("nothing here");
      await fixture.whenStable();
      expect(labels()).toEqual([]);
      expect(fixture.nativeElement.querySelector(".cube-tree__empty")?.textContent?.trim()).toBe("No results found");
    });

    it("query cleared: drops the expansion forced by the filter", async () => {
      typeFilter("web");
      await fixture.whenStable();

      typeFilter("");
      await fixture.whenStable();
      // Expansion forced by the filter does not stick.
      expect(labels()).toEqual(["Designs", "Patches", "banner.jpg", "logo.png", "Empty folder"]);
    });

    it("toggler click on a node opened by the query: collapses it and emits (nodeCollapse)", async () => {
      typeFilter("road");
      await fixture.whenStable();

      item("Web").querySelector<HTMLElement>(".cube-tree__toggler")?.click();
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

      typeFilter("web");
      await fixture.whenStable();
      item("Web").querySelector<HTMLElement>(".cube-tree__toggler")?.click();
      await fixture.whenStable();
    });

    it("lenient: keeps the subtree of a match", () => {
      expect(labels()).toEqual(["Designs", "Web", "Export.csv", "Roadmap.md"]);
    });

    it("strict: keeps the matches and their ancestors only", async () => {
      host.filterMode.set("strict");
      await fixture.whenStable();
      expect(labels()).toEqual(["Designs", "Web"]);
      expect(item("Web").getAttribute("aria-expanded")).toBeNull();
    });
  });

  describe("expandAll()", () => {
    beforeEach(async () => {
      host.tree().expandAll();
      await fixture.whenStable();
    });

    it("by default: expands every node with a nodeExpand for each collapsed one, lazy ones included", () => {
      expect(labels()).toEqual(["Designs", "Web", "Export.csv", "Roadmap.md", "Handbook", "Icons.svg", "Patches", "banner.jpg", "logo.png", "Empty folder"]);

      expect(host.expanded).toEqual(["designs", "web", "handbook", "empty"]);
    });
  });

  describe("collapseAll()", () => {
    beforeEach(async () => {
      host.tree().expandAll();
      await fixture.whenStable();

      host.tree().collapseAll();
      await fixture.whenStable();
    });

    it("everything expanded: collapses to the root nodes with a nodeCollapse for each node, lazy ones included", () => {
      expect(labels()).toEqual(["Designs", "Patches", "Empty folder"]);
      expect(host.collapsed).toEqual(["designs", "web", "handbook", "patches", "empty"]);
    });
  });

  describe("[loading]", () => {
    it("true: shows the overlay on a busy tree", async () => {
      host.loading.set(true);
      await fixture.whenStable();
      expect(fixture.nativeElement.querySelector(".cube-tree__loading")).not.toBeNull();
      expect(fixture.nativeElement.querySelector("[role=tree]").getAttribute("aria-busy")).toBe("true");
    });
  });

  describe("[disabled]", () => {
    beforeEach(async () => {
      host.selectionMode.set("single");
      host.disabled.set(true);
      await fixture.whenStable();
    });

    it("node click: selects nothing", async () => {
      item("banner.jpg").click();
      await fixture.whenStable();
      expect(host.selection()).toBeNull();
    });

    it("toggler click and ArrowRight: keep the node collapsed", async () => {
      item("Designs").querySelector<HTMLElement>(".cube-tree__toggler")!.click();
      key(item("Designs"), "ArrowRight");
      await fixture.whenStable();
      expect(labels()).not.toContain("Web");
    });

    it("true: marks the host disabled with every item out of the tab order", () => {
      expect(items().every((el) => el.tabIndex === -1)).toBe(true);
      expect(fixture.nativeElement.querySelector("cube-tree").classList).toContain("cube-tree--disabled");
    });
  });

  describe("cubeTreeNode", () => {
    it("template: renders the nodes with a typed context", async () => {
      host.useTemplate.set(true);
      await fixture.whenStable();
      expect(item("banner.jpg (level 1)").querySelector("em")).not.toBeNull();
      expect(labels()[0]).toBe("Designs (level 0)");
    });

    it("key pressed in a field of the template: stays with the field", async () => {
      host.useTemplate.set(true);
      host.selectionMode.set("single");
      await fixture.whenStable();

      const field = items()[0].querySelector<HTMLInputElement>(".rename")!;
      const space = new KeyboardEvent("keydown", { key: " ", bubbles: true, cancelable: true });
      const arrow = new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true });

      field.dispatchEvent(space);
      field.dispatchEvent(arrow);
      await fixture.whenStable();

      expect(space.defaultPrevented).toBe(false);
      expect(arrow.defaultPrevented).toBe(false);
      expect(host.selection()).toBeNull();
    });

    it("click on a button of the template: does not select the node", async () => {
      host.useTemplate.set(true);
      host.selectionMode.set("single");
      await fixture.whenStable();

      items()[0].querySelector<HTMLButtonElement>(".more")!.click();
      await fixture.whenStable();

      expect(host.selection()).toBeNull();
    });

    it("click on the text of the template: selects the node", async () => {
      host.useTemplate.set(true);
      host.selectionMode.set("single");
      await fixture.whenStable();

      items()[0].querySelector<HTMLElement>("em")!.click();
      await fixture.whenStable();

      expect(keysOf(host.selection())).toEqual(["designs"]);
    });
  });
});
