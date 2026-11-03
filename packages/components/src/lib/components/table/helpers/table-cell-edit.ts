import { signal } from "@angular/core";
import { getFieldValue, setFieldValue } from "../table.helpers";
import { EditingCell, TableCellEditEvent, TableColumn } from "../table.types";

export interface TableCellEditOptions<T extends object> {
  key: (row: T) => string;
}

interface EditContext<T extends object> {
  row: T;
  rowIndex: number;
  field: string;
}

export class TableCellEditState<T extends object> {
  public readonly editing = signal<EditingCell | null>(null);

  private readonly _config: TableCellEditOptions<T>;
  private _context: EditContext<T> | null = null;
  private _snapshot: unknown = undefined;

  constructor(config: TableCellEditOptions<T>) {
    this._config = config;
  }

  public isEditing(row: T, column: TableColumn<T>): boolean {
    const editing = this.editing();

    return editing !== null && editing.field === column.field && editing.key === this._config.key(row);
  }

  /** Lets a row look up its key once for all of its cells. */
  public editingField(row: T): string | null {
    const editing = this.editing();

    return editing !== null && editing.key === this._config.key(row) ? editing.field : null;
  }

  /** An edit still open is dropped without an event, so complete it first if it should be reported. */
  public begin(row: T, rowIndex: number, column: TableColumn<T>): TableCellEditEvent<T> {
    const field = column.field;

    this._snapshot = getFieldValue(row, field);
    this._context = { row, rowIndex, field };
    this.editing.set({ key: this._config.key(row), field });

    return { row, rowIndex, field, value: this._snapshot };
  }

  /** The editor template writes into the row itself, so completing only closes the editor and reports the value now in the row. */
  public complete(): TableCellEditEvent<T> | null {
    const context = this._close();

    return context === null ? null : { ...context, value: getFieldValue(context.row, context.field) };
  }

  public cancel(): TableCellEditEvent<T> | null {
    const context = this._close();

    if (context === null)
      return null;

    setFieldValue(context.row, context.field, this._snapshot);

    return { ...context, value: this._snapshot };
  }

  /** Closes the editor without an event, for a row that left the table. */
  public discard(): void {
    this._close();
  }

  private _close(): EditContext<T> | null {
    const context = this._context;

    this.editing.set(null);
    this._context = null;

    return context;
  }
}
