import { TemplateRef } from "@angular/core";

/** Sort direction: 1 ascending, -1 descending, 0 unsorted. */
export type TableSortOrder = 1 | -1 | 0;

export type TableSortMode = "single" | "multiple";

export type TableSelectionMode = "single" | "multiple" | null;

export type TableResponsiveLayout = "scroll" | "stack";

export type TablePaginatorPosition = "top" | "bottom" | "both";

export type TableStateStorage = "session" | "local";

export type TableEditMode = "cell" | null;

/** Which rows the header checkbox toggles: the current page or every filtered row. */
export type TableSelectAllMode = "page" | "all";

export type TableFilterMatchMode =
  "contains" | "startsWith" | "endsWith" | "equals" | "notEquals" | "lt" | "lte" | "gt" | "gte" | "in" | "dateIs" | "dateBefore" | "dateAfter";

export type TableFilterType = "text" | "numeric" | "date" | "boolean";

/**
 * Field of a row: the keys of `T` are offered for autocompletion, any other string (nested paths such as
 * "stats.winRate") is still accepted.
 */
export type TableField<T> = (keyof T & string) | (string & Record<never, never>);

/** Per-column filter configuration (the object form of `TableColumn.filter`). */
export interface TableColumnFilter {
  matchMode?: TableFilterMatchMode;
  placeholder?: string;
  type?: TableFilterType;
}

export interface TableFilterMeta {
  value: unknown;
  matchMode: TableFilterMatchMode;
}

export const TABLE_GLOBAL_FILTER_KEY = "global";

/** Active filters keyed by field; the reserved key "global" holds the global filter (matched against `globalFilterFields`). */
export type TableFilters = Record<string, TableFilterMeta>;

export interface TableSortMeta {
  field: string;
  order: TableSortOrder;
}

/**
 * Type of the value `F` points at in a row of type `T`, dotted paths included. A path through an optional property can
 * end in `undefined`, and a field `T` does not know is `unknown`.
 */
export type TableFieldValue<T, F extends string> = string extends F
  ? unknown
  : F extends keyof T
    ? T[F]
    : F extends `${infer K}.${infer Rest}`
      ? K extends keyof T
        ? TableFieldValue<NonNullable<T[K]>, Rest> | (T[K] extends NonNullable<T[K]> ? never : undefined)
        : unknown
      : unknown;

/** Template context of a cell (`cubeTableCell` templates and `TableColumn.cellTemplate`). `F` is the column's field. */
export interface TableCellContext<T, F extends string = string> {
  /**
   * Value of the cell (`row[column.field]`, nested paths resolved). A `cubeTableCell` template with `cubeTableCellOf`
   * knows its field and gets the type of that value, a `TableColumn.cellTemplate` only has a string and gets `unknown`.
   */
  $implicit: TableFieldValue<T, F>;
  row: T;
  rowIndex: number;
  column: TableColumn<T>;
}

export interface TableHeaderContext<T> {
  $implicit: TableColumn<T>;
  column: TableColumn<T>;
  sorted: boolean;
  sortOrder: TableSortOrder;
}

/** Template context of a row-level template (expansion, row toggler). */
export interface TableRowContext<T> {
  $implicit: T;
  row: T;
  rowIndex: number;
  expanded: boolean;
}

export interface TableEditorContext<T, F extends string = string> {
  /** Current value of the cell (see `TableCellContext.$implicit`). */
  $implicit: TableFieldValue<T, F>;
  row: T;
  rowIndex: number;
  column: TableColumn<T>;
  field: string;
}

export interface TableFooterContext<T> {
  /** Visible columns in display order. */
  $implicit: TableColumn<T>[];
  columns: TableColumn<T>[];
  /** Number of rendered columns including the checkbox/toggler columns (for colspan). */
  columnCount: number;
}

