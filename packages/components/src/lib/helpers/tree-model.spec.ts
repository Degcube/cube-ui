import { TreeNode } from "../interfaces/tree-node";
import {
  FlattenTreeOptions,
  ancestorKeys,
  buildTreeFilterState,
  collectPartialKeys,
  defaultTreeMatcher,
  flattenTree,
  forEachTreeNode,
  indexTree,
  inheritedKeys,
  isExpandableNode,
  nodesInTreeOrder,
  toggleTreeSelection,
} from "./tree-model";

const cv: TreeNode = { key: "cv", label: "cv.doc" };
const icons: TreeNode = { key: "icons", label: "icons.svg" };
const web: TreeNode = { key: "web", label: "Web", children: [cv, icons] };
const handbook: TreeNode = { key: "handbook", label: "Handbook" };
const designs: TreeNode = { key: "designs", label: "Designs", children: [web, handbook] };
const patches: TreeNode = { key: "patches", label: "Patches" };
const TREE: TreeNode[] = [designs, patches];

const sorted = (keys: Iterable<string>): string[] => [...keys].sort();

describe("defaultTreeMatcher()", () => {
  it("label with capitals containing the query: returns true", () => {
    expect(defaultTreeMatcher(designs, "desi")).toBe(true);
  });

  it("label without the query: returns false", () => {
    expect(defaultTreeMatcher(patches, "desi")).toBe(false);
  });
});

describe("isExpandableNode()", () => {
  it("node with children: returns true", () => {
    expect(isExpandableNode(web)).toBe(true);
  });

  it("node without children: returns false", () => {
    expect(isExpandableNode(cv)).toBe(false);
  });

  it("empty children: returns false", () => {
    expect(isExpandableNode({ ...cv, children: [] })).toBe(false);
  });

  it("lazy node without children: returns true", () => {
    expect(isExpandableNode({ ...cv, leaf: false })).toBe(true);
  });

  it("leaf with children: returns false", () => {
    expect(isExpandableNode({ ...web, leaf: true })).toBe(false);
  });
});

describe("forEachTreeNode()", () => {
  it("nested nodes: visits each parent first and passes it on", () => {
    const visited: [string, string | undefined][] = [];

    forEachTreeNode(TREE, (node, parent) => visited.push([node.key, parent?.key]));

    expect(visited).toEqual([
      ["designs", undefined],
      ["web", "designs"],
      ["cv", "web"],
      ["icons", "web"],
      ["handbook", "designs"],
      ["patches", undefined],
    ]);
  });
});

describe("indexTree()", () => {
  it("nested nodes: maps each key to its node and its parent key", () => {
    const index = indexTree(TREE);

    expect(index.byKey.get("cv")).toBe(cv);
    expect(index.parentKey.get("cv")).toBe("web");
    expect(index.parentKey.get("designs")).toBeNull();
  });
});

describe("flattenTree()", () => {
  const options: FlattenTreeOptions<unknown> = { isExpanded: () => false, isSelectable: () => true };
  const expandedDesigns = { ...options, isExpanded: (node: TreeNode): boolean => node === designs };
  const keys = (nodes: readonly TreeNode[], flatten: FlattenTreeOptions<unknown>): string[] => flattenTree(nodes, flatten).map((item) => item.node.key);

  it("nothing expanded: returns the top level with its position", () => {
    const items = flattenTree(TREE, options);

    expect(items.map((item) => item.node)).toEqual([designs, patches]);
    expect(items[0]).toMatchObject({ index: 0, level: 0, parentKey: null, posInSet: 1, setSize: 2, expandable: true, expanded: false });
    expect(items[1]).toMatchObject({ index: 1, level: 0, parentKey: null, posInSet: 2, setSize: 2, expandable: false, expanded: false });
  });

  it("expanded node: adds its children one level deeper", () => {
    const items = flattenTree(TREE, expandedDesigns);

    expect(items.map((item) => item.node.key)).toEqual(["designs", "web", "handbook", "patches"]);
    expect(items[0].expanded).toBe(true);
    expect(items[2]).toMatchObject({ index: 2, level: 1, parentKey: "designs", posInSet: 2, setSize: 2 });
  });

  it("expanded leaf: does not count as expanded", () => {
    expect(flattenTree([patches], { ...options, isExpanded: () => true })[0].expanded).toBe(false);
  });

  it("isSelectable: decides per node with the expandable flag", () => {
    const items = flattenTree(TREE, { ...options, isSelectable: (_node, expandable) => !expandable });

    expect(items.map((item) => item.selectable)).toEqual([false, true]);
  });

  it("filter: leaves out the other nodes and counts only the remaining siblings", () => {
    const filter = { keep: new Set(["designs", "handbook"]), expand: new Set<string>() };
    const items = flattenTree(TREE, { ...expandedDesigns, filter });

    expect(items.map((item) => item.node.key)).toEqual(["designs", "handbook"]);
    expect(items[0].setSize).toBe(1);
    expect(items[1]).toMatchObject({ posInSet: 1, setSize: 1 });
  });

  it("filter with a forced node: expands it", () => {
    const filter = { keep: new Set(["designs", "web"]), expand: new Set(["designs"]) };

    expect(keys(TREE, { ...options, filter })).toEqual(["designs", "web"]);
  });

  it("filter without a remaining child: makes the node a leaf", () => {
    const filter = { keep: new Set(["designs"]), expand: new Set(["designs"]) };

    expect(flattenTree(TREE, { ...options, filter })[0]).toMatchObject({ expandable: false, expanded: false });
  });

  it("filter on a lazy node: makes the node a leaf", () => {
    const lazy: TreeNode = { key: "lazy", label: "Lazy", leaf: false };
    const filter = { keep: new Set(["lazy"]), expand: new Set<string>() };

    expect(flattenTree([lazy], { ...options, filter })[0].expandable).toBe(false);
  });

  it("filter without a remaining child: still passes the node as expandable to isSelectable", () => {
    const filter = { keep: new Set(["designs"]), expand: new Set<string>() };
    const items = flattenTree(TREE, { ...options, filter, isSelectable: (_node, expandable) => !expandable });

    expect(items[0]).toMatchObject({ expandable: false, selectable: false });
  });
});

