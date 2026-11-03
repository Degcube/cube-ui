import { WritableSignal, computed } from "@angular/core";
import { sortRows } from "./table.helpers";
import { TableColumn, TableLazyLoadEvent, TableSortEvent, TableSortMeta, TableSortMode, TableSortOrder, TableState } from "./table.types";

export interface TableSortOptions {
  mode: () => TableSortMode;
  sortField: WritableSignal<string | null>;
  sortOrder: WritableSignal<TableSortOrder>;
  multiSortMeta: WritableSignal<TableSortMeta[]>;
  /** Order of the first click on an unsorted column. */
  defaultOrder: () => 1 | -1;
  /** Whether the third click removes the sort instead of starting over. */
  removable: () => boolean;
}

export type TableSortSnapshot = Pick<TableState, "sortField" | "sortOrder" | "multiSortMeta">;

export type TableSortLazyPart = Pick<TableLazyLoadEvent, "sortField" | "sortOrder" | "multiSortMeta">;

export class TableSortState<T extends object> {
  /** The active sort keys, highest priority first: `multiSortMeta` in multiple mode, else `sortField` with `sortOrder`. */
  public readonly meta = computed<TableSortMeta[]>(() => {
    const { mode, sortField, sortOrder, multiSortMeta } = this._config;

    if (mode() === "multiple")
      return multiSortMeta();

    const field = sortField();

    return field !== null && sortOrder() !== 0 ? [{ field, order: sortOrder() }] : [];
  });

  private readonly _config: TableSortOptions;

  constructor(config: TableSortOptions) {
    this._config = config;
  }

  public orderOf(column: TableColumn<T>): TableSortOrder {
    return this.meta().find((meta) => meta.field === column.field)?.order ?? 0;
  }

  public isSorted(column: TableColumn<T>): boolean {
    return this.orderOf(column) !== 0;
  }

  /** 1-based position of the column in the multiple sort, 0 when unsorted or in single mode. */
  public indexOf(column: TableColumn<T>): number {
    if (this._config.mode() !== "multiple")
      return 0;

    return this._config.multiSortMeta().findIndex((meta) => meta.field === column.field) + 1;
  }

  public ariaSort(column: TableColumn<T>): "ascending" | "descending" | "none" | null {
    if (!column.sortable)
      return null;

    const order = this.orderOf(column);

    return order === 1 ? "ascending" : order === -1 ? "descending" : "none";
  }

  /** A header click: cycles the order of the column. `additive` keeps the other columns of a multiple sort, else they are dropped. */
  public toggle(column: TableColumn<T>, additive: boolean): void {
    const { mode, sortField, sortOrder, multiSortMeta } = this._config;
    const next = this._next(this.orderOf(column));

    if (mode() !== "multiple") {
      sortField.set(next === 0 ? null : column.field);
      sortOrder.set(next);

      return;
    }

    const keep = additive && mode() === "multiple";
    const existing = keep ? multiSortMeta().filter((meta) => meta.field !== column.field) : [];
    const position = keep ? multiSortMeta().findIndex((meta) => meta.field === column.field) : -1;
    const meta: TableSortMeta[] = next === 0 ? existing : position === -1 ? [...existing, { field: column.field, order: next }] : existing;

    if (next !== 0 && position !== -1)
      meta.splice(position, 0, { field: column.field, order: next });

    multiSortMeta.set(meta);
  }

  /** Sorts by one field with single mode semantics, also in multiple mode, where it replaces the whole sort. */
  public set(field: string | null, order: TableSortOrder): void {
    const { mode, sortField, sortOrder, multiSortMeta } = this._config;

    if (mode() === "multiple") {
      multiSortMeta.set(field === null || order === 0 ? [] : [{ field, order }]);
    } else {
      sortField.set(order === 0 ? null : field);
      sortOrder.set(field === null ? 0 : order);
    }
  }

  /** Removes the sort in both modes. */
  public reset(): void {
    this._config.sortField.set(null);
    this._config.sortOrder.set(0);
    this._config.multiSortMeta.set([]);
  }

  public apply(rows: readonly T[], columns: readonly TableColumn<T>[]): T[] {
    return sortRows(rows, this.meta(), columns);
  }

  public event(): TableSortEvent {
    return { sortField: this._config.sortField(), sortOrder: this._config.sortOrder(), multiSortMeta: this._config.multiSortMeta() };
  }

  /** The sort as a lazy load event reports it: only the part of the active mode is filled. */
  public lazyPart(): TableSortLazyPart {
    const multiple = this._config.mode() === "multiple";

    return {
      sortField: multiple ? null : this._config.sortField(),
      sortOrder: multiple ? 0 : this._config.sortOrder(),
      multiSortMeta: multiple ? this._config.multiSortMeta() : [],
    };
  }

  public snapshot(): TableSortSnapshot {
    return this.event();
  }

  public restore(state: TableSortSnapshot): void {
    if (state.sortField !== undefined)
      this._config.sortField.set(state.sortField);

    if (state.sortOrder !== undefined)
      this._config.sortOrder.set(state.sortOrder);

    if (state.multiSortMeta)
      this._config.multiSortMeta.set(state.multiSortMeta);
  }

  private _next(current: TableSortOrder): TableSortOrder {
    const initial = this._config.defaultOrder();

    if (current === 0)
      return initial;

    if (current === initial)
      return initial === 1 ? -1 : 1;

    return this._config.removable() ? 0 : initial;
  }
}
