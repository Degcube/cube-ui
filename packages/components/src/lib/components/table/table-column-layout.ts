import { computed, signal, untracked } from "@angular/core";
import { resolveCssLength } from "./table.helpers";
import { ResizeSession, TableColumn, TableColumnReorderEvent, TableColumnResizeEvent, TableState } from "./table.types";

/** Smallest width a column can be resized to when it has no `minWidth`. */
const FALLBACK_MIN_WIDTH = 40;
/** Pixels a keyboard resize moves per arrow press (Shift multiplies by 5). */
const KEYBOARD_RESIZE_STEP = 10;

export interface TableColumnLayoutOptions<T extends object> {
  columns: () => readonly TableColumn<T>[];
  reorderable: () => boolean;
}

export type TableColumnLayoutSnapshot = Pick<TableState, "columnWidths" | "columnOrder">;

export class TableColumnLayout<T extends object> {
  /** Widths in px per field, set by a resize. A column without an entry keeps its `width` from the definition. */
  public readonly widths = signal<Record<string, number>>({});
  /** Sticky offsets in px per frozen field, measured from the rendered header cells. */
  public readonly frozenOffsets = signal<Record<string, number>>({});
  public readonly resizing = signal<ResizeSession<T> | null>(null);
  /** Index among the visible columns of the header being dragged, and of the one it hovers. */
  public readonly dragIndex = signal<number | null>(null);
  public readonly dropIndex = signal<number | null>(null);
  /** Every column in display order, after reordering. */
  public readonly ordered = computed<TableColumn<T>[]>(() => {
    const columns = this._config.columns();
    const order = this._order();

    if (order === null)
      return [...columns];

    const index = (column: TableColumn<T>): number => {
      const position = order.indexOf(column.field);

      return position === -1 ? order.length : position;
    };

    return [...columns].sort((a, b) => index(a) - index(b));
  });
  /** Columns in display order, hidden ones removed. */
  public readonly visible = computed<TableColumn<T>[]>(() => this.ordered().filter((column) => !column.hidden));
  public readonly hasFrozen = computed<boolean>(() => this.visible().some((column) => column.frozen));
  /** One style object per visible column, shared by all its cells, so `[style]` skips them until a column, width or offset changes. */
  public readonly styles = computed<Map<TableColumn<T>, Record<string, string>>>(() => new Map(this.visible().map((column) => [column, this._style(column)])));

  private readonly _config: TableColumnLayoutOptions<T>;
  private readonly _order = signal<string[] | null>(null);

  constructor(config: TableColumnLayoutOptions<T>) {
    this._config = config;
  }

  /** Width of a resized column for `aria-valuenow`, `null` until the column has been resized. */
  public resizedWidth(column: TableColumn<T>): number | null {
    return this.widths()[column.field] ?? null;
  }

  /** Starts a pointer resize from the header `cell`. A resize still running ends first, and its result is returned. */
  public startResize(column: TableColumn<T>, cell: HTMLElement, clientX: number): TableColumnResizeEvent<T> | null {
    const ended = this.endResize();
    const startWidth = cell.offsetWidth;

    this.resizing.set({ column, startX: clientX, startWidth, minWidth: this._minWidth(column, cell), currentWidth: startWidth });

    return ended;
  }

  public moveResize(clientX: number): void {
    const session = this.resizing();

    if (session === null)
      return;

    const width = Math.max(session.minWidth, session.startWidth + (clientX - session.startX));

    this.resizing.set({ ...session, currentWidth: width });
    this.widths.update((widths) => ({ ...widths, [session.column.field]: width }));
  }

  /** Ends the pointer resize. Returns the change, or `null` without a resize or when the width is back at its start. */
  public endResize(): TableColumnResizeEvent<T> | null {
    const session = this.resizing();

    this.resizing.set(null);

    if (session === null || session.currentWidth === session.startWidth)
      return null;

    return { column: session.column, width: session.currentWidth, delta: session.currentWidth - session.startWidth };
  }

  /** Keyboard resize on the focused handle: 10px per arrow, 50px with Shift, never below the minimum. `null` when nothing changed. */
  public resizeByKey(column: TableColumn<T>, cell: HTMLElement, key: "ArrowLeft" | "ArrowRight", shift: boolean): TableColumnResizeEvent<T> | null {
    const step = KEYBOARD_RESIZE_STEP * (shift ? 5 : 1) * (key === "ArrowLeft" ? -1 : 1);
    const startWidth = this.widths()[column.field] ?? cell.offsetWidth;
    const width = Math.max(this._minWidth(column, cell), startWidth + step);

    if (width === startWidth)
      return null;

    this.widths.update((widths) => ({ ...widths, [column.field]: width }));

    return { column, width, delta: width - startWidth };
  }

