import { WritableSignal } from "@angular/core";

export interface TableExpansionOptions<T extends object> {
  expandedRowKeys: WritableSignal<Record<string, boolean>>;
  key: (row: T) => string;
}

export class TableExpansionState<T extends object> {
  private readonly _config: TableExpansionOptions<T>;

  constructor(config: TableExpansionOptions<T>) {
    this._config = config;
  }

  public isExpanded(row: T): boolean {
    return !!this._config.expandedRowKeys()[this._config.key(row)];
  }

  /** Expands a collapsed row and collapses an expanded one. Returns whether the row is expanded now. */
  public toggle(row: T): boolean {
    const key = this._config.key(row);
    const next = { ...this._config.expandedRowKeys() };
    const expanded = !next[key];

    if (expanded) {
      next[key] = true;
    } else {
      delete next[key];
    }

    this._config.expandedRowKeys.set(next);

    return expanded;
  }

  public reset(): void {
    this._config.expandedRowKeys.set({});
  }
}