describe("buildTreeFilterState()", () => {
  it("blank query: returns null", () => {
    expect(buildTreeFilterState(TREE, "   ")).toBeNull();
  });

  it("lenient by default: keeps the match, its ancestors and its subtree and expands the ancestors", () => {
    const state = buildTreeFilterState(TREE, "web");

    expect(sorted(state?.keep ?? [])).toEqual(["cv", "designs", "icons", "web"]);
    expect(sorted(state?.expand ?? [])).toEqual(["designs"]);
  });

  it("strict: keeps only the match and its ancestors", () => {
    const state = buildTreeFilterState(TREE, "web", "strict");

    expect(sorted(state?.keep ?? [])).toEqual(["designs", "web"]);
  });

  it("match in a nested child: expands the whole path to it", () => {
    const state = buildTreeFilterState(TREE, "icons");

    expect(sorted(state?.expand ?? [])).toEqual(["designs", "web"]);
  });

  it("no match: keeps nothing", () => {
    const state = buildTreeFilterState(TREE, "nothing");

    expect(state?.keep.size).toBe(0);
    expect(state?.expand.size).toBe(0);
  });

  it("custom matcher: receives the query trimmed and in lower case", () => {
    const matcher = jest.fn().mockReturnValue(false);

    buildTreeFilterState([patches], "  PIC ", "lenient", matcher);

    expect(matcher).toHaveBeenCalledWith(patches, "pic");
  });
});

describe("collectPartialKeys()", () => {
  it("selected descendant: returns its unselected ancestors", () => {
    expect(sorted(collectPartialKeys(TREE, new Set(["cv"])))).toEqual(["designs", "web"]);
  });

  it("selected parent of a selected child: leaves the parent out", () => {
    expect(sorted(collectPartialKeys(TREE, new Set(["web", "cv"])))).toEqual(["designs"]);
  });

  it("nothing selected: returns no key", () => {
    expect(collectPartialKeys(TREE, new Set()).size).toBe(0);
  });
});

