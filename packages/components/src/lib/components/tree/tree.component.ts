import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  ViewEncapsulation,
  computed,
  contentChild,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
  viewChildren,
} from "@angular/core";
import { NgTemplateOutlet } from "@angular/common";
import { TextsService } from "../../services/texts.service";
import { CheckIndicatorComponent } from "../check-indicator/check-indicator.component";
import { TreeMatcher, TreePropagation, defaultTreeMatcher, nodesInTreeOrder } from "../../helpers/tree-model";
import { TreeViewState } from "../../helpers/tree-view";
import { TreeFilterMode, TreeItem, TreeNode, TreeSelection, TreeSelectionMode } from "../../interfaces/tree-node";
import { IconComponent } from "../icon/icon.component";
import { TreeNodeTemplateDirective } from "./tree-node-template.directive";

const INTERACTIVE_CONTENT = "a, button, input, select, textarea, [contenteditable]";

let nextId = 0;

@Component({
  selector: "cube-tree",
  imports: [IconComponent, NgTemplateOutlet, CheckIndicatorComponent],
  templateUrl: "./tree.component.html",
  styleUrl: "./tree.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: "cube-tree",
    "[class.cube-tree--disabled]": "disabled()",
    "[class.cube-tree--loading]": "loading()",
    "[class.cube-tree--selectable]": "selectionMode() !== null",
  },
})
export class TreeComponent<T = unknown> {
  protected readonly texts = inject(TextsService).texts;

  /** Root nodes, with deeper levels in `children`. Every `key` must be unique across the tree. The tree never changes these objects. */
  public readonly nodes = input.required<TreeNode<T>[]>();
  /**
   * What a click selects: `single` one node, `multiple` several, `checkbox` several with check boxes and propagation.
   * `null` renders a plain tree, where a click on a group only expands or collapses it.
   */
  public readonly selectionMode = input<TreeSelectionMode | null>(null);
  /**
   * Selected nodes, matched by `key`: a node or `null` with `single`, an array with `multiple` and `checkbox`.
   * The tree writes it on every selection, always in tree order and without nodes missing from `nodes`.
   */
  public readonly selection = model<TreeSelection<T>>(null);
  /**
   * Makes a plain click, Enter or Space replace the selection and the same with Ctrl or Cmd toggle a node, instead of always toggling.
   * Repeating it on the only selected node clears the selection. Only used with `selectionMode` set to `multiple`.
   */
  public readonly metaKeySelection = input<boolean>(false);
  /**
   * Checks or unchecks all descendants along with a node, skipping `selectable: false` ones. A checked node also checks the children it loads
   * later. Only used with `selectionMode` set to `checkbox`.
   */
  public readonly propagateSelectionDown = input<boolean>(true);
  /**
   * After a toggle, checks each ancestor whose selectable children are all checked and unchecks the others. For a child that cannot be selected, the
   * nodes below it count in its place. Only used with `selectionMode` set to `checkbox`.
   * The partial mark on parents shows with `false` as well.
   */
  public readonly propagateSelectionUp = input<boolean>(true);
  /**
   * Shows a text filter above the nodes. Matching nodes are shown with their ancestors expanded.
   * An ancestor the user collapses stays collapsed until the query changes.
   */
  public readonly filter = input<boolean>(false);
  /** What a query keeps besides the matches and their ancestors: `lenient` the whole subtree of a match, `strict` nothing more. Only used with `filter`. */
  public readonly filterMode = input<TreeFilterMode>("lenient");
  /** Hint text in the search box. Only used with `filter`. `null` takes the text of the current language from `TextsService`. */
  public readonly filterPlaceholder = input<string | null>(null);
  /** Accessible name for the search box. Only used with `filter`. `null` takes the text of the current language from `TextsService`. */
  public readonly filterAriaLabel = input<string | null>(null);
  /**
   * Decides if a node matches: receives the node and the trimmed, lower-cased query, returns `true` on a match.
   * By default the label has to contain the query, ignoring case.
   */
  public readonly filterBy = input<TreeMatcher<T>>(defaultTreeMatcher);
  /** Text in the body while `nodes` is empty and the tree is not `loading`. `null` takes the text of the current language from `TextsService`. */
  public readonly emptyMessage = input<string | null>(null);
  /** Text in the body when the filter leaves no node. Only used with `filter`. `null` takes the text of the current language from `TextsService`. */
  public readonly emptyFilterMessage = input<string | null>(null);
  /** Dims the nodes behind a spinner and blocks the pointer, for example while the root nodes load. Keys on a focused node still work. */
  public readonly loading = input<boolean>(false);
  /** Blocks selecting, expanding and filtering and takes all nodes out of the tab order. `expandAll()` and `setExpanded()` still work. */
  public readonly disabled = input<boolean>(false);
  /** Accessible name for the tree. An empty string leaves `aria-label` off. */
  public readonly ariaLabel = input<string>("");

