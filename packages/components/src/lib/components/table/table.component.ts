import { NgTemplateOutlet } from "@angular/common";
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  TemplateRef,
  ViewEncapsulation,
  afterRenderEffect,
  computed,
  contentChild,
  contentChildren,
  inject,
  input,
  linkedSignal,
  model,
  output,
  signal,
  untracked,
  viewChildren,
} from "@angular/core";
import { PointerDragDirective } from "../../directives/pointer-drag/pointer-drag.directive";
import { CubeIconName } from "../../helpers/icons";
import { CubeSize } from "../../interfaces/cube-size";
import { LoggerService } from "../../services/logger.service";
import { CheckboxComponent } from "../checkbox/checkbox.component";
import { IconComponent } from "../icon/icon.component";
import { PaginatorComponent } from "../paginator/paginator.component";
import { PaginatorState } from "../paginator/paginator.types";
import {
  TableCaptionTemplateDirective,
  TableCellTemplateDirective,
  TableEditorTemplateDirective,
  TableEmptyTemplateDirective,
  TableExpansionTemplateDirective,
  TableFooterTemplateDirective,
  TableHeaderTemplateDirective,
  TableRowTogglerTemplateDirective,
  TableSummaryTemplateDirective,
} from "./table-templates.directive";
import {
  cellText,
  columnMatchMode,
  compactFilters,
  filterRows,
  getFieldValue,
  getRowKey,
  resolveColumnFilter,
  resolveCssLength,
  setFieldValue,
  sortRows,
  toCSV,
  toSafeId,
} from "./table.helpers";
import {
  EditingCell,
  ResizeSession,
  TABLE_GLOBAL_FILTER_KEY,
  TableCellContext,
  TableCellEditEvent,
  TableColumn,
  TableColumnFilter,
  TableColumnReorderEvent,
  TableColumnResizeEvent,
  TableDataKey,
  TableEditMode,
  TableEditorContext,
  TableEmptyContext,
  TableExportOptions,
  TableFilterMatchMode,
  TableFilters,
  TableFooterContext,
  TableHeaderCheckboxToggleEvent,
  TableHeaderContext,
  TableLazyLoadEvent,
  TablePaginatorPosition,
  TableResponsiveLayout,
  TableRowContext,
  TableRowExpandEvent,
  TableRowSelectEvent,
  TableSelectAllMode,
  TableSelection,
  TableSelectionMode,
  TableSortEvent,
  TableSortMeta,
  TableSortMode,
  TableSortOrder,
  TableState,
  TableStateStorage,
} from "./table.types";

/** Smallest width a column can be resized to when it has no `minWidth`. */
const FALLBACK_MIN_WIDTH = 40;
/** Pixels a keyboard resize moves per arrow press (Shift multiplies by 5). */
const KEYBOARD_RESIZE_STEP = 10;

let nextId = 0;

@Component({
  selector: "cube-table",
  imports: [NgTemplateOutlet, CheckboxComponent, IconComponent, PaginatorComponent, PointerDragDirective],
  templateUrl: "./table.component.html",
  styleUrl: "./table.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    "[class]": "hostClasses()",
    "[class.cube-table--striped]": "striped()",
    "[class.cube-table--gridlines]": "gridlines()",
    "[class.cube-table--hoverable]": "hoverable()",
    "[class.cube-table--scrollable]": "scrollHeight() !== null",
    "[class.cube-table--flex-scroll]": "scrollHeight() === 'flex'",
    "[class.cube-table--loading]": "loading()",
    "[class.cube-table--selectable]": "selectionMode() !== null",
    "[class.cube-table--stacked]": "stacked()",
    "[class.cube-table--resizing]": "resizing() !== null",
  },
})
export class TableComponent<T extends object> implements OnInit {
  private readonly _logger = inject(LoggerService).scoped("table");
  private readonly _destroyRef = inject(DestroyRef);

  /** Rows to show. Filtered, sorted and paged on the client, or rendered exactly as given with `lazy`. */
  public readonly value = input<T[]>([]);
  /** Column definitions in display order, see `TableColumn`. Hidden columns stay out of the table and the CSV export. */
  public readonly columns = input<TableColumn<T>[]>([]);
  /** Rows kept at the top of the body on every page. They are neither sorted, filtered nor paged, and their row index counts from 0. */
  public readonly frozenValue = input<T[]>([]);
  /**
   * Row identity for selection and expansion: a property name or a function returning a string or number. Needed for both to survive
   * copies of the rows and to be persisted. `null` identifies rows by object, which holds across sorting but not for a row replaced by a copy.
   */
  public readonly dataKey = input<TableDataKey<T> | null>(null);
  /** Covers the table with an overlay that shows a spinning `loadingIcon` and catches the pointer. */
  public readonly loading = input<boolean>(false);
  /** Icon that spins in the `loading` overlay. */
  public readonly loadingIcon = input<CubeIconName>("loader");
  /** Text of the single body row shown with nothing to render and no active filter. A `cubeTableEmpty` template replaces it. */
  public readonly emptyMessage = input<string>("No records found");
  /** Takes the place of `emptyMessage` while a filter is active and no row is left, even if `value` itself is empty. `cubeTableEmpty` overrides both. */
  public readonly emptyFilterMessage = input<string>("No records match the filters");
  /**
   * Accessible caption (`<caption>`), also shown in the header bar.
   * A `cubeTableCaption` template replaces it in the header bar only, next to the global filter.
   */
  public readonly caption = input<string>("");
  /** Accessible label on the `<table>`, for tables without a `caption`. Empty sets none. */
  public readonly ariaLabel = input<string>("");

  /**
   * What a header click sorts by: `single` one column through `sortField` and `sortOrder`, `multiple` several through `multiSortMeta`,
   * where Ctrl or Meta adds a column and a plain click starts over.
   */
  public readonly sortMode = input<TableSortMode>("single");
  /** Field the rows are sorted by in `single` mode, nested paths included. Only sorts with a `sortOrder` other than `0`. `null` keeps the order of `value`. */
  public readonly sortField = model<string | null>(null);
  /** Direction for `sortField`: `1` ascending, `-1` descending, `0` unsorted. */
  public readonly sortOrder = model<TableSortOrder>(0);
  /** Sort keys for `sortMode` `multiple`, highest priority first. Entries with `order` `0` are skipped. */
  public readonly multiSortMeta = model<TableSortMeta[]>([]);
  /** Direction of the first header click on an unsorted column: `1` ascending, `-1` descending. The next click flips it. */
  public readonly defaultSortOrder = input<1 | -1>(1);
  /** Removes the sort on the third header click instead of starting over with `defaultSortOrder`. */
  public readonly removableSort = input<boolean>(false);

