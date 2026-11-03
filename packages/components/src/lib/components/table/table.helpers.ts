import { parseIsoDate } from "../date-picker/date-picker.helpers";
import {
  TABLE_GLOBAL_FILTER_KEY,
  TableColumn,
  TableColumnFilter,
  TableDataKey,
  TableFilterMatchMode,
  TableFilterType,
  TableFilters,
  TableSelection,
  TableSortMeta,
  TableSortOrder,
  TableState,
} from "./table.types";

export const DEFAULT_FILTER_MATCH_MODES: Readonly<Record<TableFilterType, TableFilterMatchMode>> = {
  text: "contains",
  numeric: "equals",
  date: "dateIs",
  boolean: "equals",
};

const TEXT_MATCH_MODES: ReadonlySet<TableFilterMatchMode> = new Set<TableFilterMatchMode>(["contains", "startsWith", "endsWith"]);
/** Shared because `localeCompare` with options builds a collator per call, which dominates sorting long string columns. */
const TEXT_COLLATOR = new Intl.Collator(undefined, { numeric: true, sensitivity: "base" });
const FILTER_MATCH_MODES: ReadonlySet<unknown> = new Set<TableFilterMatchMode>([
  "contains",
  "startsWith",
  "endsWith",
  "equals",
  "notEquals",
  "lt",
  "lte",
  "gt",
  "gte",
  "in",
  "dateIs",
  "dateBefore",
  "dateAfter",
]);
const FORMULA_START = /^[=+\-@\t\r]/;
const PLAIN_NUMBER = /^[+-]?\d+([.,]\d+)*%?$/;

/** Normalises the `filter` shorthand of a column (`true`, a match mode or a config object) into a config object. */
export function resolveColumnFilter<T extends object>(column: TableColumn<T> | undefined): TableColumnFilter {
  const filter = column?.filter;

  if (!filter || filter === true)
    return {};

  if (typeof filter === "string")
    return { matchMode: filter };

  return filter;
}

/** Match mode of a column filter: the configured one, else the default of its type ("contains" without a column). */
export function columnMatchMode<T extends object>(column: TableColumn<T> | undefined): TableFilterMatchMode {
  const config = resolveColumnFilter(column);

  return config.matchMode ?? DEFAULT_FILTER_MATCH_MODES[config.type ?? "text"];
}

/** Resolves a (possibly nested, dot separated) field of a row: `getFieldValue({ a: { b: 1 } }, "a.b")` → 1. */
export function getFieldValue<T extends object>(row: T, field: string): unknown {
  if (field in row)
    return (row as Record<string, unknown>)[field];

  let current: unknown = row;

  for (const part of field.split(".")) {
    if (current === null || current === undefined || typeof current !== "object")
      return undefined;

    current = (current as Record<string, unknown>)[part];
  }

  return current;
}

export function setFieldValue<T extends object>(row: T, field: string, value: unknown): void {
  if (field in row) {
    (row as Record<string, unknown>)[field] = value;

    return;
  }

  const parts = field.split(".");
  let current: Record<string, unknown> = row as Record<string, unknown>;

  for (let i = 0; i < parts.length - 1; i++) {
    const next = current[parts[i]];

    if (next === null || typeof next !== "object") {
      current[parts[i]] = {};
    }

    current = current[parts[i]] as Record<string, unknown>;
  }

  current[parts[parts.length - 1]] = value;
}

/** Falls back to the row object itself without a key or when the key field of the row is empty, so such rows never share a key. */
export function getRowKey<T extends object>(row: T, dataKey: TableDataKey<T> | null): string | number | T {
  if (dataKey === null)
    return row;

  if (typeof dataKey === "function")
    return dataKey(row);

  const value = getFieldValue(row, dataKey);

  if (value === null || value === undefined)
    return row;

  return typeof value === "number" ? value : String(value);
}

export function formatCellValue(value: unknown): string {
  if (value === null || value === undefined)
    return "";

  if (value instanceof Date)
    return value.toLocaleDateString();

  return String(value);
}

/** Displayed text of a cell: `column.format` when present, otherwise `formatCellValue`. Used for display, text filters and CSV. */
export function cellText<T extends object>(row: T, column: TableColumn<T>): string {
  const value = getFieldValue(row, column.field);

  return column.format ? column.format(value, row) : formatCellValue(value);
}

