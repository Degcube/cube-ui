import { WritableSignal, computed } from "@angular/core";
import { TableSelection, TableSelectionMode } from "../table.types";

export interface TableSelectionOptions<T extends object> {
  mode: () => TableSelectionMode;
  selection: WritableSignal<TableSelection<T>>;
  /** Plain click selects only that row, Ctrl or Meta toggles, Shift replaces the selection with a range. */
  metaKeySelection: () => boolean;
  /** Rows the header checkbox acts on, before the `rowSelectable` check. */
  candidateRows: () => readonly T[];
  rows: () => readonly T[];
  rowSelectable: () => ((row: T) => boolean) | null;
  key: (row: T) => string | number | T;
}

export interface TableSelectionChange<T> {
  kind: "select" | "unselect";
  row: T;
  /** Index among the rendered rows, not the row index of the data set. */
  index: number;
  type: "row" | "checkbox";
}

export class TableSelectionState<T extends object> {
  public readonly selectedKeys = computed<ReadonlySet<string | number | T>>(() => new Set(this.asArray().map((row) => this._config.key(row))));
  public readonly candidates = computed<T[]>(() => this._config.candidateRows().filter((row) => this.isSelectable(row)));
  public readonly allSelected = computed<boolean>(() => {
    const candidates = this.candidates();
    const keys = this.selectedKeys();

    return candidates.length > 0 && candidates.every((row) => keys.has(this._config.key(row)));
  });
  public readonly someSelected = computed<boolean>(() => {
    const keys = this.selectedKeys();

    return this.candidates().some((row) => keys.has(this._config.key(row)));
  });

  private readonly _config: TableSelectionOptions<T>;
  /** Key of the last row clicked without Shift, the start of the next Shift range. */
  private _anchorKey: string | number | T | null = null;

  constructor(config: TableSelectionOptions<T>) {
    this._config = config;
  }

  public isSelected(row: T): boolean {
    return this.selectedKeys().has(this._config.key(row));
  }

  public isSelectable(row: T): boolean {
    const predicate = this._config.rowSelectable();

    return predicate === null || predicate(row);
  }

  public asArray(): T[] {
    const selection = this._config.selection();

    return selection === null ? [] : Array.isArray(selection) ? [...selection] : [selection];
  }

  /** A Shift range reports only the clicked row. */
  public fromRow(row: T, index: number, metaKey: boolean, shiftKey: boolean): TableSelectionChange<T> | null {
    const mode = this._config.mode();

    if (mode === null || !this.isSelectable(row))
      return null;

    if (mode === "single")
      return this._toggleSingle(row, index);

    const rows = this._config.rows();
    // The last clicked row may have moved or left the page since, so its index from back then says nothing.
    const anchor = shiftKey ? rows.findIndex((candidate) => this._config.key(candidate) === this._anchorKey) : -1;

    if (anchor >= 0)
      return this._selectRange(row, index, anchor, metaKey);

    this._anchorKey = this._config.key(row);

    if (this._config.metaKeySelection() && !metaKey)
      return this._selectOnly(row, index);

    return this.toggle(row, index, "row");
  }

  public fromCheckbox(row: T, index: number, checked: boolean): TableSelectionChange<T> | null {
    if (!this.isSelectable(row) || checked === this.isSelected(row))
      return null;

    return this.toggle(row, index, "checkbox");
  }

  public toggle(row: T, index: number, type: "row" | "checkbox"): TableSelectionChange<T> {
    const key = this._config.key(row);
    const current = this.asArray();

    if (this.isSelected(row)) {
      this._config.selection.set(current.filter((candidate) => this._config.key(candidate) !== key));

      return { kind: "unselect", row, index, type };
    }

    this._config.selection.set([...current, row]);

    return { kind: "select", row, index, type };
  }

  public toggleAll(checked: boolean): void {
    const candidates = this.candidates();
    const keys = new Set(candidates.map((row) => this._config.key(row)));
    const current = this.asArray();

    this._config.selection.set(
      checked
        ? [...current, ...candidates.filter((row) => !this.selectedKeys().has(this._config.key(row)))]
        : current.filter((row) => !keys.has(this._config.key(row))),
    );
  }

  public reset(): void {
    this._config.selection.set(this._config.mode() === "multiple" ? [] : null);
    this._anchorKey = null;
  }

  private _toggleSingle(row: T, index: number): TableSelectionChange<T> {
    if (this.isSelected(row)) {
      this._config.selection.set(null);

      return { kind: "unselect", row, index, type: "row" };
    }

    this._config.selection.set(row);

    return { kind: "select", row, index, type: "row" };
  }

  private _selectRange(row: T, index: number, anchor: number, metaKey: boolean): TableSelectionChange<T> {
    const rows = this._config.rows();
    const [start, end] = anchor < index ? [anchor, index] : [index, anchor];
    const range = rows.slice(start, end + 1).filter((candidate) => this.isSelectable(candidate));
    const inRange = new Set(range.map((candidate) => this._config.key(candidate)));
    const base = this._config.metaKeySelection() && !metaKey ? [] : this.asArray().filter((candidate) => !inRange.has(this._config.key(candidate)));

    this._config.selection.set([...base, ...range]);

    return { kind: "select", row, index, type: "row" };
  }

  /** A second click on the only selected row clears the selection. */
  private _selectOnly(row: T, index: number): TableSelectionChange<T> {
    if (this.isSelected(row) && this.asArray().length === 1) {
      this._config.selection.set([]);

      return { kind: "unselect", row, index, type: "row" };
    }

    this._config.selection.set([row]);

    return { kind: "select", row, index, type: "row" };
  }
}