  /** Fields the global filter (`filters.global`) is matched against; every column field when empty. */
  public readonly globalFilterFields = input<string[]>([]);
  /** Adds a search box to the header bar. Its text lands in `filters.global` as `contains` after `filterDelay`. */
  public readonly showGlobalFilter = input<boolean>(false);
  /** Placeholder and accessible label of the search box. Only used with `showGlobalFilter`. */
  public readonly globalFilterPlaceholder = input<string>("Search…");
  /**
   * Active filters by field as `{ value, matchMode }`; the reserved key `global` holds the global filter. Entries with an empty value are ignored.
   * A change from outside filters the rows, but neither returns to the first page nor emits `filtered` or `lazyLoad`.
   */
  public readonly filters = model<TableFilters>({});
  /** Debounce in ms between typing in a filter and applying it. `0` or less applies it at once. Boolean filters never wait. */
  public readonly filterDelay = input<number>(300);

  /** Adds a paginator and, unless `lazy` is set, renders only the rows of the current page. */
  public readonly paginator = input<boolean>(false);
  /** Rows on one page, only applied with `paginator`. Also sent in `lazyLoad`. */
  public readonly rows = model<number>(10);
  /** Zero-based index of the first row of the page. Filtering resets it to `0`, and the paginator pulls a value past the last page back to that page. */
  public readonly first = model<number>(0);
  /** Page sizes offered in a select in the paginator. `null` or an empty list shows no select. */
  public readonly rowsPerPageOptions = input<number[] | null>(null);
  /** Where the paginator sits: `top` above the table, `bottom` below it, `both` in each place. */
  public readonly paginatorPosition = input<TablePaginatorPosition>("bottom");
  /** Most page buttons shown at once, current page included. Below 1 shows one. */
  public readonly pageLinkSize = input<number>(5);
  /** Adds the text of `currentPageReportTemplate` to the paginator. */
  public readonly showCurrentPageReport = input<boolean>(false);
  /**
   * Text of the page report, only used with `showCurrentPageReport`. Tokens: `{first}`, `{last}`, `{totalRecords}`, `{currentPage}`, `{totalPages}`
   * and `{rows}`, each replaced at its first occurrence only.
   */
  public readonly currentPageReportTemplate = input<string>("{first} - {last} of {totalRecords}");
  /** Keeps the paginator visible with one page or none. `false` hides it until there is a second page. */
  public readonly alwaysShowPaginator = input<boolean>(true);

  /** Renders `value` as is and leaves sorting, filtering and paging to the server: each such change only goes out through `lazyLoad`. */
  public readonly lazy = input<boolean>(false);
  /** Emits `lazyLoad` once on init, after saved state was restored. Only used with `lazy`. */
  public readonly lazyLoadOnInit = input<boolean>(true);
  /** Records on the server, for the paginator and `aria-rowcount`. Only used with `lazy`, where `null` counts `value` instead. */
  public readonly totalRecords = input<number | null>(null);

  /**
   * What a click, Space or Enter on a row does: `single` keeps one selected row and unselects it on a second click, `multiple` toggles each row
   * and Shift adds a range. `null` turns selection off and takes the rows out of the tab order.
   */
  public readonly selectionMode = input<TableSelectionMode>(null);
  /** Selected row or `null` with `selectionMode` `single`, list of rows with `multiple`. Rows are matched through `dataKey`. */
  public readonly selection = model<TableSelection<T>>(null);
  /**
   * Makes a plain click in `multiple` mode select only that row, while Ctrl or Meta toggles a row and Shift replaces the selection with a range.
   * Without it every click toggles a row and Shift adds the range to the selection.
   */
  public readonly metaKeySelection = input<boolean>(false);
  /** Adds a leading column of row checkboxes with a select-all checkbox in its header. Only used with `selectionMode` set to `multiple`. */
  public readonly showCheckboxColumn = input<boolean>(false);
  /** Rows the header checkbox acts on: `page` the current page, `all` every row left after filtering. With `lazy` it is always the page. */
  public readonly selectAllMode = input<TableSelectAllMode>("page");
  /** Receives a row and returns `false` to keep it from being selected or unselected by the user. `null` allows every row. */
  public readonly rowSelectable = input<((row: T) => boolean) | null>(null);

  /**
   * Expanded rows as a map from row key to `true`. Keys are the `dataKey` values as strings. Without `dataKey` they are internal ids,
   * so writing this from outside needs a `dataKey`.
   */
  public readonly expandedRowKeys = model<Record<string, boolean>>({});
  /** Adds a column with a button that expands each row. Needs a `cubeTableExpansion` template, without one the column is not rendered. */
  public readonly showRowToggler = input<boolean>(false);

  /** Scale of the font size and the cell padding: `sm`, `md` or `lg`. */
  public readonly size = input<CubeSize>("md");
  /** Shades every second row. */
  public readonly striped = input<boolean>(false);
  /** Draws vertical lines between the columns. */
  public readonly gridlines = input<boolean>(false);
  /** Highlights the row under the pointer. */
  public readonly hoverable = input<boolean>(false);
  /** Scrolls the body under a sticky header: a CSS `max-height` such as `400px`, or `flex` to fill a flex parent. `null` lets the table grow with its rows. */
  public readonly scrollHeight = input<string | null>(null);
  /**
   * Adds a resize handle to each header cell: drag it, or press the arrow keys for 10px steps, 50px with Shift.
   * A column stops at its `minWidth`, or at 40px without one.
   */
  public readonly resizableColumns = input<boolean>(false);
  /** Makes the header cells draggable to reorder the columns. There is no keyboard way to do it. */
  public readonly reorderableColumns = input<boolean>(false);
  /** Layout on narrow screens: `scroll` keeps the columns and scrolls sideways, `stack` turns each row into label/value pairs up to `breakpoint`. */
  public readonly responsiveLayout = input<TableResponsiveLayout>("scroll");
  /** Largest viewport width, as a CSS length, at which `responsiveLayout` `stack` takes effect. */
  public readonly breakpoint = input<string>("768px");
  /**
   * Extra classes per row. Receives the row and its row index, which counts from `first` for paged rows and from 0 for frozen ones.
   * Returns one class name, several separated by spaces, a list of class names or `undefined` for none.
   */
  public readonly rowClass = input<((row: T, index: number) => string | string[] | undefined) | null>(null);
  /** CSS properties per row. Receives the row and its row index as in `rowClass`, returns a map such as `{ opacity: "0.7" }` or `undefined` for none. */
  public readonly rowStyle = input<((row: T, index: number) => Record<string, string> | undefined) | null>(null);

  /**
   * `cell` opens the `cubeTableEditor` template on a click on a cell, unless the column has `editable: false`. The template writes to the row itself.
   * Enter or focus leaving the cell ends the edit, Escape restores the old value. `null` turns editing off.
   */
  public readonly editMode = input<TableEditMode>(null);

  /**
   * Storage key for sort, filter, page and column state, plus selection and expansion with `dataKey`. The state is saved on every user change
   * and restored on init. `null` saves nothing.
   */
  public readonly stateKey = input<string | null>(null);
  /** Browser storage behind `stateKey`: `session` for `sessionStorage`, `local` for `localStorage`. */
  public readonly stateStorage = input<TableStateStorage>("session");