/** Turns a row key into a string usable as an element id (`A-Za-z0-9_-` kept, everything else hex escaped). */
export function toSafeId(key: string | number): string {
  return String(key).replace(/[^A-Za-z0-9_-]/g, (char) => `_${char.charCodeAt(0).toString(16)}_`);
}

/** Every cell in the column of `cell`, from the header to the body. Cells spanning several columns, such as an expansion row, belong to none. */
export function columnCells(cell: HTMLElement): HTMLElement[] {
  const table = cell.closest("table");
  const row = cell.parentElement;

  if (!(cell instanceof HTMLTableCellElement) || !(row instanceof HTMLTableRowElement) || table === null)
    return [cell];

  const position = columnPosition(row, cell);

  return Array.from(table.rows)
    .map((candidate) => Array.from(candidate.cells).find((other) => other.colSpan === 1 && columnPosition(candidate, other) === position))
    .filter((other): other is HTMLTableCellElement => other !== undefined);
}

function columnPosition(row: HTMLTableRowElement, cell: HTMLTableCellElement): number {
  let position = 0;

  for (const other of Array.from(row.cells)) {
    if (other === cell)
      return position;

    position += other.colSpan;
  }

  return -1;
}

/**
 * Pixel value of a CSS length ("120px", "10rem", "20%"): pixel lengths are parsed, everything else is measured
 * by applying it to a probe element inside `context`. Returns null when it cannot be resolved.
 */
export function resolveCssLength(value: string | undefined, context: HTMLElement): number | null {
  if (value === undefined || value.trim() === "")
    return null;

  const pixels = /^\s*(-?\d*\.?\d+)px\s*$/.exec(value);

  if (pixels !== null)
    return Number.parseFloat(pixels[1]);

  if (typeof document === "undefined")
    return null;

  const probe = document.createElement("div");

  probe.style.position = "absolute";
  probe.style.visibility = "hidden";
  probe.style.pointerEvents = "none";
  probe.style.width = value;
  context.appendChild(probe);
  const width = probe.getBoundingClientRect().width;

  probe.remove();

  return Number.isFinite(width) && width > 0 ? width : null;
}

/** Generic value comparison for sorting: numbers/dates numerically, strings by locale ignoring case and accents, null/undefined last. */
export function compareValues(a: unknown, b: unknown): number {
  const aEmpty = a === null || a === undefined || a === "";
  const bEmpty = b === null || b === undefined || b === "";

  if (aEmpty && bEmpty)
    return 0;

  if (aEmpty)
    return 1;

  if (bEmpty)
    return -1;

  if (a instanceof Date && b instanceof Date)
    return a.getTime() - b.getTime();

  if (typeof a === "number" && typeof b === "number")
    return a - b;

  if (typeof a === "boolean" && typeof b === "boolean")
    return Number(a) - Number(b);

  return TEXT_COLLATOR.compare(String(a), String(b));
}

/** Sorts a copy of `rows` by one or more sort metas (stable). Columns provide `sortFn` overrides. */
export function sortRows<T extends object>(rows: readonly T[], sortMeta: readonly TableSortMeta[], columns: readonly TableColumn<T>[] = []): T[] {
  const active = sortMeta.filter((meta) => meta.order !== 0);

  if (active.length === 0)
    return [...rows];

  const comparators = active.map((meta) => {
    const column = columns.find((col) => col.field === meta.field);
    const compare = column?.sortFn ? column.sortFn : (a: T, b: T): number => compareValues(getFieldValue(a, meta.field), getFieldValue(b, meta.field));

    return (a: T, b: T): number => compare(a, b) * meta.order;
  });

  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => {
      for (const comparator of comparators) {
        const result = comparator(a.row, b.row);

        if (result !== 0)
          return result;
      }

      return a.index - b.index;
    })
    .map((entry) => entry.row);
}

/** Lower-cased, trimmed text of a value; dates use the same text as the cell (`formatCellValue`). */
function normalizeString(value: unknown): string {
  return formatCellValue(value).toLowerCase().trim();
}

