import { WritableSignal, computed, signal, untracked } from "@angular/core";
import { columnCells, resolveCssLength } from "../table.helpers";
import { ResizeSession, TableColumn, TableColumnReorderEvent, TableColumnResizeEvent, TableState } from "../table.types";

const FALLBACK_MIN_WIDTH = 40;
const KEYBOARD_RESIZE_STEP = 10;

export interface TableColumnLayoutOptions<T extends object> {
  columns: () => readonly TableColumn<T>[];
  reorderable: () => boolean;
}

export type TableColumnLayoutSnapshot = Pick<TableState, "columnWidths" | "columnOrder">;

export class TableColumnLayout<T extends object> {
  /**
   * The widths in px the user chose, per field. Content that needs more room shows wider without changing them, so the chosen width
   * returns once the content is narrow again. A column without an entry keeps the `width` of its definition.
   */
  public readonly widths = signal<Record<string, number>>({});
  public readonly frozenOffsets = signal<Record<string, number>>({});
  /** The toggler column sticks right of the checkbox column. */
  public readonly togglerOffset = signal<number>(0);
  /** Rendered header widths, smallest resize widths and the table width in px, measured for the values of the resize handles. */
  public readonly headerWidths = signal<Record<string, number>>({});
  public readonly minWidths = signal<Record<string, number>>({});
  public readonly tableWidth = signal<number>(0);
  public readonly resizing = signal<ResizeSession<T> | null>(null);
  /** Indexes count among the visible columns. */
  public readonly dragIndex = signal<number | null>(null);
  public readonly dropIndex = signal<number | null>(null);
  /** Hidden columns included. */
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
  public readonly visible = computed<TableColumn<T>[]>(() => this.ordered().filter((column) => !column.hidden));
  public readonly hasFrozen = computed<boolean>(() => this.visible().some((column) => column.frozen));
  /**
   * A stretched table hands space a column gives up back to every column, the resized one included, so resized tables are as wide as
   * their columns instead.
   */
  public readonly sized = computed<boolean>(() => Object.keys(this.widths()).length > 0);
  /** One style object per visible column, shared by all its cells, so `[style]` skips them until a column, width or offset changes. */
  public readonly styles = computed<Map<TableColumn<T>, Record<string, string>>>(() => new Map(this.visible().map((column) => [column, this._style(column)])));

  private readonly _config: TableColumnLayoutOptions<T>;
  private readonly _order = signal<string[] | null>(null);

  constructor(config: TableColumnLayoutOptions<T>) {
    this._config = config;
  }

  /** `null` while the header has not been measured with a width yet. */
  public currentWidth(column: TableColumn<T>): number | null {
    const chosen = this.widths()[column.field];

    return chosen === undefined ? (this.headerWidths()[column.field] ?? null) : Math.max(chosen, this.minWidths()[column.field] ?? 0);
  }

  /** A resize still running ends first, and its result is returned for the caller to report. */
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

  /** `null` when the width is back where it started. */
  public endResize(): TableColumnResizeEvent<T> | null {
    const session = this.resizing();

    this.resizing.set(null);

    if (session === null || session.currentWidth === session.startWidth)
      return null;

    return { column: session.column, width: session.currentWidth, delta: session.currentWidth - session.startWidth };
  }

  public resizeByKey(column: TableColumn<T>, cell: HTMLElement, key: "ArrowLeft" | "ArrowRight", shift: boolean): TableColumnResizeEvent<T> | null {
    const step = KEYBOARD_RESIZE_STEP * (shift ? 5 : 1) * (key === "ArrowLeft" ? -1 : 1);
    const minWidth = this._minWidth(column, cell);
    // The visible width, computed rather than read: presses can come faster than renders.
    const startWidth = Math.max(this.widths()[column.field] ?? cell.offsetWidth, minWidth);
    const width = Math.max(minWidth, startWidth + step);

    if (width === startWidth)
      return null;

    this.widths.update((widths) => ({ ...widths, [column.field]: width }));

    return { column, width, delta: width - startWidth };
  }

  public dragStart(index: number): boolean {
    if (!this._config.reorderable())
      return false;

    this.dragIndex.set(index);

    return true;
  }

  public dragOver(index: number): boolean {
    if (this.dragIndex() === null)
      return false;

    this.dropIndex.set(index);

    return true;
  }