  /** Begins dragging a visible column. Returns `false` when the columns cannot be reordered. */
  public dragStart(index: number): boolean {
    if (!this._config.reorderable())
      return false;

    this.dragIndex.set(index);

    return true;
  }

  /** Marks the column a drag hovers. Returns `false` when no drag is running. */
  public dragOver(index: number): boolean {
    if (this.dragIndex() === null)
      return false;

    this.dropIndex.set(index);

    return true;
  }

  /** Drops the dragged column at `index` among the visible columns. Hidden columns move to the end of the order. */
  public drop(index: number): TableColumnReorderEvent<T> | null {
    const from = this.dragIndex();

    this.dragEnd();

    if (from === null || from === index)
      return null;

    const visible = [...this.visible()];
    const [moved] = visible.splice(from, 1);

    visible.splice(index, 0, moved);
    const hidden = this.ordered().filter((column) => column.hidden);

    this._order.set([...visible, ...hidden].map((column) => column.field));

    return { dragIndex: from, dropIndex: index, columns: this.ordered() };
  }

  public dragEnd(): void {
    this.dragIndex.set(null);
    this.dropIndex.set(null);
  }

  /**
   * Reads the sticky offsets of the frozen columns from the rendered header `cells`: leading cells (checkbox, toggler) come before the
   * `columns` and always stick with the leading frozen columns. Writes `frozenOffsets` only when they changed.
   */
  public measureFrozenOffsets(cells: readonly HTMLElement[], columns: readonly TableColumn<T>[]): void {
    if (!columns.some((column) => column.frozen)) {
      if (Object.keys(untracked(this.frozenOffsets)).length > 0)
        this.frozenOffsets.set({});

      return;
    }

    const offsets: Record<string, number> = {};
    const dataCells = cells.slice(cells.length - columns.length);
    let left = cells.slice(0, cells.length - columns.length).reduce((sum, cell) => sum + cell.offsetWidth, 0);

    columns.forEach((column, index) => {
      if (column.frozen === "left") {
        offsets[column.field] = left;
        left += dataCells[index]?.offsetWidth ?? 0;
      }
    });

    let right = 0;

    for (let index = columns.length - 1; index >= 0; index--) {
      if (columns[index].frozen === "right") {
        offsets[columns[index].field] = right;
        right += dataCells[index]?.offsetWidth ?? 0;
      }
    }

    if (JSON.stringify(untracked(this.frozenOffsets)) !== JSON.stringify(offsets))
      this.frozenOffsets.set(offsets);
  }

  /** Forgets the reordering and every resized width. */
  public reset(): void {
    this._order.set(null);
    this.widths.set({});
  }

  public snapshot(): TableColumnLayoutSnapshot {
    return { columnWidths: this.widths(), columnOrder: this._order() ?? undefined };
  }

  public restore(state: TableColumnLayoutSnapshot): void {
    if (state.columnWidths)
      this.widths.set(state.columnWidths);

    if (state.columnOrder)
      this._order.set(state.columnOrder);
  }

  private _style(column: TableColumn<T>): Record<string, string> {
    const style: Record<string, string> = {};
    const width = this.widths()[column.field];

    if (width !== undefined) {
      style["width"] = `${width}px`;
      style["min-width"] = `${width}px`;
      style["max-width"] = `${width}px`;
    } else {
      if (column.width)
        style["width"] = column.width;

      if (column.minWidth)
        style["min-width"] = column.minWidth;
    }

    if (column.align)
      style["text-align"] = column.align;

    const offset = this.frozenOffsets()[column.field];

    if (column.frozen && offset !== undefined)
      style[column.frozen] = `${offset}px`;

    return style;
  }

  /** Pixel lower bound of a resize: the column's `minWidth` (any CSS length, measured in the header cell) or a fallback. */
  private _minWidth(column: TableColumn<T>, cell: HTMLElement): number {
    return resolveCssLength(column.minWidth, cell) ?? FALLBACK_MIN_WIDTH;
  }
}
