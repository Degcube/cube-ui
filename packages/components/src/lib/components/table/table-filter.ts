import { WritableSignal, computed, linkedSignal } from "@angular/core";
import { columnMatchMode, compactFilters, filterRows, resolveColumnFilter } from "./table.helpers";
import { TABLE_GLOBAL_FILTER_KEY, TableColumn, TableColumnFilter, TableFilterMatchMode, TableFilters, TableState } from "./table.types";

export interface TableFilterOptions<T extends object> {
  filters: WritableSignal<TableFilters>;
  /** Debounce in ms before a typed filter lands in `filters`. `0` or less applies it at once. */
  delay: () => number;
  columns: () => readonly TableColumn<T>[];
  /** Fields the global filter is matched against, every column field when empty. */
  globalFields: () => readonly string[];
  /** Runs after `set()`, `setGlobal()` or `clear()` changed `filters`. */
  onChange: () => void;
}

export type TableFilterInputType = "text" | "number" | "date";

export class TableFilterState<T extends object> {
  /** Value of the global filter as it is applied, empty without one. */
  public readonly appliedGlobal = computed<string>(() => {
    const value = this._config.filters()[TABLE_GLOBAL_FILTER_KEY]?.value;

    return typeof value === "string" ? value : "";
  });
  /**
   * Text of the search box, reaches `filters.global` after the delay. Follows every change of the applied filter.
   * Clearing has to set it as well: text still waiting for the delay leaves the applied filter unchanged, so nothing would reset it.
   */
  public readonly globalText = linkedSignal<string>(() => this.appliedGlobal());
  public readonly isFiltered = computed<boolean>(() => Object.keys(this.compact()).length > 0);

  private readonly _config: TableFilterOptions<T>;
  private readonly _timers = new Map<string, ReturnType<typeof setTimeout>>();

  constructor(config: TableFilterOptions<T>) {
    this._config = config;
  }

  /** Sets, or with an empty value clears, the filter of one field. The match mode falls back to the active one, then to the column's. */
  public set(field: string, value: unknown, matchMode?: TableFilterMatchMode, immediate = false): void {
    const { filters, columns } = this._config;
    const mode = matchMode ?? filters()[field]?.matchMode ?? columnMatchMode(columns().find((column) => column.field === field));

    this._debounce(
      field,
      () => {
        const next: TableFilters = { ...filters() };

        if (value === null || value === undefined || value === "" || (Array.isArray(value) && value.length === 0)) {
          delete next[field];
        } else {
          next[field] = { value, matchMode: mode };
        }

        filters.set(next);
        this._config.onChange();
      },
      immediate,
    );
  }

  public setGlobal(value: string, immediate = false, matchMode: TableFilterMatchMode = "contains"): void {
    this.globalText.set(value);
    this.set(TABLE_GLOBAL_FILTER_KEY, value, matchMode, immediate);
  }

  /** Drops every filter, pending ones included, and reports the change. */
  public clear(): void {
    this.reset();
    this._config.onChange();
  }

  /** Drops every filter, pending ones included, without reporting it. */
  public reset(): void {
    this.dispose();
    this.globalText.set("");
    this._config.filters.set({});
  }

  public apply(rows: readonly T[]): T[] {
    return filterRows(rows, this._config.filters(), this._config.globalFields(), this._config.columns());
  }

  /** The filters without the entries whose value is empty. */
  public compact(): TableFilters {
    return compactFilters(this._config.filters());
  }

  /** The applied global filter for a lazy load event: `null` when blank. */
  public globalValue(): string | null {
    const global = this.appliedGlobal();

    return global.trim() === "" ? null : global;
  }

  public config(column: TableColumn<T>): TableColumnFilter {
    return resolveColumnFilter(column);
  }

  public inputType(column: TableColumn<T>): TableFilterInputType {
    const type = this.config(column).type;

    return type === "numeric" ? "number" : type === "date" ? "date" : "text";
  }

  /** Text shown in the filter control of a column: dates as `yyyy-mm-dd`, nothing for an empty filter. */
  public inputValue(column: TableColumn<T>): string {
    const value = this._config.filters()[column.field]?.value;

    if (value === null || value === undefined)
      return "";

    if (value instanceof Date)
      return value.toISOString().slice(0, 10);

    return String(value);
  }

  /** Takes the text of a filter control, converts it to the column's type and sets the filter. Boolean filters apply at once. */
  public fromInput(column: TableColumn<T>, target: HTMLInputElement | HTMLSelectElement): void {
    const config = this.config(column);
    let value: unknown = target.value;

    if (config.type === "numeric")
      value = target.value === "" ? null : Number(target.value);

    if (config.type === "date")
      value = target.value === "" ? null : new Date(target.value);

    if (config.type === "boolean")
      value = target.value === "" ? null : target.value === "true";

    this.set(column.field, value, columnMatchMode(column), config.type === "boolean");
  }

  public restore(state: Pick<TableState, "filters">): void {
    if (state.filters)
      this._config.filters.set(this.revive(state.filters));
  }

  /** Dates are serialized as ISO strings; restores them for date columns. */
  public revive(filters: TableFilters): TableFilters {
    const result: TableFilters = {};

    for (const [field, meta] of Object.entries(filters)) {
      const column = this._config.columns().find((candidate) => candidate.field === field);
      const isDate = column !== undefined && this.config(column).type === "date";

      result[field] = isDate && typeof meta.value === "string" ? { ...meta, value: new Date(meta.value) } : meta;
    }

    return result;
  }

  /** Cancels the filters still waiting for the delay. */
  public dispose(): void {
    this._timers.forEach((timer) => clearTimeout(timer));
    this._timers.clear();
  }

  private _debounce(key: string, action: () => void, immediate: boolean): void {
    const pending = this._timers.get(key);

    if (pending !== undefined)
      clearTimeout(pending);

    if (immediate || this._config.delay() <= 0) {
      this._timers.delete(key);
      action();

      return;
    }

    this._timers.set(
      key,
      setTimeout(() => {
        this._timers.delete(key);
        action();
      }, this._config.delay()),
    );
  }
}