  /** Hidden columns move to the end of the order. */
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
   * `cells` starts with the checkbox and toggler cells, which always stick, so their widths push every left frozen column. `resizable`
   * also measures the values of the resize handles. Writes only on a change, as it runs on each resize.
   */
  public measure(cells: readonly HTMLElement[], columns: readonly TableColumn<T>[], resizable: boolean): void {
    const leading = cells.slice(0, cells.length - columns.length);
    const dataCells = cells.slice(leading.length);

    this._setIfChanged(this.togglerOffset, leading.length > 1 ? leading[0].offsetWidth : 0);

    if (resizable)
      this._measureHandles(cells, dataCells, columns);

    if (!columns.some((column) => column.frozen)) {
      if (Object.keys(untracked(this.frozenOffsets)).length > 0)
        this.frozenOffsets.set({});

      return;
    }

    const offsets: Record<string, number> = {};
    let left = leading.reduce((sum, cell) => sum + cell.offsetWidth, 0);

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

    this._setIfChanged(this.frozenOffsets, offsets);
  }

  public reset(): void {
    this._order.set(null);
    this.widths.set({});
  }

  /**
   * Gives every visible column its rendered width before a resize, so the table can stop stretching without any column moving. `cells`
   * starts with the checkbox and toggler cells like in `measure()`. A sized table renders its stored widths, which are ahead of the
   * rendered ones while key presses come faster than renders, so there only columns without a width get one.
   */
  public freeze(cells: readonly HTMLElement[], columns: readonly TableColumn<T>[]): void {
    const dataCells = cells.slice(cells.length - columns.length);
    const widths = { ...untracked(this.widths) };
    const sized = untracked(this.sized);

    columns.forEach((column, index) => {
      const cell = dataCells[index];

      if (cell !== undefined && cell.offsetWidth > 0 && (!sized || widths[column.field] === undefined))
        widths[column.field] = cell.offsetWidth;
    });

    this._setIfChanged(this.widths, widths);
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

  /** jsdom and hidden tables report 0, which is no width a handle can announce. */
  private _measureHandles(cells: readonly HTMLElement[], dataCells: readonly HTMLElement[], columns: readonly TableColumn<T>[]): void {
    const widths: Record<string, number> = {};
    const minWidths: Record<string, number> = {};

    columns.forEach((column, index) => {
      const cell = dataCells[index];

      if (cell === undefined)
        return;

      minWidths[column.field] = this._minWidth(column, cell);

      if (cell.offsetWidth > 0)
        widths[column.field] = cell.offsetWidth;
    });

    this._setIfChanged(this.headerWidths, widths);
    this._setIfChanged(this.minWidths, minWidths);
    this._setIfChanged(
      this.tableWidth,
      cells.reduce((sum, cell) => sum + cell.offsetWidth, 0),
    );
  }

  private _setIfChanged<V>(target: WritableSignal<V>, value: V): void {
    if (JSON.stringify(untracked(target)) !== JSON.stringify(value))
      target.set(value);
  }

  private _style(column: TableColumn<T>): Record<string, string> {
    const style: Record<string, string> = {};
    const width = this.widths()[column.field];

    if (width !== undefined) {
      style["width"] = `${width}px`;
      style["min-width"] = `${width}px`;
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

  private _minWidth(column: TableColumn<T>, cell: HTMLElement): number {
    return Math.max(resolveCssLength(column.minWidth, cell) ?? FALLBACK_MIN_WIDTH, this._contentWidth(cell));
  }

  /**
   * The automatic table layout never makes a column narrower than the widest unbreakable content of its cells, the full header label
   * and icons included, so a smaller width would only be stored, not shown. Every cell of the column carries the width of the last
   * resize, so all of them are squeezed for one synchronous read, which leaves only their content. The styles are back before anything
   * paints. A `max-width` would let a cell undercut its content, so the squeeze lifts it.
   */
  private _contentWidth(header: HTMLElement): number {
    const cells = columnCells(header);
    const styles = cells.map((cell) => cell.style.cssText);

    for (const cell of cells) {
      cell.style.width = "0px";
      cell.style.minWidth = "0px";
      cell.style.maxWidth = "none";
    }

    const width = header.offsetWidth;

    cells.forEach((cell, index) => {
      cell.style.cssText = styles[index];
    });

    return width;
  }
}
