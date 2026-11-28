import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  ViewEncapsulation,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
  viewChildren,
} from "@angular/core";
import { PopupControlBase } from "../../base/popup-control.base";
import { OverlayPanelDirective } from "../../directives/overlay-panel/overlay-panel.directive";
import { formatText } from "../../helpers/texts";
import { TreeMatcher, TreePropagation, defaultTreeMatcher, nodesInTreeOrder } from "../../helpers/tree-model";
import { TreeViewState } from "../../helpers/tree-view";
import { CubeSize, CubeVariant } from "../../interfaces/cube-size";
import { TreeFilterMode, TreeItem, TreeNode, TreeSelection, TreeSelectionMode } from "../../interfaces/tree-node";
import { FormatTextPipe } from "../../pipes/format-text/format-text.pipe";
import { TextsService } from "../../services/texts.service";
import { CheckIndicatorComponent } from "../check-indicator/check-indicator.component";
import { IconComponent } from "../icon/icon.component";
import { TreeSelectDisplay } from "./tree-select.types";

/** Default of the `panel-max-height` token; used to decide whether the panel opens above the trigger before it is measured. */
const PANEL_MAX_HEIGHT = 280;

let nextId = 0;

@Component({
  selector: "cube-tree-select",
  imports: [FormatTextPipe, IconComponent, OverlayPanelDirective, CheckIndicatorComponent],
  templateUrl: "./tree-select.component.html",
  styleUrl: "./tree-select.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: "cube-tree-select",
    "[class.cube-tree-select--open]": "overlay.open()",
    "[class.cube-tree-select--disabled]": "isDisabled()",
    "[class.cube-tree-select--invalid]": "isInvalid",
    "[class.cube-tree-select--block]": "block()",
    "[class.cube-tree-select--has-value]": "selectedNodes().length > 0",
    "[class.cube-tree-select--clearable]": "clearable()",
    "[class.cube-tree-select--sm]": "size() === 'sm'",
    "[class.cube-tree-select--lg]": "size() === 'lg'",
    "[class.cube-tree-select--variant-filled]": "variant() === 'filled'",
  },
})
export class TreeSelectComponent<T = unknown> extends PopupControlBase<TreeSelection<T>> {
  protected readonly texts = inject(TextsService).texts;

  /** Root nodes of the panel, with deeper levels in `children`. Every `key` must be unique across the tree. They are never changed. */
  public readonly options = input.required<TreeNode<T>[]>();
  /**
   * How nodes are picked: `single` takes one and closes the panel, `multiple` toggles them with the panel open, `checkbox` adds check boxes and propagation.
   * The value is a node or `null` with `single`, otherwise an array: in order of selection with `multiple`, in tree order with `checkbox`.
   */
  public readonly selectionMode = input<TreeSelectionMode>("single");
  /** Text in the trigger while no node is selected. `null` takes the text of the current language from `TextsService`. */
  public readonly placeholder = input<string | null>(null);
  /** Text above the trigger, linked to it through `for`. Leave it empty for no label. */
  public readonly label = input<string>("");
  /** Id of the trigger button, for an external `<label for>`. Generated when empty. */
  public readonly inputId = input<string>("");
  /** Accessible name for the trigger, for use without a visible `label`. An empty string leaves `aria-label` off. */
  public readonly ariaLabel = input<string>("");
  /** Space-separated ids of the elements that name the trigger. An empty string leaves `aria-labelledby` off. */
  public readonly ariaLabelledBy = input<string>("");
  /** Scale of the control: `sm` and `lg` change the text size and the trigger padding relative to `md`. */
  public readonly size = input<CubeSize>("md");
  /** Look of the trigger: `outlined` has a border, `filled` a tinted background with a border only while focused, open or invalid. */
  public readonly variant = input<CubeVariant>("outlined");
  /** Selected nodes in the trigger: `comma` lists their labels separated by commas, `chip` shows removable chips. `single` mode always uses text. */
  public readonly display = input<TreeSelectDisplay>("comma");
  /** Most labels the trigger shows. Beyond that it shows `selectedItemsLabel`. `null` shows all, `0` shows the count for any selection. */
  public readonly maxSelectedLabels = input<number | null>(null);
  /**
   * Trigger text once `maxSelectedLabels` is exceeded. `{count}` is replaced by the number of selected nodes. `null` takes the text of the
   * current language from `TextsService`.
   */
  public readonly selectedItemsLabel = input<string | null>(null);
  /** Panel text while `options` is empty. `null` takes the text of the current language from `TextsService`. */
  public readonly emptyMessage = input<string | null>(null);
  /** Panel text when the search box matches nothing. Only used with `filter`. `null` takes the text of the current language from `TextsService`. */
  public readonly emptyFilterMessage = input<string | null>(null);
  /** Stretches the control to the full width of its container. */
  public readonly block = input<boolean>(false);
  /** Shows a clear button while nodes are selected (Backspace/Delete on the trigger clear as well). */
  public readonly clearable = input<boolean>(false);
  /**
   * Shows a text filter at the top of the panel. Matching nodes are shown with their ancestors expanded.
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
  /**
   * Lets a click on an expandable node select it, with only the toggler expanding it. With `false` the click expands or collapses the node instead.
   * A group stays a group when the filter leaves it without children. A node's own `selectable` wins, and `checkbox` mode ignores it.
   */
  public readonly selectableGroups = input<boolean>(true);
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
   * Fires with the new value after the user picks a different node, toggles one, removes a chip or clears: a node or `null` with `single`, otherwise an array.
   * Also when a checked node loads its children, which are checked with it. Not when the form writes a value.
   */
  public readonly selectionChange = output<TreeSelection<T>>();
  /**
   * Fires with a node the user expanded, or `setExpanded()` expanded. A `leaf: false` node without children waits for them here: load them and
   * replace `options`, the node stays expanded. Not for the path to a selected node, which opens by itself with the panel.
   */
  public readonly nodeExpand = output<TreeNode<T>>();
  /** Fires with a node the user collapsed, or `setExpanded()` collapsed. */
  public readonly nodeCollapse = output<TreeNode<T>>();