  /** Fires with the node the user selected, with `checkbox` only the toggled one and not its descendants. Not when `selection` is set from outside. */
  public readonly nodeSelect = output<TreeNode<T>>();
  /** Fires with the node the user unselected. Not for a node that another selection replaced, and not when `selection` is set from outside. */
  public readonly nodeUnselect = output<TreeNode<T>>();
  /**
   * Fires with a node the user expanded, or `setExpanded()` and `expandAll()` expanded. A `leaf: false` node without children waits for them here:
   * load them and replace `nodes`, the node stays expanded. Not for nodes opened by `expanded` or by the filter.
   */
  public readonly nodeExpand = output<TreeNode<T>>();
  /** Fires with a node the user collapsed, or `setExpanded()` and `collapseAll()` collapsed. */
  public readonly nodeCollapse = output<TreeNode<T>>();

  protected readonly id = `cube-tree-${nextId++}`;
  protected readonly view = new TreeViewState<T>({
    nodes: this.nodes,
    selection: this.selection,
    selectionMode: this.selectionMode,
    filterMode: this.filterMode,
    filterBy: this.filterBy,
    propagation: (): TreePropagation => ({ down: this.propagateSelectionDown(), up: this.propagateSelectionUp() }),
    isSelectable: (node): boolean => this.selectionMode() !== null && (node.selectable ?? true),
    onExpansionChange: (node, expanded): void => (expanded ? this.nodeExpand : this.nodeCollapse).emit(node),
  });
  /** Key of the item holding the roving tabindex. */
  protected readonly activeKey = signal<string | null>(null);
  protected readonly nodeTemplate = contentChild(TreeNodeTemplateDirective<T>);
  protected readonly tabbableIndex = computed<number>(() => {
    const key = this.activeKey();
    const index = key === null ? -1 : this.view.visibleItems().findIndex((item) => item.node.key === key);

    return index >= 0 ? index : 0;
  });
  protected readonly hasNodes = computed<boolean>(() => this.nodes().length > 0);

  private readonly _itemElements = viewChildren<ElementRef<HTMLElement>>("itemEl");

  constructor() {
    // A checked branch stands for everything in it, also for what it only loads when it is opened.
    effect(() => {
      const keys = this.view.adoptLoadedChildren();

      if (keys)
        untracked(() => this.selection.set(nodesInTreeOrder(this.nodes(), keys)));
    });
  }

  /** Expands every expandable node (lazy nodes without children emit `nodeExpand` as well). */
  public expandAll(): void {
    this.view.setAllExpanded(true);
  }

  public collapseAll(): void {
    this.view.setAllExpanded(false);
  }

  /** Expands or collapses a node; emits nodeExpand / nodeCollapse. */
  public setExpanded(node: TreeNode<T>, expanded: boolean): void {
    this.view.setExpanded(node, expanded);
  }

