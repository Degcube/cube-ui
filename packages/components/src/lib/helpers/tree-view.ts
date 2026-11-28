import { computed, linkedSignal, signal, untracked } from "@angular/core";
import { TreeFilterMode, TreeItem, TreeNode, TreeSelection, TreeSelectionMode } from "../interfaces/tree-node";
import {
  TreeFilterState,
  TreeMatcher,
  TreePropagation,
  ancestorKeys,
  buildTreeFilterState,
  collectPartialKeys,
  flattenTree,
  forEachTreeNode,
  indexTree,
  inheritedKeys,
  isExpandableNode,
  toggleTreeSelection,
} from "./tree-model";

export interface TreeViewOptions<T> {
  nodes: () => readonly TreeNode<T>[];
  selection: () => TreeSelection<T>;
  selectionMode: () => TreeSelectionMode | null;
  filterMode: () => TreeFilterMode;
  filterBy: () => TreeMatcher<T>;
  propagation: () => TreePropagation;
  isSelectable: (node: TreeNode<T>, expandable: boolean) => boolean;
  onExpansionChange: (node: TreeNode<T>, expanded: boolean) => void;
}

function isExpanded<T>(overrides: ReadonlyMap<string, boolean>, node: TreeNode<T>): boolean {
  return overrides.get(node.key) ?? node.expanded ?? false;
}

export class TreeViewState<T> {
  public readonly filterText = signal<string>("");
  public readonly index = computed(() => indexTree(this._config.nodes()));
  /** The selection as an array, in value order. */
  public readonly valueNodes = computed<TreeNode<T>[]>(() => {
    const value = this._config.selection();

    return value === null ? [] : Array.isArray(value) ? value : [value];
  });
  public readonly selectedKeys = computed<ReadonlySet<string>>(() => new Set(this.valueNodes().map((node) => node.key)));
  /** Checkbox mode: keys of unselected nodes with at least one selected descendant. */
  public readonly partialKeys = computed<ReadonlySet<string>>(() =>
    this._config.selectionMode() === "checkbox" ? collectPartialKeys(this._config.nodes(), this.selectedKeys()) : new Set(),
  );
  /** Flat list of the items currently visible (after filtering and expansion). */
  public readonly visibleItems = computed<TreeItem<T>[]>(() => {
    const overrides = this._expansionOverrides();
    const collapsed = this._filterCollapsed();
    const filter = this._filterState();

    return flattenTree(this._config.nodes(), {
      filter: filter && { keep: filter.keep, expand: new Set([...filter.expand].filter((key) => !collapsed.has(key))) },
      isExpanded: (node): boolean => isExpanded(overrides, node),
      isSelectable: this._config.isSelectable,
    });
  });

  private readonly _config: TreeViewOptions<T>;
  /** Expansion state changed by the user, per key; nodes without an entry fall back to their `expanded` flag. */
  private readonly _expansionOverrides = signal<ReadonlyMap<string, boolean>>(new Map());
  /** Nodes collapsed under the current query: the filter stops forcing them open until the next query. */
  private readonly _filterCollapsed = linkedSignal<string, ReadonlySet<string>>({ source: this.filterText, computation: () => new Set() });
  private readonly _filterState = computed<TreeFilterState | null>(() =>
    buildTreeFilterState(this._config.nodes(), this.filterText(), this._config.filterMode(), this._config.filterBy()),
  );

  /** Keys of the nodes at the last call of `adoptLoadedChildren()`, `null` before the first one. */
  private _knownKeys: ReadonlySet<string> | null = null;

  constructor(config: TreeViewOptions<T>) {
    this._config = config;
  }

  /**
   * Checkbox mode with `down`: the selection plus the children that selected nodes have loaded since the last call, or `null` without any.
   * Only the nodes are read as a dependency, so an effect around it runs when they change and not with every selection.
   */
  public adoptLoadedChildren(): Set<string> | null {
    const nodes = this._config.nodes();
    const known = this._knownKeys;

    this._knownKeys = new Set(this.index().byKey.keys());

    return untracked(() => {
      if (known === null || this._config.selectionMode() !== "checkbox" || !this._config.propagation().down)
        return null;

      const selected = this.selectedKeys();
      const inherited = inheritedKeys(nodes, selected, known);

      return inherited.length > 0 ? new Set([...selected, ...inherited]) : null;
    });
  }

  public isSelected(node: TreeNode<T>): boolean {
    return this.selectedKeys().has(node.key);
  }

  public isPartial(node: TreeNode<T>): boolean {
    return this.partialKeys().has(node.key);
  }

  public setExpanded(node: TreeNode<T>, expanded: boolean): void {
    this._expansionOverrides.update((overrides) => new Map(overrides).set(node.key, expanded));

    if (!expanded)
      this._filterCollapsed.update((keys) => new Set(keys).add(node.key));

    this._config.onExpansionChange(node, expanded);
  }

  /** Reports every expandable node whose state changed (lazy nodes without children as well). */
  public setAllExpanded(expanded: boolean): void {
    const overrides = new Map(this._expansionOverrides());
    const changed: TreeNode<T>[] = [];

    forEachTreeNode(this._config.nodes(), (node) => {
      if (isExpandableNode(node) && isExpanded(overrides, node) !== expanded) {
        overrides.set(node.key, expanded);
        changed.push(node);
      }
    });

    if (changed.length === 0)
      return;

    this._expansionOverrides.set(overrides);
    changed.forEach((node) => this._config.onExpansionChange(node, expanded));
  }

  /** Expands every ancestor of a selected node, without reporting it. */
  public expandSelectedPaths(): void {
    const overrides = new Map(this._expansionOverrides());

    for (const key of ancestorKeys(this.selectedKeys(), this.index()))
      overrides.set(key, true);

    this._expansionOverrides.set(overrides);
  }

  /** Checkbox mode: the keys selected after toggling `node`, with propagation. */
  public toggleChecked(node: TreeNode<T>): Set<string> {
    return toggleTreeSelection(node, this.selectedKeys(), this.index(), this._config.propagation());
  }
}
