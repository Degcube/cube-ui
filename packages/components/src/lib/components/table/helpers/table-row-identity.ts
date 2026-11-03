import { getRowKey, toSafeId } from "../table.helpers";
import { TableDataKey } from "../table.types";

export interface TableRowIdentityOptions<T extends object> {
  id: string;
  dataKey: () => TableDataKey<T> | null;
}

export class TableRowIdentity<T extends object> {
  private readonly _config: TableRowIdentityOptions<T>;
  /** Rows without a `dataKey` get a stable id per object, which survives sorting and prepending. */
  private readonly _ids = new WeakMap<T, number>();
  private _nextId = 0;

  constructor(config: TableRowIdentityOptions<T>) {
    this._config = config;
  }

  /** The `dataKey` value, or the row object itself without a `dataKey`. */
  public key(row: T): string | number | T {
    return getRowKey(row, this._config.dataKey());
  }

  public stringKey(row: T): string {
    const dataKey = this._config.dataKey();
    const key = getRowKey(row, dataKey);

    if (typeof key !== "object")
      return String(key);

    // With a dataKey the plain number could equal the key of another row.
    return dataKey === null ? String(this._id(row)) : `#${this._id(row)}`;
  }

  public elementId(row: T, part: string): string {
    return `${this._config.id}-${part}-${toSafeId(this.stringKey(row))}`;
  }

  private _id(row: T): number {
    let id = this._ids.get(row);

    if (id === undefined) {
      id = this._nextId++;
      this._ids.set(row, id);
    }

    return id;
  }
}