  protected onItemClick(event: MouseEvent, item: TreeItem<T>): void {
    const row = event.currentTarget as Element;
    const interactive = event.target instanceof Element ? event.target.closest(INTERACTIVE_CONTENT) : null;

    // A button, link or field of a node template keeps its click to itself.
    if (interactive !== null && interactive !== row && row.contains(interactive))
      return;

    this.activeKey.set(item.node.key);
    this._activate(item, event.ctrlKey || event.metaKey);
  }

  /** Stops the event so the row click does not also select the node. */
  protected onTogglerClick(event: Event, item: TreeItem<T>): void {
    event.stopPropagation();

    if (this.disabled())
      return;

    this.activeKey.set(item.node.key);
    this.setExpanded(item.node, !item.expanded);
  }

  protected onItemFocus(item: TreeItem<T>): void {
    this.activeKey.set(item.node.key);
  }

  protected onFilterInput(event: Event): void {
    this.view.filterText.set((event.target as HTMLInputElement).value);
  }

  protected onKeydown(event: KeyboardEvent, item: TreeItem<T>): void {
    // Keys from a field or button of a node template belong to that element: Space types, the arrows move its caret.
    if (this.disabled() || event.target !== event.currentTarget)
      return;

    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        this._focusIndex(item.index + 1);
        break;
      case "ArrowUp":
        event.preventDefault();
        this._focusIndex(item.index - 1);
        break;
      case "ArrowRight":
        event.preventDefault();

        if (!item.expandable)
          return;

        if (item.expanded) {
          this._focusIndex(item.index + 1);
        } else {
          this.setExpanded(item.node, true);
        }

        break;
      case "ArrowLeft":
        event.preventDefault();

        if (item.expandable && item.expanded) {
          this.setExpanded(item.node, false);
        } else if (item.parentKey !== null) {
          this._focusIndex(this.view.visibleItems().findIndex((candidate) => candidate.node.key === item.parentKey));
        }

        break;
      case "Home":
        event.preventDefault();
        this._focusIndex(0);
        break;
      case "End":
        event.preventDefault();
        this._focusIndex(this.view.visibleItems().length - 1);
        break;
      case "Enter":
      case " ":
        event.preventDefault();
        this._activate(item, event.ctrlKey || event.metaKey);
        break;
    }
  }

  private _activate(item: TreeItem<T>, metaKey: boolean): void {
    if (this.disabled())
      return;

    if (!item.selectable) {
      if (item.expandable)
        this.setExpanded(item.node, !item.expanded);

      return;
    }

    const node = item.node;
    const selected = this.view.isSelected(node);

    switch (this.selectionMode()) {
      case "single":
        this._commit(selected ? new Set() : new Set([node.key]), node, !selected);
        break;
      case "multiple": {
        if (this.metaKeySelection() && !metaKey) {
          // Plain click: the node becomes the only selected one; clicking the sole selected node clears the selection.
          const onlyOne = selected && this.view.selectedKeys().size === 1;

          this._commit(onlyOne ? new Set() : new Set([node.key]), node, !onlyOne);
          break;
        }

        const keys = new Set(this.view.selectedKeys());

        if (selected) {
          keys.delete(node.key);
        } else {
          keys.add(node.key);
        }

        this._commit(keys, node, !selected);
        break;
      }
      case "checkbox":
        this._commit(this.view.toggleChecked(node), node, !selected);
        break;
    }
  }

  private _commit(keys: ReadonlySet<string>, node: TreeNode<T>, selected: boolean): void {
    const nodes = nodesInTreeOrder(this.nodes(), keys);

    this.selection.set(this.selectionMode() === "single" ? (nodes[0] ?? null) : nodes);

    if (selected) {
      this.nodeSelect.emit(node);
    } else {
      this.nodeUnselect.emit(node);
    }
  }

  private _focusIndex(index: number): void {
    const item = this.view.visibleItems()[index];

    if (!item)
      return;

    this.activeKey.set(item.node.key);
    this._itemElements()[index]?.nativeElement.focus();
  }
}