  /** Reports the sort state after a header click, `sort()`, `clearSort()` or `reset()`, not when the sort models change from outside. */
  public readonly sortChange = output<TableSortEvent>();
  /** Emits the filtered, sorted rows of all pages after a filter box or a filter method changed `filters`, not with `lazy` or a change from outside. */
  public readonly filtered = output<T[]>();
  /** Fires with the new page state after the paginator changed the page or the page size, not when `first` or `rows` change any other way. */
  public readonly pageChange = output<PaginatorState>();
  /**
   * Asks for data in `lazy` mode, carrying the sort, filter and paging state: on init with `lazyLoadOnInit`, then after a sort, filter or page change
   * by the user or a table method. Not when the models change from outside.
   */
  public readonly lazyLoad = output<TableLazyLoadEvent>();
  /**
   * Fires with the row, its index and the `type` `row` or `checkbox` after the user selected it. A Shift range fires once, for the clicked row.
   * The header checkbox and changes to `selection` from outside do not fire it.
   */
  public readonly rowSelect = output<TableRowSelectEvent<T>>();
  /**
   * Same payload as `rowSelect`, after the user unselected a row.
   * Rows dropped by the header checkbox, a Shift range or a plain click with `metaKeySelection` do not fire it.
   */
  public readonly rowUnselect = output<TableRowSelectEvent<T>>();
  /** Carries `{ checked }` after the user toggled the header checkbox. `selection` holds the resulting rows. */
  public readonly headerCheckboxToggle = output<TableHeaderCheckboxToggleEvent>();
  /** Emits the row and its index after a toggler or `toggleRow()` expanded it, not when `expandedRowKeys` changes from outside. */
  public readonly rowExpand = output<TableRowExpandEvent<T>>();
  /** Counterpart of `rowExpand`: same payload, fired after a toggler or `toggleRow()` collapsed the row. */
  public readonly rowCollapse = output<TableRowExpandEvent<T>>();
  /** Reports the column, its new width and the difference in px when a drag ends with a changed width, and on each arrow key on the handle. */
  public readonly columnResize = output<TableColumnResizeEvent<T>>();
  /** Fires after a drop with `dragIndex` and `dropIndex`, counted among the visible columns, and all `columns` in their new order, hidden ones last. */
  public readonly columnReorder = output<TableColumnReorderEvent<T>>();
  /** Signals that a click opened an editor, with the row, its index, the field and the current value. */
  public readonly cellEditInit = output<TableCellEditEvent<T>>();
  /** Emits the value now in the row after Enter, focus leaving the cell or a click on another editable cell ended the edit, also if nothing changed. */
  public readonly cellEditComplete = output<TableCellEditEvent<T>>();
  /** Fires after Escape with the value from before the edit, which is already back in the row. */
  public readonly cellEditCancel = output<TableCellEditEvent<T>>();
  /** Emits the state after each save under `stateKey`. Stays silent if the storage refused the write. */
  public readonly stateSave = output<TableState<T>>();
  /** Hands over the stored state on init, after it was applied. Stays silent without a `stateKey` or saved state. */
  public readonly stateRestore = output<TableState<T>>();

  protected readonly id = `cube-table-${nextId++}`;
  protected readonly hostClasses = computed(() => `cube-table cube-table--${this.size()}`);
  protected readonly appliedGlobalFilter = computed<string>(() => {
    const value = this.filters()[TABLE_GLOBAL_FILTER_KEY]?.value;

    return typeof value === "string" ? value : "";
  });
  /**
   * Text of the search box, reaches `filters.global` after `filterDelay`. Follows every change of the applied filter.
   * Clearing has to set it as well: text still waiting for the delay leaves the applied filter unchanged, so nothing would reset it.
   */
  protected readonly globalFilterText = linkedSignal<string>(() => this.appliedGlobalFilter());
  protected readonly stacked = signal<boolean>(false);
  protected readonly resizing = signal<ResizeSession<T> | null>(null);
  protected readonly editingCell = signal<EditingCell | null>(null);
  protected readonly dragColumnIndex = signal<number | null>(null);
  protected readonly dropColumnIndex = signal<number | null>(null);

  /** Columns in display order (after reordering), hidden ones removed. */
  protected readonly visibleColumns = computed<TableColumn<T>[]>(() => this._orderedColumns().filter((column) => !column.hidden));
  protected readonly hasCheckboxColumn = computed(() => this.selectionMode() === "multiple" && this.showCheckboxColumn());
  protected readonly hasTogglerColumn = computed(() => this.showRowToggler() && this.expansionTemplate() !== undefined);
  protected readonly columnCount = computed(() => this.visibleColumns().length + (this.hasCheckboxColumn() ? 1 : 0) + (this.hasTogglerColumn() ? 1 : 0));
  protected readonly hasFilterRow = computed(() => this.visibleColumns().some((column) => !!column.filter));
  protected readonly hasHeader = computed(() => this.visibleColumns().length > 0);
  protected readonly sortMeta = computed<TableSortMeta[]>(() => {
    if (this.sortMode() === "multiple")
      return this.multiSortMeta();

    const field = this.sortField();

    return field !== null && this.sortOrder() !== 0 ? [{ field, order: this.sortOrder() }] : [];
  });
  /** Rows after filtering and sorting (all of `value` in lazy mode). */
  protected readonly processedRows = computed<T[]>(() => {
    if (this.lazy())
      return this.value();

    const filtered = filterRows(this.value(), this.filters(), this.globalFilterFields(), this.columns());

    return sortRows(filtered, this.sortMeta(), this.columns());
  });
  protected readonly totalCount = computed<number>(() => (this.lazy() ? (this.totalRecords() ?? this.value().length) : this.processedRows().length));
  /** Rows of the current page (the data rows, without `frozenValue`). */
  protected readonly pageRows = computed<T[]>(() => {
    const rows = this.processedRows();

    if (!this.paginator() || this.lazy())
      return rows;

    const first = this.first();

    return rows.slice(first, first + this.rows());
  });
  protected readonly frozenCount = computed<number>(() => this.frozenValue().length);
  /** Rows rendered in the body: frozen rows first, then the page. */
  protected readonly renderedRows = computed<T[]>(() => (this.frozenCount() === 0 ? this.pageRows() : [...this.frozenValue(), ...this.pageRows()]));
  protected readonly isFiltered = computed(() => Object.keys(compactFilters(this.filters())).length > 0);
  protected readonly emptyContext = computed<TableEmptyContext>(() => ({
    $implicit: this.isFiltered(),
    filtered: this.isFiltered(),
    columnCount: this.columnCount(),
  }));
  protected readonly emptyText = computed<string>(() => (this.isFiltered() ? this.emptyFilterMessage() : this.emptyMessage()));
  protected readonly footerContext = computed<TableFooterContext<T>>(() => ({
    $implicit: this.visibleColumns(),
    columns: this.visibleColumns(),
    columnCount: this.columnCount(),
  }));
  protected readonly showTopPaginator = computed(() => this.paginator() && this.paginatorPosition() !== "bottom");
  protected readonly showBottomPaginator = computed(() => this.paginator() && this.paginatorPosition() !== "top");
  protected readonly selectedKeys = computed<Set<string | number | T>>(() => {
    const selection = this.selection();
    const rows = selection === null ? [] : Array.isArray(selection) ? selection : [selection];

    return new Set(rows.map((row) => this.rowKey(row)));
  });
  /** Rows the header checkbox acts on. */
  protected readonly selectAllCandidates = computed<T[]>(() => {
    const all = this.selectAllMode() === "all" && !this.lazy();

    return (all ? this.processedRows() : this.pageRows()).filter((row) => this.isRowSelectable(row));
  });
  protected readonly allSelected = computed(() => {
    const candidates = this.selectAllCandidates();
    const keys = this.selectedKeys();

    return candidates.length > 0 && candidates.every((row) => keys.has(this.rowKey(row)));
  });
  protected readonly someSelected = computed(() => {
    const keys = this.selectedKeys();

    return this.selectAllCandidates().some((row) => keys.has(this.rowKey(row)));
  });
  protected readonly frozenOffsets = signal<Record<string, number>>({});
  protected readonly columnWidths = signal<Record<string, number>>({});
  /** One style object per visible column, shared by all its cells, so `[style]` skips them until a column, width or offset changes. */
  protected readonly columnStyles = computed<Map<TableColumn<T>, Record<string, string>>>(
    () => new Map(this.visibleColumns().map((column) => [column, this._columnStyle(column)])),
  );

