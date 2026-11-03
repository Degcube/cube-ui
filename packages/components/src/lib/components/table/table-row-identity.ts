import { getRowKey, toSafeId } from "./table.helpers";
import { TableDataKey } from "./table.types";

export interface TableRowIdentityOptions<T extends object> {
  /** Prefix of the element ids built from a row. */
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

  /** Identity for selection and `track`: the `dataKey` value, or the row object itself without one. */
  public key(row: T): string | number | T {
    return getRowKey(row, this._config.dataKey());
  }

  /** String form of the identity, for `expandedRowKeys` and the cell editor. */
  public stringKey(row: T): string {
    const dataKey = this._config.dataKey();

    return dataKey === null ? String(this._id(row)) : String(getRowKey(row, dataKey));
  }

  /** Element id of a `part` that belongs to the row, safe for `id` and `aria-controls`. */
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