  protected readonly id = `cube-tree-select-${nextId++}`;
  protected readonly resolvedId = computed(() => this.inputId() || `${this.id}-trigger`);
  protected readonly view = new TreeViewState<T>({
    nodes: this.options,
    selection: this.value,
    selectionMode: this.selectionMode,
    filterMode: this.filterMode,
    filterBy: this.filterBy,
    propagation: (): TreePropagation => ({ down: this.propagateSelectionDown(), up: this.propagateSelectionUp() }),
    // A node's own flag wins; otherwise groups are selectable in checkbox mode or when `selectableGroups` is on.
    isSelectable: (node, expandable): boolean => node.selectable ?? (!expandable || this.selectionMode() === "checkbox" || this.selectableGroups()),
    onExpansionChange: (node, expanded): void => (expanded ? this.nodeExpand : this.nodeCollapse).emit(node),
  });
  /** Key of the highlighted tree item (kept as a key so expanding/filtering does not lose it). */
  protected readonly activeKey = signal<string | null>(null);
  /** Selected nodes in value order. Nodes are resolved through the current options so labels stay up to date. */
  protected readonly selectedNodes = computed<TreeNode<T>[]>(() => {
    const byKey = this.view.index().byKey;

    return this.view.valueNodes().map((node) => byKey.get(node.key) ?? node);
  });
  protected readonly showCountLabel = computed<boolean>(() => {
    const max = this.maxSelectedLabels();

    return max !== null && this.selectedNodes().length > max;
  });
  /** Text shown in the trigger (comma display or count label); empty when chips are rendered. */
  protected readonly displayText = computed<string>(() => {
    const selected = this.selectedNodes();

    if (selected.length === 0)
      return "";

    if (this.showCountLabel())
      return formatText(this.selectedItemsLabel() ?? this.texts().common.selectedItems, { count: selected.length });

    return this.display() === "chip" && this.selectionMode() !== "single" ? "" : selected.map((node) => node.label).join(", ");
  });
  protected readonly activeIndex = computed<number>(() => {
    const key = this.activeKey();

    return key === null ? -1 : this.view.visibleItems().findIndex((item) => item.node.key === key);
  });
  protected readonly activeItemId = computed<string | null>(() => (this.overlay.open() && this.activeIndex() >= 0 ? this.itemId(this.activeIndex()) : null));
  protected readonly hasOptions = computed<boolean>(() => this.options().length > 0);

  private readonly _trigger = viewChild.required<ElementRef<HTMLButtonElement>>("trigger");
  private readonly _itemElements = viewChildren<ElementRef<HTMLElement>>("itemEl");
  private readonly _filterInput = viewChild<ElementRef<HTMLInputElement>>("filterInput");

  constructor() {
    super(null);
    this.overlay.configure({ estimatedHeight: PANEL_MAX_HEIGHT });

    // A checked branch stands for everything in it, also for what it only loads when it is opened.
    effect(() => {
      const keys = this.view.adoptLoadedChildren();

      if (keys)
        untracked(() => this._setSelection(nodesInTreeOrder(this.options(), keys)));
    });
  }

  public show(): void {
    if (this.overlay.open() || this.isDisabled())
      return;

    this.view.filterText.set("");
    this.view.expandSelectedPaths();
    const firstSelected = this.view.visibleItems().find((item) => this.view.isSelected(item.node)) ?? this.view.visibleItems()[0];

    this.activeKey.set(firstSelected?.node.key ?? null);
    this.openPanel(this._trigger().nativeElement);
  }

  public clear(): void {
    if (this.isDisabled() || this.selectedNodes().length === 0)
      return;

    this._setSelection(this.selectionMode() === "single" ? null : []);
    this.close();
    this._trigger().nativeElement.focus();
  }

  /** Expands or collapses a node; emits nodeExpand / nodeCollapse. */
  public setExpanded(node: TreeNode<T>, expanded: boolean): void {
    this.view.setExpanded(node, expanded);
  }

  protected itemId(index: number): string {
    return `${this.id}-item-${index}`;
  }

  protected onItemClick(item: TreeItem<T>): void {
    this.activeKey.set(item.node.key);
    this.toggleNode(item);
  }