  protected readonly cellTemplates = computed<Map<string, TemplateRef<TableCellContext<T>>>>(
    () => new Map(this._cellTemplateDirectives().map((directive) => [directive.field(), directive.template])),
  );
  protected readonly headerTemplates = computed<Map<string, TemplateRef<TableHeaderContext<T>>>>(
    () => new Map(this._headerTemplateDirectives().map((directive) => [directive.field(), directive.template])),
  );
  protected readonly editorTemplates = computed<Map<string, TemplateRef<TableEditorContext<T>>>>(
    () => new Map(this._editorTemplateDirectives().map((directive) => [directive.field(), directive.template])),
  );
  protected readonly expansionTemplate = computed<TemplateRef<TableRowContext<T>> | undefined>(() => this._expansionTemplateDirective()?.template);
  protected readonly rowTogglerTemplate = computed<TemplateRef<TableRowContext<T>> | undefined>(() => this._rowTogglerTemplateDirective()?.template);
  protected readonly emptyTemplate = computed<TemplateRef<TableEmptyContext> | undefined>(() => this._emptyTemplateDirective()?.template);
  protected readonly captionTemplate = computed<TemplateRef<void> | undefined>(() => this._captionTemplateDirective()?.template);
  protected readonly summaryTemplate = computed<TemplateRef<void> | undefined>(() => this._summaryTemplateDirective()?.template);
  protected readonly footerTemplate = computed<TemplateRef<TableFooterContext<T>> | undefined>(() => this._footerTemplateDirective()?.template);
  private readonly _cellTemplateDirectives = contentChildren<TableCellTemplateDirective<T>>(TableCellTemplateDirective);
  private readonly _headerTemplateDirectives = contentChildren<TableHeaderTemplateDirective<T>>(TableHeaderTemplateDirective);
  private readonly _editorTemplateDirectives = contentChildren<TableEditorTemplateDirective<T>>(TableEditorTemplateDirective);
  private readonly _expansionTemplateDirective = contentChild<TableExpansionTemplateDirective<T>>(TableExpansionTemplateDirective);
  private readonly _rowTogglerTemplateDirective = contentChild<TableRowTogglerTemplateDirective<T>>(TableRowTogglerTemplateDirective);
  private readonly _emptyTemplateDirective = contentChild(TableEmptyTemplateDirective);
  private readonly _captionTemplateDirective = contentChild(TableCaptionTemplateDirective);
  private readonly _summaryTemplateDirective = contentChild(TableSummaryTemplateDirective);
  private readonly _footerTemplateDirective = contentChild<TableFooterTemplateDirective<T>>(TableFooterTemplateDirective);
  private readonly _rowElements = viewChildren<ElementRef<HTMLTableRowElement>>("rowEl");
  private readonly _headerCells = viewChildren<ElementRef<HTMLTableCellElement>>("headerCell");

  private readonly _columnOrder = signal<string[] | null>(null);
  private readonly _orderedColumns = computed<TableColumn<T>[]>(() => {
    const columns = this.columns();
    const order = this._columnOrder();

    if (order === null)
      return columns;

    const index = (column: TableColumn<T>): number => {
      const position = order.indexOf(column.field);

      return position === -1 ? order.length : position;
    };

    return [...columns].sort((a, b) => index(a) - index(b));
  });
  private readonly _filterTimers = new Map<string, ReturnType<typeof setTimeout>>();
  /** Identity of rows without a `dataKey`: a stable id per row object (survives sorting and prepending). */
  private readonly _rowIds = new WeakMap<T, number>();
  private _nextRowId = 0;
  private _editSnapshot: unknown = undefined;
  private _editContext: { row: T; rowIndex: number; column: TableColumn<T> } | null = null;
  private _anchorKey: string | number | T | null = null;

  constructor() {
    // Responsive "stack" layout: media queries cannot read the breakpoint input, so a MediaQueryList toggles the host
    // class (the layout itself is pure CSS under `.cube-table--stacked`). The listener is removed on change/destroy.
    afterRenderEffect((onCleanup) => {
      const layout = this.responsiveLayout();
      const breakpoint = this.breakpoint();

      if (layout !== "stack" || typeof window === "undefined" || typeof window.matchMedia !== "function") {
        this.stacked.set(false);

        return;
      }

      const query = window.matchMedia(`(max-width: ${breakpoint})`);

      const update = (): void => this.stacked.set(query.matches);

      update();
      query.addEventListener("change", update);
      onCleanup(() => query.removeEventListener("change", update));
    });

    // Sticky offsets of frozen columns follow the rendered header widths, which change without a signal when rows arrive or a column is dragged wider.
    afterRenderEffect({
      read: (onCleanup) => {
        const cells = this._headerCells();
        const columns = this.visibleColumns();

        this._measureFrozenOffsets(cells, columns);

        if (typeof ResizeObserver !== "function" || !columns.some((column) => column.frozen))
          return;

        const observer = new ResizeObserver(() => this._measureFrozenOffsets(cells, columns));

        for (const cell of cells)
          observer.observe(cell.nativeElement);

        onCleanup(() => observer.disconnect());
      },
    });

    this._destroyRef.onDestroy(() => this._clearFilterTimers());
  }

  public ngOnInit(): void {
    this._restoreState();

    if (this.lazy() && this.lazyLoadOnInit())
      this.lazyLoad.emit(this.createLazyLoadEvent());
  }

  public isRowExpanded(row: T): boolean {
    return !!this.expandedRowKeys()[this.expansionKey(row)];
  }

  public isSelected(row: T): boolean {
    return this.selectedKeys().has(this.rowKey(row));
  }

