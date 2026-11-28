import { signal } from "@angular/core";
import { TreeNode, TreeSelection, TreeSelectionMode } from "../interfaces/tree-node";
import { defaultTreeMatcher } from "./tree-model";
import { TreeViewState } from "./tree-view";

const leaf = (key: string): TreeNode => ({ key, label: key });

const ab: TreeNode = { key: "ab", label: "ab", children: [leaf("a"), leaf("b")] };
const lazy: TreeNode = { key: "lazy", label: "lazy", leaf: false };
const nodes: TreeNode[] = [{ key: "root", label: "root", children: [ab] }, lazy];

describe("TreeViewState", () => {
  const selection = signal<TreeSelection>(null);
  const mode = signal<TreeSelectionMode | null>("checkbox");
  const events: [string, boolean][] = [];
  let view: TreeViewState<unknown>;

  const visibleKeys = (): string[] => view.visibleItems().map((item) => item.node.key);

  beforeEach(() => {
    selection.set(null);
    mode.set("checkbox");
    events.length = 0;
    view = new TreeViewState({
      nodes: () => nodes,
      selection,
      selectionMode: mode,
      filterMode: () => "lenient",
      filterBy: () => defaultTreeMatcher,
      propagation: () => ({ down: true, up: true }),
      isSelectable: (node) => node.selectable ?? true,
      onExpansionChange: (node, expanded) => events.push([node.key, expanded]),
    });
  });

  describe("visibleItems()", () => {
    it("by default: lists the top-level nodes", () => {
      expect(visibleKeys()).toEqual(["root", "lazy"]);
    });
  });

  describe("setExpanded()", () => {
    beforeEach(() => {
      view.setExpanded(nodes[0], true);
    });

    it("collapsed node: adds its children to the visible items and reports the change", () => {
      expect(visibleKeys()).toEqual(["root", "ab", "lazy"]);
      expect(events).toEqual([["root", true]]);
    });

    it("node opened by the filter: hides its children and reports the change", () => {
      view.filterText.set("b");
      events.length = 0;

      view.setExpanded(ab, false);
      expect(visibleKeys()).toEqual(["root", "ab"]);
      expect(events).toEqual([["ab", false]]);
    });

    it("node collapsed under the filter and expanded again: shows its children", () => {
      view.filterText.set("b");
      view.setExpanded(ab, false);

      view.setExpanded(ab, true);
      expect(visibleKeys()).toEqual(["root", "ab", "a", "b"]);
    });
  });

  describe("filterText", () => {
    it("text in another case: narrows the visible items to the matches", () => {
      view.setExpanded(nodes[0], true);

      view.filterText.set("LAZY");
      expect(visibleKeys()).toEqual(["lazy"]);
    });

    it("new text after a node was collapsed under the filter: opens it again", () => {
      view.filterText.set("b");
      view.setExpanded(ab, false);

      view.filterText.set("a");
      expect(visibleKeys()).toEqual(["root", "ab", "a", "b", "lazy"]);
    });
  });

  describe("valueNodes()", () => {
    it("single selected node: normalises it to a list", () => {
      selection.set(leaf("a"));
      expect(view.valueNodes().map((node) => node.key)).toEqual(["a"]);
    });
  });

  describe("isSelected()", () => {
    it("selected node: returns true", () => {
      selection.set(leaf("a"));
      expect(view.isSelected(leaf("a"))).toBe(true);
    });
  });

  describe("isPartial()", () => {
    beforeEach(() => {
      selection.set(leaf("a"));
    });

    it("checkbox mode with a selected descendant: returns true", () => {
      expect(view.isPartial(ab)).toBe(true);
      expect(view.isPartial(nodes[0])).toBe(true);
    });

    it("other selection mode: returns false", () => {
      mode.set("multiple");
      expect(view.isPartial(ab)).toBe(false);
    });
  });

  describe("setAllExpanded()", () => {
    beforeEach(() => {
      view.setExpanded(ab, true);
      events.length = 0;
    });

    it("expanding with one node already open: reports only the changed nodes", () => {
      view.setAllExpanded(true);
      expect(events).toEqual([
        ["root", true],
        ["lazy", true],
      ]);
    });

    it("expanding with every node open: reports nothing", () => {
      view.setAllExpanded(true);

      events.length = 0;
      view.setAllExpanded(true);
      expect(events).toEqual([]);
    });

    it("collapsing: leaves only the top-level nodes visible and reports every collapsed node once", () => {
      view.setAllExpanded(true);

      events.length = 0;
      view.setAllExpanded(false);
      expect(visibleKeys()).toEqual(["root", "lazy"]);
      expect(events).toEqual([
        ["root", false],
        ["ab", false],
        ["lazy", false],
      ]);
    });
  });

  describe("adoptLoadedChildren()", () => {
    const loaded: TreeNode[] = [nodes[0], { ...lazy, children: [leaf("x"), leaf("y")] }];
    const tree = signal<TreeNode[]>(nodes);
    const down = signal<boolean>(true);
    let lazyView: TreeViewState<unknown>;

    beforeEach(() => {
      tree.set(nodes);
      down.set(true);
      selection.set([lazy]);
      lazyView = new TreeViewState({
        nodes: tree,
        selection,
        selectionMode: mode,
        filterMode: () => "lenient",
        filterBy: () => defaultTreeMatcher,
        propagation: () => ({ down: down(), up: true }),
        isSelectable: (node) => node.selectable ?? true,
        onExpansionChange: () => undefined,
      });
    });

    it("first call: returns null", () => {
      expect(lazyView.adoptLoadedChildren()).toBeNull();
    });

    it("selected node that loaded children since the last call: returns the selection with them", () => {
      lazyView.adoptLoadedChildren();
      tree.set(loaded);

      expect([...(lazyView.adoptLoadedChildren() ?? [])]).toEqual(["lazy", "x", "y"]);
    });

    it("second call after the children arrived: returns null", () => {
      lazyView.adoptLoadedChildren();
      tree.set(loaded);
      lazyView.adoptLoadedChildren();

      expect(lazyView.adoptLoadedChildren()).toBeNull();
    });

    it("multiple mode: returns null", () => {
      mode.set("multiple");
      lazyView.adoptLoadedChildren();
      tree.set(loaded);

      expect(lazyView.adoptLoadedChildren()).toBeNull();
    });

    it("propagation down switched off: returns null", () => {
      down.set(false);
      lazyView.adoptLoadedChildren();
      tree.set(loaded);

      expect(lazyView.adoptLoadedChildren()).toBeNull();
    });
  });

  describe("expandSelectedPaths()", () => {
    beforeEach(() => {
      selection.set([leaf("b")]);
      view.expandSelectedPaths();
    });

    it("selected node: expands the path to it and reports nothing", () => {
      expect(visibleKeys()).toEqual(["root", "ab", "a", "b", "lazy"]);
      expect(events).toEqual([]);
    });
  });
});
