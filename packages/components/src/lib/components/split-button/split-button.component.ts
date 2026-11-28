import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  ViewEncapsulation,
  afterNextRender,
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
import { RouterLink } from "@angular/router";
import { OverlayPanelDirective } from "../../directives/overlay-panel/overlay-panel.directive";
import { CubeIconName } from "../../helpers/icons";
import { OverlayAlign, OverlayController } from "../../helpers/overlay";
import { CubeSize } from "../../interfaces/cube-size";
import { MenuItem } from "../../interfaces/menu-item";
import { TextsService } from "../../services/texts.service";
import { ButtonComponent } from "../button/button.component";
import { ButtonVariant } from "../button/button.types";
import { IconComponent } from "../icon/icon.component";
import { SplitButtonMenuRow } from "./split-button.types";

/** Keep in sync with `--cube-split-button-panel-max-height` in split-button.component.scss. */
const PANEL_MAX_HEIGHT = 320;

let nextId = 0;

@Component({
  selector: "cube-split-button",
  imports: [ButtonComponent, IconComponent, OverlayPanelDirective, RouterLink],
  templateUrl: "./split-button.component.html",
  styleUrl: "./split-button.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    "[class]": "hostClasses()",
    "[class.cube-split-button--open]": "overlay.open()",
    "[class.cube-split-button--disabled]": "disabled()",
    "[class.cube-split-button--readonly]": "readonly()",
    "[class.cube-split-button--block]": "block()",
    "[class.cube-split-button--menu-only]": "menuOnly()",
  },
})
export class SplitButtonComponent {
  protected readonly texts = inject(TextsService).texts;
  private readonly _host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly _injector = inject(Injector);

  /** Text of the action half, or of the single button with `menuOnly`. Left empty, the action half shows only `icon` and needs `ariaLabel` as its name. */
  public readonly label = input<string>("");
  /** Accessible name for the action half, for use without `label`. An empty string leaves `aria-label` off. The menu button has `menuAriaLabel`. */
  public readonly ariaLabel = input<string>("");
  /** Icon in front of `label`, on the action half or on the single button with `menuOnly`. `null` shows none. */
  public readonly icon = input<CubeIconName | null>(null);
  /**
   * Menu entries. `visible: false` skips an entry, `separator: true` draws a divider, `url` and `routerLink` render a link.
   * `items` adds one nested level that expands inline below its parent, an entry whose nested items are all hidden acts as a plain entry.
   * An empty list opens a panel reading `No actions`.
   */
  public readonly model = input.required<MenuItem[]>();
  /** Look of both halves, with the values and effects of `variant` on `cubeButton`. */
  public readonly variant = input<ButtonVariant>("default");
  /** Scale of font and padding of both halves: `sm` is smaller, `lg` larger than the base size `md`. */
  public readonly size = input<CubeSize>("md");
  /** Drops the fill of both halves and keeps their border, with the variant exceptions of `outlined` on `cubeButton`. */
  public readonly outlined = input<boolean>(false);
  /** Rounds the outer ends into a pill. The edge the two halves share stays straight. */
  public readonly rounded = input<boolean>(false);
  /** Shows a spinner in the action half and blocks it, while the menu stays usable. Has no effect with `menuOnly`. */
  public readonly loading = input<boolean>(false);
  /** Stretches the control to the full width of its container: the action half takes the free space, or the single button with `menuOnly`. */
  public readonly block = input<boolean>(false);
  /** Disables both halves and closes an open menu: `action` stays silent and the menu does not open, not even through `show()`. */
  public readonly disabled = input<boolean>(false);
  /** Keeps the visuals but blocks clicks, closes an open menu and never opens it. */
  public readonly readonly = input<boolean>(false);
  /** Icon on the toggle, turned by 180 degrees while the menu is open. */
  public readonly menuIcon = input<CubeIconName>("chevron-down");
  /** Renders a single button (label, icon and chevron) that opens the menu; `action` is never emitted. */
  public readonly menuOnly = input<boolean>(false);
  /** Edge of the host the panel lines up with: `start` is its left edge, `end` its right edge. A panel that would leave the viewport swaps to the other one. */
  public readonly menuAlign = input<OverlayAlign>("start");
  /** Accessible name for the chevron toggle, which has no visible text. With `menuOnly` it applies only while `label` is empty. `null` takes the text of the current language from `TextsService`. */
  public readonly menuAriaLabel = input<string | null>(null);