  /** Persists the current state under `stateKey` and emits `stateSave` if that worked. */
  public saveState(): void {
    const storage = this._storage();
    const key = this.stateKey();

    if (!storage || key === null)
      return;

    const state: TableState<T> = {
      first: this.first(),
      rows: this.rows(),
      sortField: this.sortField(),
      sortOrder: this.sortOrder(),
      multiSortMeta: this.multiSortMeta(),
      filters: compactFilters(this.filters()),
      columnWidths: this.columnWidths(),
      columnOrder: this._columnOrder() ?? undefined,
    };

    if (this.dataKey() !== null) {
      state.selection = this.selection();
      state.expandedRowKeys = this.expandedRowKeys();
    }

    try {
      storage.setItem(key, JSON.stringify(state));
    } catch {
      // Storage full or blocked: the table keeps working without persistence.
      this._logger.warn("State not saved", { stateKey: key });

      return;
    }

    this.stateSave.emit(state);
  }

  /** Sets the global filter (`filters.global`, applied after `filterDelay`, immediately when `immediate` is true). */
  public filterGlobal(value: string, immediate = false, matchMode: TableFilterMatchMode = "contains"): void {
    this.globalFilterText.set(value);
    this.filter(TABLE_GLOBAL_FILTER_KEY, value, matchMode, immediate);
  }

  /** Sets (or clears, with an empty value) the filter of one field. */
  public filter(field: string, value: unknown, matchMode?: TableFilterMatchMode, immediate = false): void {
    const mode = matchMode ?? this.filters()[field]?.matchMode ?? columnMatchMode(this.columns().find((column) => column.field === field));

    this._debounce(
      field,
      () => {
        const next: TableFilters = { ...this.filters() };

        if (value === null || value === undefined || value === "" || (Array.isArray(value) && value.length === 0)) {
          delete next[field];
        } else {
          next[field] = { value, matchMode: mode };
        }

        this.filters.set(next);
        this._afterFilterChange();
      },
      immediate,
    );
  }

  /** Removes every filter (columns and global) and shows the first page. */
  public clearFilters(): void {
    this._clearFilterTimers();
    this.globalFilterText.set("");
    this.filters.set({});
    this._afterFilterChange();
  }

  /** Sorts by a field programmatically (single mode semantics). */
  public sort(field: string | null, order: TableSortOrder): void {
    if (this.sortMode() === "multiple") {
      this.multiSortMeta.set(field === null || order === 0 ? [] : [{ field, order }]);
    } else {
      this.sortField.set(order === 0 ? null : field);
      this.sortOrder.set(field === null ? 0 : order);
    }

    this._afterSortChange();
  }

  public clearSort(): void {
    this.sort(null, 0);
  }

  /** Resets sort, filters, page, selection, expansion, column layout and the persisted state. */
  public reset(): void {
    this._clearFilterTimers();
    this.sortField.set(null);
    this.sortOrder.set(0);
    this.multiSortMeta.set([]);
    this.filters.set({});
    this.globalFilterText.set("");
    this.first.set(0);
    this.selection.set(this.selectionMode() === "multiple" ? [] : null);
    this.expandedRowKeys.set({});
    this._anchorKey = null;
    this._columnOrder.set(null);
    this.columnWidths.set({});
    this.clearState();
    this.sortChange.emit({ sortField: null, sortOrder: 0, multiSortMeta: [] });

    if (this.lazy()) {
      this.lazyLoad.emit(this.createLazyLoadEvent());
    } else {
      this.filtered.emit(this.processedRows());
    }
  }

  /** Removes the persisted state under `stateKey` and leaves the table as it is. */
  public clearState(): void {
    const key = this.stateKey();

    if (key !== null)
      this._storage()?.removeItem(key);
  }

  /** Expands or collapses a row and emits `rowExpand` / `rowCollapse`. */
  public toggleRow(row: T, rowIndex = this.rowIndexOf(this.renderedRows().indexOf(row))): void {
    const key = this.expansionKey(row);
    const next = { ...this.expandedRowKeys() };
    const expanded = !!next[key];

    if (expanded) {
      delete next[key];
    } else {
      next[key] = true;
    }

    this.expandedRowKeys.set(next);
    this.saveState();
    (expanded ? this.rowCollapse : this.rowExpand).emit({ row, rowIndex });
  }

  /** Builds the CSV of the visible columns and triggers a download (when a document is available). Returns the CSV text. */
  public exportCSV(options: TableExportOptions = {}): string {
    const delimiter = options.delimiter ?? ",";
    const rows = options.selectionOnly ? this._selectionArray() : this.processedRows();
    const csv = toCSV(rows, this.visibleColumns(), delimiter);

    if (typeof document !== "undefined" && typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
      const blob = new Blob(["﻿", csv], { type: "text/csv;charset=utf-8;" });
      const link = document.createElement("a");

      link.href = URL.createObjectURL(blob);
      link.download = `${options.filename ?? "export"}.csv`;
      link.style.display = "none";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(link.href);
    }

    return csv;
  }

  public createLazyLoadEvent(): TableLazyLoadEvent {
    const global = this.appliedGlobalFilter();

    return {
      first: this.first(),
      rows: this.rows(),
      sortField: this.sortMode() === "multiple" ? null : this.sortField(),
      sortOrder: this.sortMode() === "multiple" ? 0 : this.sortOrder(),
      multiSortMeta: this.sortMode() === "multiple" ? this.multiSortMeta() : [],
      filters: compactFilters(this.filters()),
      globalFilter: global.trim() === "" ? null : global,
    };
  }

  protected rowKey(row: T): string | number | T {
    return getRowKey(row, this.dataKey());
  }

  /** String key of a row (`dataKey`, else a per-object id) used by `expandedRowKeys` and the cell editor. */
  protected expansionKey(row: T): string {
    const dataKey = this.dataKey();

    return dataKey === null ? String(this._rowId(row)) : String(getRowKey(row, dataKey));
  }

  /** Element id of the expansion row (safe for `id` / `aria-controls`). */
  protected expansionId(row: T): string {
    return `${this.id}-expansion-${toSafeId(this.expansionKey(row))}`;
  }

  protected isFrozenRow(index: number): boolean {
    return index < this.frozenCount();
  }

  /** Index of a rendered row in the data set (frozen rows count from 0, data rows from `first`). */
  protected rowIndexOf(index: number): number {
    const frozen = this.frozenCount();

    if (index < frozen)
      return index;

    const dataIndex = index - frozen;

    return this.paginator() || this.lazy() ? this.first() + dataIndex : dataIndex;
  }

  protected cellValue(row: T, column: TableColumn<T>): unknown {
    return getFieldValue(row, column.field);
  }

  protected cellText(row: T, column: TableColumn<T>): string {
    return cellText(row, column);
  }

  protected cellTemplate(column: TableColumn<T>): TemplateRef<TableCellContext<T>> | undefined {
    return column.cellTemplate ?? this.cellTemplates().get(column.field);
  }

  protected headerTemplate(column: TableColumn<T>): TemplateRef<TableHeaderContext<T>> | undefined {
    return column.headerTemplate ?? this.headerTemplates().get(column.field);
  }

  protected editorTemplate(column: TableColumn<T>): TemplateRef<TableEditorContext<T>> | undefined {
    return this.editorTemplates().get(column.field) ?? this.editorTemplates().get("");
  }