describe("toggleTreeSelection()", () => {
  const index = indexTree(TREE);
  const none = { down: false, up: false };
  const down = { down: true, up: false };
  const up = { down: false, up: true };

  it("no propagation: toggles only the node and leaves the input set alone", () => {
    const selected = new Set(["handbook"]);

    expect(sorted(toggleTreeSelection(web, selected, index, none))).toEqual(["handbook", "web"]);
    expect(sorted(selected)).toEqual(["handbook"]);
  });

  it("selected node: removes it", () => {
    expect(sorted(toggleTreeSelection(web, new Set(["web", "handbook"]), index, none))).toEqual(["handbook"]);
  });

  it("down on an unselected node: adds its whole subtree", () => {
    expect(sorted(toggleTreeSelection(web, new Set(), index, down))).toEqual(["cv", "icons", "web"]);
  });

  it("down on a selected node: removes its whole subtree", () => {
    expect(sorted(toggleTreeSelection(web, new Set(["web", "cv", "icons"]), index, down))).toEqual([]);
  });

  it("down with an unselectable child: skips the child", () => {
    const locked: TreeNode = { ...web, children: [{ ...cv, selectable: false }, icons] };

    expect(sorted(toggleTreeSelection(locked, new Set(), indexTree([locked]), down))).toEqual(["icons", "web"]);
  });

  it("up on the last open child: selects the parent", () => {
    expect(sorted(toggleTreeSelection(cv, new Set(["icons"]), index, up))).toEqual(["cv", "icons", "web"]);
  });

  it("up with an open sibling: leaves the parent unselected", () => {
    expect(sorted(toggleTreeSelection(cv, new Set(), index, up))).toEqual(["cv"]);
  });

  it("up on a removed child: unselects all its ancestors", () => {
    const selected = new Set(["designs", "web", "handbook", "cv", "icons"]);

    expect(sorted(toggleTreeSelection(cv, selected, index, up))).toEqual(["handbook", "icons"]);
  });

  it("up with an unselectable sibling: ignores the sibling", () => {
    const tree: TreeNode = { ...web, children: [cv, { ...icons, selectable: false }] };

    expect(sorted(toggleTreeSelection(cv, new Set(), indexTree([tree]), up))).toEqual(["cv", "web"]);
  });

  it("up with an unselectable parent: leaves the parent out", () => {
    const tree: TreeNode = { ...web, selectable: false, children: [cv] };

    expect(sorted(toggleTreeSelection(cv, new Set(), indexTree([tree]), up))).toEqual(["cv"]);
  });

  describe("up through a group that cannot be selected", () => {
    const group: TreeNode = { key: "group", label: "Group", selectable: false, children: [cv, icons] };
    const sibling: TreeNode = { key: "sibling", label: "Sibling" };
    const folder: TreeNode = { key: "folder", label: "Folder", children: [sibling, group] };
    const folderIndex = indexTree([folder]);

    it("last open leaf below the group: selects the node above the group", () => {
      expect(sorted(toggleTreeSelection(icons, new Set(["sibling", "cv"]), folderIndex, up))).toEqual(["cv", "folder", "icons", "sibling"]);
    });

    it("sibling of the group with the leaves below the group open: leaves the node above unselected", () => {
      expect(sorted(toggleTreeSelection(sibling, new Set(), folderIndex, up))).toEqual(["sibling"]);
    });

    it("leaf below the group removed: unselects the node above the group", () => {
      expect(sorted(toggleTreeSelection(cv, new Set(["folder", "sibling", "cv", "icons"]), folderIndex, up))).toEqual(["icons", "sibling"]);
    });

    it("node that holds nothing but the group: is selected with the last leaf", () => {
      const only: TreeNode = { key: "only", label: "Only", children: [group] };

      expect(sorted(toggleTreeSelection(icons, new Set(["cv"]), indexTree([only]), up))).toEqual(["cv", "icons", "only"]);
    });

    it("group inside a group: still counts the leaves at the bottom", () => {
      const outer: TreeNode = { key: "outer", label: "Outer", selectable: false, children: [group] };
      const top: TreeNode = { key: "top", label: "Top", children: [outer] };

      expect(sorted(toggleTreeSelection(icons, new Set(["cv"]), indexTree([top]), up))).toEqual(["cv", "icons", "top"]);
    });
  });
});

describe("inheritedKeys()", () => {
  const known = new Set(["branch", "other"]);
  const tree = (children: TreeNode[]): TreeNode[] => [
    { key: "branch", label: "Branch", leaf: false, children },
    { key: "other", label: "Other", leaf: false },
  ];
  const loaded: TreeNode[] = [
    { key: "a", label: "a", children: [{ key: "a1", label: "a1" }] },
    { key: "b", label: "b" },
  ];

  it("children loaded below a selected node: returns them with their own children", () => {
    expect(inheritedKeys(tree(loaded), new Set(["branch"]), known)).toEqual(["a", "a1", "b"]);
  });

  it("children loaded below a node that is not selected: returns none", () => {
    expect(inheritedKeys(tree(loaded), new Set(["other"]), known)).toEqual([]);
  });

  it("loaded child that cannot be selected: skips it and returns its children", () => {
    const children: TreeNode[] = [{ ...loaded[0], selectable: false }, loaded[1]];

    expect(inheritedKeys(tree(children), new Set(["branch"]), known)).toEqual(["a1", "b"]);
  });

  it("loaded child that is selected already: returns the others", () => {
    expect(inheritedKeys(tree(loaded), new Set(["branch", "a"]), known)).toEqual(["a1", "b"]);
  });

  it("selected node that arrives together with its children: returns none", () => {
    expect(inheritedKeys(tree(loaded), new Set(["branch"]), new Set(["other"]))).toEqual([]);
  });

  it("children that were there before and are not selected: returns none", () => {
    expect(inheritedKeys(tree(loaded), new Set(["branch"]), new Set(["branch", "other", "a", "a1", "b"]))).toEqual([]);
  });

  it("children loaded below a known group that cannot be selected, inside a selected node: returns them", () => {
    const group: TreeNode = { key: "group", label: "Group", selectable: false, children: [{ key: "x", label: "x" }] };

    expect(inheritedKeys(tree([group]), new Set(["branch"]), new Set(["branch", "other", "group"]))).toEqual(["x"]);
  });
});

describe("nodesInTreeOrder()", () => {
  it("keys in any order: returns the nodes in tree order", () => {
    expect(nodesInTreeOrder(TREE, new Set(["patches", "cv", "designs"]))).toEqual([designs, cv, patches]);
  });

  it("unknown key: leaves it out", () => {
    expect(nodesInTreeOrder(TREE, new Set(["unknown"]))).toEqual([]);
  });
});

describe("ancestorKeys()", () => {
  const index = indexTree(TREE);

  it("nested keys: returns all their ancestors once", () => {
    expect(sorted(ancestorKeys(["cv", "icons"], index))).toEqual(["designs", "web"]);
  });

  it("top level key: returns no key", () => {
    expect(ancestorKeys(["patches"], index).size).toBe(0);
  });
});