  /** Fires with the click event of the action half. Stays silent while that half is `disabled`, `readonly` or `loading`, and always with `menuOnly`. */
  public readonly action = output<MouseEvent>();
  /**
   * Fires `true` when the menu opens and `false` when it closes, also through `show()`, `close()`, `disabled`, `readonly`, an outside click or scroll
   * and a window resize.
   */
  public readonly openedChange = output<boolean>();

  protected readonly id = `cube-split-button-${nextId++}`;
  protected readonly overlay = new OverlayController({
    host: inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
    destroyRef: inject(DestroyRef),
    estimatedHeight: PANEL_MAX_HEIGHT,
    onClose: (): void => this._onClosed(),
  });
  protected readonly hostClasses = computed(() => `cube-split-button cube-split-button--${this.variant()} cube-split-button--${this.size()}`);
  /** Top-level index of the entry whose nested items are currently shown; -1 when none is expanded. */
  protected readonly expandedIndex = signal<number>(-1);
  protected readonly activeId = signal<string | null>(null);
  /** Rows currently rendered in the panel: the visible top-level entries plus the children of the expanded one. */
  protected readonly rows = computed<SplitButtonMenuRow[]>(() => {
    const rows: SplitButtonMenuRow[] = [];
    const expanded = this.expandedIndex();

    this.model()
      .filter((item) => item.visible !== false)
      .forEach((item, index) => {
        const row: SplitButtonMenuRow = { item, id: `${this.id}-item-${index}`, index, parent: null };

        rows.push(row);

        if (index !== expanded || !this.hasChildren(item))
          return;

        (item.items ?? [])
          .filter((child) => child.visible !== false)
          .forEach((child, childIndex) => rows.push({ item: child, id: `${row.id}-${childIndex}`, index, parent: row }));
      });

    return rows;
  });
  protected readonly activeRow = computed<SplitButtonMenuRow | null>(() => this.rows().find((row) => row.id === this.activeId()) ?? null);

  private readonly _navigableRows = computed<SplitButtonMenuRow[]>(() => this.rows().filter((row) => !row.item.separator && !row.item.disabled));
  private readonly _menuButton = viewChild.required<unknown, ElementRef<HTMLButtonElement>>("menuButton", { read: ElementRef });
  private readonly _panel = viewChild<ElementRef<HTMLElement>>("panel");
  private readonly _itemElements = viewChildren<ElementRef<HTMLElement>>("itemEl");
  /** Index of the parent entry that the pointer expanded by entering it. The click of that same press or tap must not collapse it again. */
  private _expandedByPointer = -1;

  constructor() {
    // Also moves a panel that is already open. `configure()` reads `overlay.open`, which must not repeat the positioning of `show()`.
    effect(() => {
      const align = this.menuAlign();

      untracked(() => this.overlay.configure({ align }));
    });

    effect(() => {
      if (this.disabled() || this.readonly())
        this.close();
    });
  }

  public toggle(): void {
    if (this.overlay.open()) {
      this.close();
    } else {
      this.show();
    }
  }

  public show(): void {
    if (this.overlay.open() || this.disabled() || this.readonly())
      return;

    this.overlay.showAndMeasure(this._host, this._panel, this._injector, () => this._panel()?.nativeElement.focus({ preventScroll: true }));
    this.openedChange.emit(true);
  }

  public close(): void {
    this.overlay.close();
  }

  protected hasChildren(item: MenuItem): boolean {
    return item.items?.some((child) => child.visible !== false) ?? false;
  }

  protected isExpanded(row: SplitButtonMenuRow): boolean {
    return row.parent === null && row.index === this.expandedIndex() && this.hasChildren(row.item);
  }

  protected onActionClick(event: MouseEvent): void {
    this.action.emit(event);
  }

  protected onMenuClick(): void {
    this.toggle();
  }