  protected cellContext(row: T, index: number, column: TableColumn<T>): TableCellContext<T> {
    return { $implicit: this.cellValue(row, column), row, rowIndex: this.rowIndexOf(index), column };
  }

  protected headerContext(column: TableColumn<T>): TableHeaderContext<T> {
    return { $implicit: column, column, sorted: this.isSorted(column), sortOrder: this.columnSortOrder(column) };
  }

  protected rowContext(row: T, index: number): TableRowContext<T> {
    return { $implicit: row, row, rowIndex: this.rowIndexOf(index), expanded: this.isRowExpanded(row) };
  }

  protected editorContext(row: T, index: number, column: TableColumn<T>): TableEditorContext<T> {
    return { $implicit: this.cellValue(row, column), row, rowIndex: this.rowIndexOf(index), column, field: column.field };
  }

  protected isSorted(column: TableColumn<T>): boolean {
    return this.columnSortOrder(column) !== 0;
  }

  protected columnSortOrder(column: TableColumn<T>): TableSortOrder {
    return this.sortMeta().find((meta) => meta.field === column.field)?.order ?? 0;
  }

  /** 1-based position of the column in the multiple sort (0 when unsorted or in single mode). */
  protected sortIndex(column: TableColumn<T>): number {
    if (this.sortMode() !== "multiple")
      return 0;

    return this.multiSortMeta().findIndex((meta) => meta.field === column.field) + 1;
  }

  protected ariaSort(column: TableColumn<T>): "ascending" | "descending" | "none" | null {
    if (!column.sortable)
      return null;

    const order = this.columnSortOrder(column);

    return order === 1 ? "ascending" : order === -1 ? "descending" : "none";
  }

  /** Width of a resized column for `aria-valuenow` (null until the column has been resized). */
  protected resizedWidth(column: TableColumn<T>): number | null {
    return this.columnWidths()[column.field] ?? null;
  }

  protected filterConfig(column: TableColumn<T>): TableColumnFilter {
    return resolveColumnFilter(column);
  }

  protected filterInputType(column: TableColumn<T>): "text" | "number" | "date" {
    const type = this.filterConfig(column).type;

    return type === "numeric" ? "number" : type === "date" ? "date" : "text";
  }

  protected filterValue(column: TableColumn<T>): string {
    const value = this.filters()[column.field]?.value;

    if (value === null || value === undefined)
      return "";

    if (value instanceof Date)
      return value.toISOString().slice(0, 10);

    return String(value);
  }

  protected onFilterInput(column: TableColumn<T>, event: Event): void {
    const target = event.target as HTMLInputElement | HTMLSelectElement;
    const config = this.filterConfig(column);
    let value: unknown = target.value;

    if (config.type === "numeric")
      value = target.value === "" ? null : Number(target.value);

    if (config.type === "date")
      value = target.value === "" ? null : new Date(target.value);

    if (config.type === "boolean")
      value = target.value === "" ? null : target.value === "true";

    this.filter(column.field, value, columnMatchMode(column), config.type === "boolean");
  }

  protected onGlobalFilterInput(event: Event): void {
    this.filterGlobal((event.target as HTMLInputElement).value);
  }

  protected isRowSelectable(row: T): boolean {
    const predicate = this.rowSelectable();

    return predicate === null || predicate(row);
  }

  protected rowClasses(row: T, index: number): string {
    const custom = this.rowClass()?.(row, this.rowIndexOf(index)) ?? "";

    return Array.isArray(custom) ? custom.join(" ") : custom;
  }

  protected rowStyles(row: T, index: number): Record<string, string> | null {
    return this.rowStyle()?.(row, this.rowIndexOf(index)) ?? null;
  }

  protected isEditing(row: T, column: TableColumn<T>): boolean {
    const editing = this.editingCell();

    return editing !== null && editing.field === column.field && editing.key === this.expansionKey(row);
  }

  protected isEditable(column: TableColumn<T>): boolean {
    return this.editMode() === "cell" && column.editable !== false && this.editorTemplate(column) !== undefined;
  }

  protected onHeaderClick(column: TableColumn<T>, event: MouseEvent): void {
    if (this.resizing() !== null)
      return;

    const multi = this.sortMode() === "multiple";
    const additive = multi && (event.ctrlKey || event.metaKey);
    const current = this.columnSortOrder(column);
    const next = this._nextSortOrder(current);

    if (multi) {
      const existing = additive ? this.multiSortMeta().filter((meta) => meta.field !== column.field) : [];
      const position = additive ? this.multiSortMeta().findIndex((meta) => meta.field === column.field) : -1;
      const meta: TableSortMeta[] = next === 0 ? existing : position === -1 ? [...existing, { field: column.field, order: next }] : existing;

      if (next !== 0 && position !== -1)
        meta.splice(position, 0, { field: column.field, order: next });

      this.multiSortMeta.set(meta);
    } else {
      this.sortField.set(next === 0 ? null : column.field);
      this.sortOrder.set(next);
    }

    this._afterSortChange();
  }

  protected onRowClick(row: T, index: number, event: MouseEvent): void {
    const target = event.target as HTMLElement | null;

    if (target?.closest(".cube-table__row-toggler, .cube-table__checkbox, .cube-table__editor, a, button, input, select, textarea"))
      return;

    this._selectFromRow(row, index, event.ctrlKey || event.metaKey, event.shiftKey);
  }

  protected onRowKeydown(row: T, index: number, event: KeyboardEvent): void {
    if (event.target !== event.currentTarget)
      return;

    switch (event.key) {
      case "ArrowDown":
        event.preventDefault();
        this._focusRow(index + 1);
        break;
      case "ArrowUp":
        event.preventDefault();
        this._focusRow(index - 1);
        break;
      case "Home":
        event.preventDefault();
        this._focusRow(0);
        break;
      case "End":
        event.preventDefault();
        this._focusRow(this.renderedRows().length - 1);
        break;
      case " ":
      case "Enter":
        if (this.selectionMode() === null)
          return;

        event.preventDefault();
        this._selectFromRow(row, index, event.ctrlKey || event.metaKey, event.shiftKey);
        break;
    }
  }

  protected onRowCheckboxChange(row: T, index: number, checked: boolean): void {
    if (!this.isRowSelectable(row))
      return;

    if (checked === this.isSelected(row))
      return;

    this._toggleInMultiple(row, index, "checkbox");
  }

  protected onHeaderCheckboxChange(checked: boolean): void {
    const candidates = this.selectAllCandidates();
    const keys = new Set(candidates.map((row) => this.rowKey(row)));
    const current = this._selectionArray();
    const next = checked
      ? [...current, ...candidates.filter((row) => !this.selectedKeys().has(this.rowKey(row)))]
      : current.filter((row) => !keys.has(this.rowKey(row)));

    this.selection.set(next);
    this.saveState();
    this.headerCheckboxToggle.emit({ checked });
  }

  protected onTogglerClick(row: T, index: number, event: Event): void {
    event.stopPropagation();
    this.toggleRow(row, this.rowIndexOf(index));
  }

