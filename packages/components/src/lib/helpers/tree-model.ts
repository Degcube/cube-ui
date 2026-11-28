import { TreeFilterMode, TreeItem, TreeNode } from "../interfaces/tree-node";

/** Keys kept and force-expanded while a filter query is active. */
export interface TreeFilterState {
  keep: ReadonlySet<string>;
  expand: ReadonlySet<string>;
}

export interface TreeIndex<T> {
  byKey: ReadonlyMap<string, TreeNode<T>>;
  parentKey: ReadonlyMap<string, string | null>;
}

export interface FlattenTreeOptions<T> {
  /** Effective expansion of a node (user overrides merged with `node.expanded`). */
  isExpanded: (node: TreeNode<T>) => boolean;
  /** Receives `isExpandableNode()` of the node, so a filter that leaves a group without children does not turn it into a selectable leaf. */
  isSelectable: (node: TreeNode<T>, expandable: boolean) => boolean;
  filter?: TreeFilterState | null;
}

/** Receives the query already trimmed and lower-cased. */
export type TreeMatcher<T> = (node: TreeNode<T>, query: string) => boolean;

export const defaultTreeMatcher: TreeMatcher<unknown> = (node, query) => node.label.toLowerCase().includes(query);

/** A node expands when it has children, or when it is flagged as a lazy branch (`leaf: false`); `leaf: true` always wins. */
export function isExpandableNode<T>(node: TreeNode<T>): boolean {
  return node.leaf === false || (node.leaf !== true && (node.children?.length ?? 0) > 0);
}

export function forEachTreeNode<T>(nodes: readonly TreeNode<T>[], visit: (node: TreeNode<T>, parent: TreeNode<T> | null) => void): void {
  const walk = (node: TreeNode<T>, parent: TreeNode<T> | null): void => {
    visit(node, parent);
    node.children?.forEach((child) => walk(child, node));
  };

  nodes.forEach((node) => walk(node, null));
}

export function indexTree<T>(nodes: readonly TreeNode<T>[]): TreeIndex<T> {
  const byKey = new Map<string, TreeNode<T>>();
  const parentKey = new Map<string, string | null>();

  forEachTreeNode(nodes, (node, parent) => {
    byKey.set(node.key, node);
    parentKey.set(node.key, parent?.key ?? null);
  });

  return { byKey, parentKey };
}

export function flattenTree<T>(nodes: readonly TreeNode<T>[], options: FlattenTreeOptions<T>): TreeItem<T>[] {
  const { isExpanded, isSelectable, filter = null } = options;
  const items: TreeItem<T>[] = [];

  const visit = (siblingsInput: readonly TreeNode<T>[], level: number, parentKey: string | null): void => {
    const siblings = filter ? siblingsInput.filter((node) => filter.keep.has(node.key)) : siblingsInput;

    siblings.forEach((node, position) => {
      const children = node.children ?? [];
      // While filtering, a node is only expandable when at least one child survived the filter (lazy nodes have nothing to show).
      const expandable = filter ? children.some((child) => filter.keep.has(child.key)) : isExpandableNode(node);
      const expanded = expandable && (filter?.expand.has(node.key) || isExpanded(node));

      items.push({
        node,
        index: items.length,
        level,
        parentKey,
        posInSet: position + 1,
        setSize: siblings.length,
        expandable,
        expanded,
        selectable: isSelectable(node, isExpandableNode(node)),
      });

      if (expanded)
        visit(children, level + 1, node.key);
    });
  };

  visit(nodes, 0, null);

  return items;
}

/**
 * Computes which nodes stay visible for a query: matches and their ancestors (strict), plus the whole subtree of a match
 * (lenient). Ancestors of matches are force-expanded. Returns null for an empty query.
 */
export function buildTreeFilterState<T>(
  nodes: readonly TreeNode<T>[],
  query: string,
  mode: TreeFilterMode = "lenient",
  matches: TreeMatcher<T> = defaultTreeMatcher,
): TreeFilterState | null {
  const needle = query.trim().toLowerCase();

  if (!needle)
    return null;

  const keep = new Set<string>();
  const expand = new Set<string>();

  const keepSubtree = (node: TreeNode<T>): void => {
    keep.add(node.key);
    node.children?.forEach(keepSubtree);
  };
  const visit = (node: TreeNode<T>): boolean => {
    const isMatch = matches(node, needle);
    let childMatches = false;

    for (const child of node.children ?? []) {
      if (visit(child))
        childMatches = true;
    }

    if (childMatches)
      expand.add(node.key);

    if (isMatch && mode === "lenient")
      keepSubtree(node);

    if (isMatch || childMatches)
      keep.add(node.key);

    return isMatch || childMatches;
  };

  nodes.forEach(visit);

  return { keep, expand };
}