  /** Stops the event so the row click does not also select the node. */
  protected onTogglerClick(event: Event, item: TreeItem<T>): void {
    event.stopPropagation();
    this.activeKey.set(item.node.key);
    this.setExpanded(item.node, !item.expanded);
  }

  protected toggleNode(item: TreeItem<T>): void {
    if (this.isDisabled())
      return;

    if (!item.selectable) {
      if (item.expandable)
        this.setExpanded(item.node, !item.expanded);

      return;
    }

    const node = item.node;

    switch (this.selectionMode()) {
      case "single":
        if (!this.view.isSelected(node))
          this._setSelection(node);

        this.close();
        this._trigger().nativeElement.focus();
        break;
      case "multiple": {
        const selected = this.selectedNodes();

        this._setSelection(this.view.isSelected(node) ? selected.filter((candidate) => candidate.key !== node.key) : [...selected, node]);
        break;
      }
      case "checkbox":
        this._setSelection(nodesInTreeOrder(this.options(), this.view.toggleChecked(node)));
        break;
    }
  }

  /** Removes a node through its chip. Stops the event so the trigger does not toggle the panel. */
  protected removeChip(event: Event, node: TreeNode<T>): void {
    event.stopPropagation();
    event.preventDefault();

    if (this.isDisabled())
      return;

    // toggleChecked() skips `selectable: false` nodes, which only a form write can select, and their chip still has to remove them.
    if (this.selectionMode() === "checkbox" && node.selectable !== false) {
      this._setSelection(nodesInTreeOrder(this.options(), this.view.toggleChecked(node)));
    } else {
      this._setSelection(this.selectedNodes().filter((candidate) => candidate.key !== node.key));
    }
  }

  protected onFilterInput(event: Event): void {
    this.view.filterText.set((event.target as HTMLInputElement).value);
    this.activeKey.set(this.view.visibleItems()[0]?.node.key ?? null);
  }

  protected onBlur(event: FocusEvent): void {
    this.markTouchedOnLeave(event);
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (this.isDisabled())
      return;

    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp":
        event.preventDefault();

        if (this.overlay.open()) {
          this._moveActive(event.key === "ArrowDown" ? 1 : -1);
        } else {
          this.show();
        }

        break;
      case "ArrowRight": {
        if (!this.overlay.open())
          return;

        event.preventDefault();
        const item = this._activeItem();

        if (!item || !item.expandable)
          return;

        if (item.expanded) {
          this._moveActive(1);
        } else {
          this.setExpanded(item.node, true);
        }

        break;
      }
      case "ArrowLeft": {
        if (!this.overlay.open())
          return;

        event.preventDefault();
        const item = this._activeItem();

        if (!item)
          return;

        if (item.expandable && item.expanded) {
          this.setExpanded(item.node, false);
        } else if (item.parentKey !== null) {
          this._setActive(item.parentKey);
        }

        break;
      }
      case "Home":
        if (!this.overlay.open())
          return;

        event.preventDefault();
        this._setActive(this.view.visibleItems()[0]?.node.key ?? null);
        break;
      case "End":
        if (!this.overlay.open())
          return;

        event.preventDefault();
        this._setActive(this.view.visibleItems().at(-1)?.node.key ?? null);
        break;
      case "Enter":
        event.preventDefault();
        this._activateCurrent();
        break;
      case " ":
        // Space types into the filter box; it only opens/selects when the filter is off.
        if (this.filter() && this.overlay.open())
          return;

        event.preventDefault();
        this._activateCurrent();
        break;
      case "Backspace":
      case "Delete":
        // Only on the trigger itself: in the filter input these keys edit the query.
        if (event.target !== this._trigger().nativeElement || !this.clearable() || this.selectedNodes().length === 0)
          return;

        event.preventDefault();
        this.clear();
        break;
      case "Escape":
      case "Tab":
        this.closeOnKey(event, this._trigger().nativeElement);
        break;
    }
  }

  protected override onPanelRendered(): void {
    this._filterInput()?.nativeElement.focus();
    this._scrollActiveIntoView();
  }

  protected override onPanelClosed(): void {
    this.activeKey.set(null);
  }

  private _activateCurrent(): void {
    if (!this.overlay.open()) {
      this.show();

      return;
    }

    const item = this._activeItem();

    if (item)
      this.toggleNode(item);
  }

  private _activeItem(): TreeItem<T> | null {
    return this.view.visibleItems()[this.activeIndex()] ?? null;
  }

  private _setSelection(value: TreeSelection<T>): void {
    this.updateValue(value);
    this.selectionChange.emit(value);
  }

  private _moveActive(direction: 1 | -1): void {
    const items = this.view.visibleItems();
    const next = items[this.activeIndex() + direction];

    if (next)
      this._setActive(next.node.key);
  }

  private _setActive(key: string | null): void {
    this.activeKey.set(key);
    this._scrollActiveIntoView();
  }

  private _scrollActiveIntoView(): void {
    const element = this._itemElements()[this.activeIndex()]?.nativeElement;

    element?.scrollIntoView?.({ block: "nearest" });
  }
}