  protected onPage(state: PaginatorState): void {
    this.first.set(state.first);
    this.rows.set(state.rows);
    this.pageChange.emit(state);
    this.saveState();

    if (this.lazy())
      this.lazyLoad.emit(this.createLazyLoadEvent());
  }

  protected onCellClick(row: T, index: number, column: TableColumn<T>, event: Event): void {
    if (!this.isEditable(column) || this.isEditing(row, column))
      return;

    event.stopPropagation();
    this._completeEdit();
    this._editSnapshot = this.cellValue(row, column);
    this.editingCell.set({ key: this.expansionKey(row), field: column.field });
    this.cellEditInit.emit({ row, rowIndex: this.rowIndexOf(index), field: column.field, value: this._editSnapshot });
    this._editContext = { row, rowIndex: this.rowIndexOf(index), column };
  }

  protected onCellKeydown(row: T, column: TableColumn<T>, event: KeyboardEvent): void {
    if (!this.isEditing(row, column))
      return;

    if (event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      this._completeEdit();
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      this._cancelEdit();
    }
  }

  protected onCellFocusout(row: T, column: TableColumn<T>, event: FocusEvent): void {
    if (!this.isEditing(row, column))
      return;

    const cell = event.currentTarget as HTMLElement;
    const next = event.relatedTarget as Node | null;

    if (next !== null && cell.contains(next))
      return;

    this._completeEdit();
  }

  protected onResizeStart(column: TableColumn<T>, event: PointerEvent): void {
    event.stopPropagation();
    const cell = (event.target as HTMLElement).closest("th")!;

    this.onResizeEnd();
    const startWidth = cell.offsetWidth;
    const minWidth = this._minWidth(column, cell);

    this.resizing.set({ column, startX: event.clientX, startWidth, minWidth, currentWidth: startWidth });
  }

  protected onResizeMove(event: PointerEvent): void {
    const session = this.resizing();

    if (session === null)
      return;

    const width = Math.max(session.minWidth, session.startWidth + (event.clientX - session.startX));

    this.resizing.set({ ...session, currentWidth: width });
    this.columnWidths.update((widths) => ({ ...widths, [session.column.field]: width }));
  }

  protected onResizeEnd(): void {
    const session = this.resizing();

    this.resizing.set(null);

    if (session === null || session.currentWidth === session.startWidth)
      return;

    this.columnResize.emit({ column: session.column, width: session.currentWidth, delta: session.currentWidth - session.startWidth });
    this.saveState();
  }

  /** Keyboard resize on the focused resizer: ArrowLeft/ArrowRight ±10px, with Shift ±50px. */
  protected onResizerKeydown(column: TableColumn<T>, event: KeyboardEvent): void {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight")
      return;

    const cell = (event.target as HTMLElement).closest("th")!;

    event.preventDefault();
    event.stopPropagation();
    const step = KEYBOARD_RESIZE_STEP * (event.shiftKey ? 5 : 1) * (event.key === "ArrowLeft" ? -1 : 1);
    const startWidth = this.columnWidths()[column.field] ?? cell.offsetWidth;
    const width = Math.max(this._minWidth(column, cell), startWidth + step);

    if (width === startWidth)
      return;

    this.columnWidths.update((widths) => ({ ...widths, [column.field]: width }));
    this.columnResize.emit({ column, width, delta: width - startWidth });
    this.saveState();
  }

  protected onColumnDragStart(index: number, event: DragEvent): void {
    if (!this.reorderableColumns())
      return;

    this.dragColumnIndex.set(index);
    event.dataTransfer?.setData("text/plain", String(index));

    if (event.dataTransfer)
      event.dataTransfer.effectAllowed = "move";
  }

  protected onColumnDragOver(index: number, event: DragEvent): void {
    if (this.dragColumnIndex() === null)
      return;

    event.preventDefault();

    if (event.dataTransfer)
      event.dataTransfer.dropEffect = "move";

    this.dropColumnIndex.set(index);
  }

  protected onColumnDrop(index: number, event: DragEvent): void {
    const from = this.dragColumnIndex();

    this.dragColumnIndex.set(null);
    this.dropColumnIndex.set(null);

    if (from === null)
      return;

    event.preventDefault();

    if (from === index)
      return;

    const visible = [...this.visibleColumns()];
    const [moved] = visible.splice(from, 1);

    visible.splice(index, 0, moved);
    const hidden = this._orderedColumns().filter((column) => column.hidden);
    const order = [...visible, ...hidden].map((column) => column.field);

    this._columnOrder.set(order);
    this.columnReorder.emit({ dragIndex: from, dropIndex: index, columns: this._orderedColumns() });
    this.saveState();
  }

  protected onColumnDragEnd(): void {
    this.dragColumnIndex.set(null);
    this.dropColumnIndex.set(null);
  }

  private _columnStyle(column: TableColumn<T>): Record<string, string> {
    const style: Record<string, string> = {};
    const width = this.columnWidths()[column.field];

    if (width !== undefined) {
      style["width"] = `${width}px`;
      style["min-width"] = `${width}px`;
      style["max-width"] = `${width}px`;
    } else {
      if (column.width)
        style["width"] = column.width;

      if (column.minWidth)
        style["min-width"] = column.minWidth;
    }

    if (column.align)
      style["text-align"] = column.align;

    const offset = this.frozenOffsets()[column.field];

    if (column.frozen && offset !== undefined)
      style[column.frozen] = `${offset}px`;

    return style;
  }

  private _rowId(row: T): number {
    let id = this._rowIds.get(row);

    if (id === undefined) {
      id = this._nextRowId++;
      this._rowIds.set(row, id);
    }

    return id;
  }

  private _measureFrozenOffsets(cells: readonly ElementRef<HTMLTableCellElement>[], columns: readonly TableColumn<T>[]): void {
    if (!columns.some((column) => column.frozen)) {
      if (Object.keys(untracked(this.frozenOffsets)).length > 0)
        this.frozenOffsets.set({});

      return;
    }

    const offsets: Record<string, number> = {};
    const dataCells = cells.slice(cells.length - columns.length);
    // Checkbox/toggler cells come first and are always frozen together with the leading frozen columns.
    let left = cells.slice(0, cells.length - columns.length).reduce((sum, cell) => sum + cell.nativeElement.offsetWidth, 0);

    columns.forEach((column, index) => {
      if (column.frozen === "left") {
        offsets[column.field] = left;
        left += dataCells[index]?.nativeElement.offsetWidth ?? 0;
      }
    });

    let right = 0;

    for (let index = columns.length - 1; index >= 0; index--) {
      if (columns[index].frozen === "right") {
        offsets[columns[index].field] = right;
        right += dataCells[index]?.nativeElement.offsetWidth ?? 0;
      }
    }

    const current = untracked(this.frozenOffsets);

    if (JSON.stringify(current) !== JSON.stringify(offsets))
      this.frozenOffsets.set(offsets);
  }

  /** Pixel lower bound of a resize: the column's `minWidth` (any CSS length, measured in the header cell) or a fallback. */
  private _minWidth(column: TableColumn<T>, cell: HTMLElement): number {
    return resolveCssLength(column.minWidth, cell) ?? FALLBACK_MIN_WIDTH;
  }