function toNumber(value: unknown): number | null {
  if (typeof value === "number")
    return value;

  if (value instanceof Date)
    return value.getTime();

  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);

    return Number.isNaN(parsed) ? null : parsed;
  }

  return null;
}

function toDate(value: unknown): Date | null {
  if (value instanceof Date)
    return Number.isNaN(value.getTime()) ? null : value;

  if (typeof value === "string")
    return parseIsoDate(value);

  if (typeof value === "number") {
    const date = new Date(value);

    return Number.isNaN(date.getTime()) ? null : date;
  }

  return null;
}

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function isEmptyFilterValue(value: unknown): boolean {
  return value === null || value === undefined || value === "" || (Array.isArray(value) && value.length === 0);
}

/** Tests a single cell value against a filter value with the given match mode. Empty filter values match everything. */
export function matchesFilter(value: unknown, filterValue: unknown, matchMode: TableFilterMatchMode): boolean {
  if (isEmptyFilterValue(filterValue))
    return true;

  switch (matchMode) {
    case "contains":
      return normalizeString(value).includes(normalizeString(filterValue));
    case "startsWith":
      return normalizeString(value).startsWith(normalizeString(filterValue));
    case "endsWith":
      return normalizeString(value).endsWith(normalizeString(filterValue));
    case "equals": {
      if (typeof value === "boolean" || typeof filterValue === "boolean")
        return String(value) === String(filterValue);

      const a = toNumber(value);
      const b = toNumber(filterValue);

      if (a !== null && b !== null)
        return a === b;

      return normalizeString(value) === normalizeString(filterValue);
    }
    case "notEquals":
      return !matchesFilter(value, filterValue, "equals");
    case "lt":
    case "lte":
    case "gt":
    case "gte": {
      const a = toNumber(value);
      const b = toNumber(filterValue);

      if (a === null || b === null)
        return false;

      if (matchMode === "lt")
        return a < b;

      if (matchMode === "lte")
        return a <= b;

      if (matchMode === "gt")
        return a > b;

      return a >= b;
    }
    case "in": {
      const candidates = Array.isArray(filterValue) ? filterValue : [filterValue];

      return candidates.some((candidate) => matchesFilter(value, candidate, "equals"));
    }
    case "dateIs":
    case "dateBefore":
    case "dateAfter": {
      const a = toDate(value);
      const b = toDate(filterValue);

      if (a === null || b === null)
        return false;

      if (matchMode === "dateIs")
        return sameDay(a, b);

      if (matchMode === "dateBefore")
        return a.getTime() < b.getTime();

      return a.getTime() > b.getTime();
    }
  }
}

/** Value a text filter compares against: the formatted cell text when the column has a `format`, the raw value otherwise. */
function filterableValue<T extends object>(row: T, field: string, matchMode: TableFilterMatchMode, columns: readonly TableColumn<T>[]): unknown {
  const column = TEXT_MATCH_MODES.has(matchMode) ? columns.find((candidate) => candidate.field === field) : undefined;

  return column?.format ? cellText(row, column) : getFieldValue(row, field);
}

export function matchesGlobalFilter<T extends object>(
  row: T,
  fields: readonly string[],
  query: unknown,
  matchMode: TableFilterMatchMode = "contains",
  columns: readonly TableColumn<T>[] = [],
): boolean {
  if (isEmptyFilterValue(query))
    return true;

  return fields.some((field) => matchesFilter(filterableValue(row, field, matchMode, columns), query, matchMode));
}

/**
 * Filters rows by the column filters (all must match) and the "global" entry of `filters`, which is matched against
 * `globalFilterFields` (every column field when `columns` are given and no fields are passed).
 */
export function filterRows<T extends object>(
  rows: readonly T[],
  filters: TableFilters,
  globalFilterFields: readonly string[] = [],
  columns: readonly TableColumn<T>[] = [],
): T[] {
  const active = Object.entries(compactFilters(filters)).filter(([field]) => field !== TABLE_GLOBAL_FILTER_KEY);
  const global = compactFilters(filters)[TABLE_GLOBAL_FILTER_KEY];
  const fields = globalFilterFields.length > 0 ? globalFilterFields : columns.map((column) => column.field);
  const hasGlobal = global !== undefined && fields.length > 0;

  if (active.length === 0 && !hasGlobal)
    return [...rows];

  return rows.filter((row) => {
    for (const [field, meta] of active) {
      if (!matchesFilter(filterableValue(row, field, meta.matchMode, columns), meta.value, meta.matchMode))
        return false;
    }

    return !hasGlobal || matchesGlobalFilter(row, fields, global.value, global.matchMode, columns);
  });
}