/** Checkbox mode: keys of unselected nodes that have at least one selected descendant. */
export function collectPartialKeys<T>(nodes: readonly TreeNode<T>[], selected: ReadonlySet<string>): Set<string> {
  const partial = new Set<string>();

  const visit = (node: TreeNode<T>): boolean => {
    let anySelected = false;

    for (const child of node.children ?? []) {
      if (visit(child))
        anySelected = true;
    }

    if (anySelected && !selected.has(node.key))
      partial.add(node.key);

    return anySelected || selected.has(node.key);
  };

  nodes.forEach(visit);

  return partial;
}

export interface TreePropagation {
  /** Selecting a node also selects its descendants. */
  down: boolean;
  /** A node becomes selected once all of its selectable children are. */
  up: boolean;
}

/**
 * The nodes that decide whether `node` counts as selected as a whole: its selectable children, and for a child that cannot be selected
 * the ones below that child. A group that cannot be selected must not hide what it holds from the node above it.
 */
function decidingNodes<T>(node: TreeNode<T>): TreeNode<T>[] {
  return (node.children ?? []).flatMap((child) => (child.selectable === false ? decidingNodes(child) : [child]));
}

export function toggleTreeSelection<T>(node: TreeNode<T>, selected: ReadonlySet<string>, index: TreeIndex<T>, propagation: TreePropagation): Set<string> {
  const keys = new Set(selected);
  const check = !keys.has(node.key);

  const apply = (target: TreeNode<T>): void => {
    if (target.selectable !== false) {
      if (check) {
        keys.add(target.key);
      } else {
        keys.delete(target.key);
      }
    }

    if (propagation.down)
      target.children?.forEach(apply);
  };

  apply(node);

  if (propagation.up) {
    let parentKey = index.parentKey.get(node.key) ?? null;

    while (parentKey !== null) {
      const parent = index.byKey.get(parentKey)!;
      const deciding = decidingNodes(parent);

      if (parent.selectable !== false && deciding.length > 0 && deciding.every((child) => keys.has(child.key))) {
        keys.add(parent.key);
      } else {
        keys.delete(parent.key);
      }

      parentKey = index.parentKey.get(parent.key) ?? null;
    }
  }

  return keys;
}

/**
 * Keys that a selected branch hands on to the nodes that appeared below it since `known` was taken, as a toggle with `down` would have
 * selected them had they been there. Only a branch that was there before hands on: nodes that arrive together with their selected
 * parent are a value somebody wrote like that.
 */
export function inheritedKeys<T>(nodes: readonly TreeNode<T>[], selected: ReadonlySet<string>, known: ReadonlySet<string>): string[] {
  const keys: string[] = [];

  const walk = (node: TreeNode<T>, inherits: boolean): void => {
    const isNew = !known.has(node.key);

    if (inherits && isNew && node.selectable !== false && !selected.has(node.key))
      keys.push(node.key);

    // A group that cannot be selected itself stands between a selected branch and its leaves without cutting them off.
    const handsOn = isNew ? inherits : selected.has(node.key) || (inherits && node.selectable === false);

    node.children?.forEach((child) => walk(child, handsOn));
  };

  nodes.forEach((node) => walk(node, false));

  return keys;
}

export function nodesInTreeOrder<T>(nodes: readonly TreeNode<T>[], keys: ReadonlySet<string>): TreeNode<T>[] {
  const result: TreeNode<T>[] = [];

  forEachTreeNode(nodes, (node) => {
    if (keys.has(node.key))
      result.push(node);
  });

  return result;
}

/** Used to expand the path to a selection. */
export function ancestorKeys<T>(keys: Iterable<string>, index: TreeIndex<T>): Set<string> {
  const result = new Set<string>();

  for (const key of keys) {
    let parentKey = index.parentKey.get(key) ?? null;

    while (parentKey !== null) {
      result.add(parentKey);
      parentKey = index.parentKey.get(parentKey) ?? null;
    }
  }

  return result;
}