  private _nextSortOrder(current: TableSortOrder): TableSortOrder {
    const initial = this.defaultSortOrder();

    if (current === 0)
      return initial;

    if (current === initial)
      return initial === 1 ? -1 : 1;

    return this.removableSort() ? 0 : initial;
  }

  private _afterSortChange(): void {
    this.sortChange.emit({ sortField: this.sortField(), sortOrder: this.sortOrder(), multiSortMeta: this.multiSortMeta() });
    this.saveState();

    if (this.lazy())
      this.lazyLoad.emit(this.createLazyLoadEvent());
  }

  private _afterFilterChange(): void {
    this.first.set(0);
    this.saveState();

    if (this.lazy()) {
      this.lazyLoad.emit(this.createLazyLoadEvent());
    } else {
      this.filtered.emit(this.processedRows());
    }
  }

  private _clearFilterTimers(): void {
    this._filterTimers.forEach((timer) => clearTimeout(timer));
    this._filterTimers.clear();
  }

  private _debounce(key: string, action: () => void, immediate: boolean): void {
    const pending = this._filterTimers.get(key);

    if (pending !== undefined)
      clearTimeout(pending);

    if (immediate || this.filterDelay() <= 0) {
      this._filterTimers.delete(key);
      action();

      return;
    }

    this._filterTimers.set(
      key,
      setTimeout(() => {
        this._filterTimers.delete(key);
        action();
      }, this.filterDelay()),
    );
  }

  private _selectionArray(): T[] {
    const selection = this.selection();

    return selection === null ? [] : Array.isArray(selection) ? [...selection] : [selection];
  }

  private _setSelection(selection: TableSelection<T>): void {
    this.selection.set(selection);
    this.saveState();
  }

  private _selectFromRow(row: T, index: number, metaKey: boolean, shiftKey: boolean): void {
    const mode = this.selectionMode();

    if (mode === null || !this.isRowSelectable(row))
      return;

    const rowIndex = this.rowIndexOf(index);
    const selected = this.isSelected(row);

    if (mode === "single") {
      if (selected) {
        this._setSelection(null);
        this.rowUnselect.emit({ row, rowIndex, type: "row" });
      } else {
        this._setSelection(row);
        this.rowSelect.emit({ row, rowIndex, type: "row" });
      }

      return;
    }

    const rows = this.renderedRows();
    // The last clicked row may have moved or left the page since, so its index from back then says nothing.
    const anchor = shiftKey ? rows.findIndex((candidate) => this.rowKey(candidate) === this._anchorKey) : -1;

    if (anchor >= 0) {
      const [start, end] = anchor < index ? [anchor, index] : [index, anchor];
      const range = rows.slice(start, end + 1).filter((candidate) => this.isRowSelectable(candidate));
      const base =
        this.metaKeySelection() && !metaKey ? [] : this._selectionArray().filter((candidate) => !range.some((r) => this.rowKey(r) === this.rowKey(candidate)));

      this._setSelection([...base, ...range]);
      this.rowSelect.emit({ row, rowIndex, type: "row" });

      return;
    }

    this._anchorKey = this.rowKey(row);

    if (this.metaKeySelection() && !metaKey) {
      if (selected && this._selectionArray().length === 1) {
        this._setSelection([]);
        this.rowUnselect.emit({ row, rowIndex, type: "row" });
      } else {
        this._setSelection([row]);
        this.rowSelect.emit({ row, rowIndex, type: "row" });
      }

      return;
    }

    this._toggleInMultiple(row, index, "row");
  }

  private _toggleInMultiple(row: T, index: number, type: "row" | "checkbox"): void {
    const rowIndex = this.rowIndexOf(index);
    const key = this.rowKey(row);
    const current = this._selectionArray();

    if (this.isSelected(row)) {
      this._setSelection(current.filter((candidate) => this.rowKey(candidate) !== key));
      this.rowUnselect.emit({ row, rowIndex, type });
    } else {
      this._setSelection([...current, row]);
      this.rowSelect.emit({ row, rowIndex, type });
    }
  }

  private _focusRow(index: number): void {
    const rows = this._rowElements();
    const clamped = Math.max(0, Math.min(index, rows.length - 1));

    rows[clamped]?.nativeElement.focus();
  }

  private _completeEdit(): void {
    const editing = this.editingCell();
    const context = this._editContext;

    this.editingCell.set(null);
    this._editContext = null;

    if (editing === null || context === null)
      return;

    this.cellEditComplete.emit({ row: context.row, rowIndex: context.rowIndex, field: editing.field, value: getFieldValue(context.row, editing.field) });
  }

  private _cancelEdit(): void {
    const editing = this.editingCell();
    const context = this._editContext;

    this.editingCell.set(null);
    this._editContext = null;

    if (editing === null || context === null)
      return;

    setFieldValue(context.row, editing.field, this._editSnapshot);
    this.cellEditCancel.emit({ row: context.row, rowIndex: context.rowIndex, field: editing.field, value: this._editSnapshot });
  }

  private _storage(): Storage | null {
    if (typeof window === "undefined")
      return null;

    try {
      return this.stateStorage() === "local" ? window.localStorage : window.sessionStorage;
    } catch {
      return null;
    }
  }

  private _restoreState(): void {
    const storage = this._storage();
    const key = this.stateKey();

    if (!storage || key === null)
      return;

    let state: TableState<T> | null = null;

    try {
      const raw = storage.getItem(key);

      state = raw === null ? null : (JSON.parse(raw) as TableState<T>);
    } catch {
      this._logger.warn("Saved state ignored", { stateKey: key });
      state = null;
    }

    if (state === null)
      return;

    if (typeof state.first === "number")
      this.first.set(state.first);

    if (typeof state.rows === "number")
      this.rows.set(state.rows);

    if (state.sortField !== undefined)
      this.sortField.set(state.sortField);

    if (state.sortOrder !== undefined)
      this.sortOrder.set(state.sortOrder);

    if (state.multiSortMeta)
      this.multiSortMeta.set(state.multiSortMeta);

    if (state.filters)
      this.filters.set(this._reviveFilters(state.filters));

    if (state.columnWidths)
      this.columnWidths.set(state.columnWidths);

    if (state.columnOrder)
      this._columnOrder.set(state.columnOrder);

    if (this.dataKey() !== null) {
      if (state.selection !== undefined)
        this.selection.set(state.selection);

      if (state.expandedRowKeys)
        this.expandedRowKeys.set(state.expandedRowKeys);
    }

    this.stateRestore.emit(state);
  }

  /** Dates are serialized as ISO strings; restore them for date columns. */
  private _reviveFilters(filters: TableFilters): TableFilters {
    const result: TableFilters = {};

    for (const [field, meta] of Object.entries(filters)) {
      const column = this.columns().find((candidate) => candidate.field === field);
      const isDate = column !== undefined && this.filterConfig(column).type === "date";

      result[field] = isDate && typeof meta.value === "string" ? { ...meta, value: new Date(meta.value) } : meta;
    }

    return result;
  }
}
