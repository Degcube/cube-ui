import { signal } from "@angular/core";
import { getFieldValue, setFieldValue } from "./table.helpers";
import { EditingCell, TableCellEditEvent, TableColumn } from "./table.types";

export interface TableCellEditOptions<T extends object> {
  /** String identity of a row, stable while the editor is open. */
  key: (row: T) => string;
}

interface EditContext<T extends object> {
  row: T;
  rowIndex: number;
  field: string;
}

export class TableCellEditState<T extends object> {
  /** The cell whose editor is open. */
  public readonly editing = signal<EditingCell | null>(null);

  private readonly _config: TableCellEditOptions<T>;
  private _context: EditContext<T> | null = null;
  /** Value of the cell when the editor opened, restored by `cancel()`. */
  private _snapshot: unknown = undefined;

  constructor(config: TableCellEditOptions<T>) {
    this._config = config;
  }

  public isEditing(row: T, column: TableColumn<T>): boolean {
    const editing = this.editing();

    return editing !== null && editing.field === column.field && editing.key === this._config.key(row);
  }

  /** Opens the editor on a cell and returns the init event with the value the cell has now. An edit still open is dropped without an event. */
  public begin(row: T, rowIndex: number, column: TableColumn<T>): TableCellEditEvent<T> {
    const field = column.field;

    this._snapshot = getFieldValue(row, field);
    this._context = { row, rowIndex, field };
    this.editing.set({ key: this._config.key(row), field });

    return { row, rowIndex, field, value: this._snapshot };
  }

  /** Closes the editor and keeps what the template wrote into the row. Returns the event with the value now in the row, `null` without an edit. */
  public complete(): TableCellEditEvent<T> | null {
    const context = this._close();

    return context === null ? null : { ...context, value: getFieldValue(context.row, context.field) };
  }

  /** Closes the editor and writes the value from before the edit back into the row. Returns the event with that value, `null` without an edit. */
  public cancel(): TableCellEditEvent<T> | null {
    const context = this._close();

    if (context === null)
      return null;

    setFieldValue(context.row, context.field, this._snapshot);

    return { ...context, value: this._snapshot };
  }

  private _close(): EditContext<T> | null {
    const context = this._context;

    this.editing.set(null);
    this._context = null;

    return context;
  }
}