  protected onMenuKeydown(event: KeyboardEvent): void {
    if (this.disabled() || this.readonly())
      return;

    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp":
        event.preventDefault();

        if (this.overlay.open()) {
          this._moveActive(event.key === "ArrowDown" ? 1 : -1);
        } else {
          this._showAndActivate(event.key === "ArrowDown" ? "first" : "last");
        }

        break;
      case "ArrowRight":
        if (!this.overlay.open())
          return;

        event.preventDefault();
        this._expandActive();
        break;
      case "ArrowLeft":
        if (!this.overlay.open())
          return;

        event.preventDefault();
        this._collapseActive();
        break;
      case "Home":
      case "End":
        if (!this.overlay.open())
          return;

        event.preventDefault();
        this._setActive(this._navigableRows().at(event.key === "Home" ? 0 : -1) ?? null);
        break;
      case "Enter":
      case " ":
        event.preventDefault();

        if (this.overlay.open()) {
          this._activateCurrent(event);
        } else {
          this._showAndActivate("first");
        }

        break;
      case "Escape":
        if (!this.overlay.open())
          return;

        event.preventDefault();
        this.close();
        this._menuButton().nativeElement.focus();
        break;
      case "Tab":
        this.close();
        break;
    }
  }

  protected onItemEnter(row: SplitButtonMenuRow): void {
    if (row.item.disabled)
      return;

    this.activeId.set(row.id);

    if (row.parent === null && this.hasChildren(row.item) && this.expandedIndex() !== row.index) {
      this.expandedIndex.set(row.index);
      this._expandedByPointer = row.index;
    }
  }

  /** The menu holds the focus and names its highlighted entry, so a press on an entry must not move the focus onto that entry. */
  protected keepFocus(event: Event): void {
    event.preventDefault();
  }

  protected onItemClick(event: Event, row: SplitButtonMenuRow): void {
    if (row.item.disabled) {
      event.preventDefault();

      return;
    }

    row.item.command?.({ originalEvent: event, item: row.item });

    if (row.parent === null && this.hasChildren(row.item)) {
      // Parents toggle their nested entries and keep the menu open.
      const justExpanded = this._expandedByPointer === row.index;

      this._expandedByPointer = -1;
      this.activeId.set(row.id);

      if (!justExpanded)
        this.expandedIndex.set(this.expandedIndex() === row.index ? -1 : row.index);

      return;
    }

    this.close();
    this._menuButton().nativeElement.focus();
  }

  private _showAndActivate(position: "first" | "last"): void {
    this.show();
    this._setActive(this._navigableRows().at(position === "first" ? 0 : -1) ?? null);
  }

  /** Runs the highlighted entry: links are clicked so the browser/router navigates, everything else goes through onItemClick. */
  private _activateCurrent(event: KeyboardEvent): void {
    const row = this.activeRow();

    if (!row)
      return;

    if (row.parent === null && this.hasChildren(row.item)) {
      this._expandActive();

      return;
    }

    const element = this._itemElements().find((ref) => ref.nativeElement.id === row.id)?.nativeElement;

    if (element instanceof HTMLAnchorElement) {
      element.click();
    } else {
      this.onItemClick(event, row);
    }
  }

  private _expandActive(): void {
    const row = this.activeRow();

    if (!row || row.parent !== null || !this.hasChildren(row.item))
      return;

    this.expandedIndex.set(row.index);
    // The children are part of rows() as soon as the parent is expanded; highlight the first reachable one.
    const firstChild = this._navigableRows().find((candidate) => candidate.parent?.id === row.id) ?? null;

    if (firstChild)
      this._setActive(firstChild);
  }

  private _collapseActive(): void {
    const row = this.activeRow();

    if (!row)
      return;

    if (row.parent !== null)
      this._setActive(row.parent);

    this.expandedIndex.set(-1);
  }

  private _moveActive(direction: 1 | -1): void {
    const rows = this._navigableRows();

    if (rows.length === 0)
      return;

    const current = rows.findIndex((row) => row.id === this.activeId());
    const next = current < 0 ? (direction === 1 ? 0 : rows.length - 1) : Math.max(0, Math.min(rows.length - 1, current + direction));

    this._setActive(rows[next]);
  }

  private _setActive(row: SplitButtonMenuRow | null): void {
    this.activeId.set(row?.id ?? null);
    // The rows may only be rendered by the next change detection pass (zoneless), so scroll after that render.
    afterNextRender(() => this._scrollActiveIntoView(), { injector: this._injector });
  }

  private _scrollActiveIntoView(): void {
    const id = this.activeId();

    if (id === null)
      return;

    const element = this._itemElements().find((ref) => ref.nativeElement.id === id)?.nativeElement;

    element?.scrollIntoView?.({ block: "nearest" });
  }

  private _onClosed(): void {
    const panel = this._panel()?.nativeElement;

    // The menu is removed with the next render. Focus that is still inside it would fall back to the body.
    if (panel?.contains(document.activeElement))
      this._menuButton().nativeElement.focus({ preventScroll: true });

    this.expandedIndex.set(-1);
    this.activeId.set(null);
    this.openedChange.emit(false);
  }
}