export interface TableColumn<T> {
  /** Property of the row; nested paths ("stats.winRate") are resolved by `getFieldValue`. */
  field: TableField<T>;
  header: string;
  sortable?: boolean;
  /** `true` enables a "contains" text filter; a match mode or a config object customises it. */
  filter?: boolean | TableFilterMatchMode | TableColumnFilter;
  width?: string;
  /** Lower bound of a resize; any CSS length ("120px", "10rem", "20%"). */
  minWidth?: string;
  align?: "left" | "center" | "right";
  frozen?: "left" | "right";
  hidden?: boolean;
  cellTemplate?: TemplateRef<TableCellContext<T>>;
  headerTemplate?: TemplateRef<TableHeaderContext<T>>;
  /** Formats the cell value without a template; also used by text filters and by the CSV export (unless `exportFormatter` is set). */
  format?: (value: unknown, row: T) => string;
  /** Formats the cell for the CSV export only (falls back to `format`, then to the displayed text). */
  exportFormatter?: (value: unknown, row: T) => string;
  sortFn?: (a: T, b: T) => number;
  /** Set to false to keep this column out of `editMode="cell"`. */
  editable?: boolean;
}

export type TableDataKey<T> = (keyof T & string) | ((row: T) => string | number);

/** Selection model: a single row (or null) in single mode, an array in multiple mode. */
export type TableSelection<T> = T | T[] | null;

export interface TableLazyLoadEvent {
  first: number;
  rows: number;
  sortField: string | null;
  sortOrder: TableSortOrder;
  multiSortMeta: TableSortMeta[];
  /** Active filters including the "global" entry. */
  filters: TableFilters;
  /** Value of the global filter (`filters.global.value`), null when empty. */
  globalFilter: string | null;
}

export interface TableSortEvent {
  sortField: string | null;
  sortOrder: TableSortOrder;
  multiSortMeta: TableSortMeta[];
}

export interface TableRowSelectEvent<T> {
  row: T;
  rowIndex: number;
  /** "row" for a click/keyboard on the row, "checkbox" for the selection column. */
  type: "row" | "checkbox";
}

export interface TableRowExpandEvent<T> {
  row: T;
  rowIndex: number;
}

export interface TableHeaderCheckboxToggleEvent {
  checked: boolean;
}

export interface TableColumnResizeEvent<T> {
  column: TableColumn<T>;
  width: number;
  delta: number;
}

export interface TableColumnReorderEvent<T> {
  dragIndex: number;
  dropIndex: number;
  columns: TableColumn<T>[];
}

export interface TableCellEditEvent<T> {
  row: T;
  rowIndex: number;
  field: string;
  /** Value of the cell after the edit (read from the row). */
  value: unknown;
}

export interface TableExportOptions {
  selectionOnly?: boolean;
  /** File name without extension. */
  filename?: string;
  delimiter?: string;
}

/** Serialized table state (persisted through `stateKey`, reported by `stateSave` / `stateRestore`). */
export interface TableState<T extends object = object> {
  first?: number;
  rows?: number;
  sortField?: string | null;
  sortOrder?: TableSortOrder;
  multiSortMeta?: TableSortMeta[];
  /** Active filters including the "global" entry. */
  filters?: TableFilters;
  columnWidths?: Record<string, number>;
  columnOrder?: string[];
  /** Only persisted when `dataKey` is set (rows are matched by key after a reload). */
  selection?: TableSelection<T>;
  /** Only persisted when `dataKey` is set. */
  expandedRowKeys?: Record<string, boolean>;
}

/** Built-in texts of the table. `{column}` stands for the column header, `{index}` for the 1-based row index. */
export interface TableAriaLabels {
  selectAll: string;
  selectRow: string;
  expandColumn: string;
  expandRow: string;
  collapseRow: string;
  filter: string;
  /** First option of a boolean filter when the column filter has no `placeholder`. */
  filterAll: string;
  filterTrue: string;
  filterFalse: string;
  resizeColumn: string;
  loading: string;
}

export interface TableEmptyContext {
  /** True when a filter is active, whether or not it is what emptied the table. */
  $implicit: boolean;
  filtered: boolean;
  /** Number of rendered columns (for colspan). */
  columnCount: number;
}

export interface TableColumnView<T> {
  column: TableColumn<T>;
  editable: boolean;
  cellTemplate: TemplateRef<TableCellContext<T>> | undefined;
  editorTemplate: TemplateRef<TableEditorContext<T>> | undefined;
}

export interface EditingCell {
  key: string;
  field: string;
}

export interface ResizeSession<T> {
  column: TableColumn<T>;
  startX: number;
  startWidth: number;
  minWidth: number;
  currentWidth: number;
}