/** Removes filters without a value so consumers only see active filters. */
export function compactFilters(filters: TableFilters): TableFilters {
  const result: TableFilters = {};

  for (const [field, meta] of Object.entries(filters)) {
    if (meta !== undefined && !isEmptyFilterValue(meta.value))
      result[field] = meta;
  }

  return result;
}

/**
 * Escapes a value for a CSV cell (RFC 4180 quoting). Non-string values are rendered like the cell text. Text that a spreadsheet would run
 * as a formula gets a leading `'`, plain numbers such as `-5` stay as they are.
 */
export function csvCell(value: unknown, delimiter: string): string {
  const raw = typeof value === "string" ? value : formatCellValue(value);
  const text = FORMULA_START.test(raw) && !PLAIN_NUMBER.test(raw) ? `'${raw}` : raw;

  return /["\r\n]/.test(text) || text.includes(delimiter) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** Builds a CSV document (header + rows) from visible columns; cells use `exportFormatter`, else the displayed cell text. */
export function toCSV<T extends object>(rows: readonly T[], columns: readonly TableColumn<T>[], delimiter = ","): string {
  const visible = columns.filter((column) => !column.hidden);
  const header = visible.map((column) => csvCell(column.header, delimiter)).join(delimiter);
  const body = rows.map((row) =>
    visible
      .map((column) => csvCell(column.exportFormatter ? column.exportFormatter(getFieldValue(row, column.field), row) : cellText(row, column), delimiter))
      .join(delimiter),
  );

  return [header, ...body].join("\r\n");
}

/**
 * Keeps the parts of saved state that have the expected shape and drops the rest, so an entry written by an older version or edited by hand
 * cannot break sorting or filtering. `null` for anything that is no object.
 */
export function sanitizeTableState<T extends object>(raw: unknown): TableState<T> | null {
  if (!isRecord(raw))
    return null;

  const state: TableState<T> = {};
  const { first, rows, sortField, sortOrder, multiSortMeta, filters, columnWidths, columnOrder, selection, expandedRowKeys } = raw;

  if (isCount(first))
    state.first = first;

  if (isCount(rows) && rows > 0)
    state.rows = rows;

  if (sortField === null || typeof sortField === "string")
    state.sortField = sortField;

  if (isSortOrder(sortOrder))
    state.sortOrder = sortOrder;

  if (Array.isArray(multiSortMeta))
    state.multiSortMeta = multiSortMeta.filter(
      (meta): meta is TableSortMeta => isRecord(meta) && typeof meta["field"] === "string" && isSortOrder(meta["order"]),
    );

  if (isRecord(filters))
    state.filters = Object.fromEntries(Object.entries(filters).filter((entry): entry is [string, TableFilters[string]] => isFilterMeta(entry[1])));

  if (isRecord(columnWidths))
    state.columnWidths = Object.fromEntries(Object.entries(columnWidths).filter((entry): entry is [string, number] => isWidth(entry[1])));

  if (Array.isArray(columnOrder))
    state.columnOrder = columnOrder.filter((field): field is string => typeof field === "string");

  if (isSelection<T>(selection))
    state.selection = selection;

  if (isRecord(expandedRowKeys))
    state.expandedRowKeys = Object.fromEntries(Object.entries(expandedRowKeys).filter((entry): entry is [string, boolean] => entry[1] === true));

  return state;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isWidth(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function isSortOrder(value: unknown): value is TableSortOrder {
  return value === 1 || value === -1 || value === 0;
}

function isFilterMeta(value: unknown): value is TableFilters[string] {
  return isRecord(value) && "value" in value && FILTER_MATCH_MODES.has(value["matchMode"]);
}

function isRow<T extends object>(value: unknown): value is T {
  return isRecord(value);
}

function isSelection<T extends object>(value: unknown): value is TableSelection<T> {
  return value === null || isRow<T>(value) || (Array.isArray(value) && value.every((row) => isRow<T>(row)));
}
