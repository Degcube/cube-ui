import { NgTemplateOutlet } from "@angular/common";
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  OnInit,
  OutputEmitterRef,
  TemplateRef,
  ViewEncapsulation,
  afterNextRender,
  afterRenderEffect,
  computed,
  contentChild,
  contentChildren,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
  viewChildren,
} from "@angular/core";
import { PointerDragDirective } from "../../directives/pointer-drag/pointer-drag.directive";
import { CubeIconName } from "../../helpers/icons";
import { CubeSize } from "../../interfaces/cube-size";
import { FormatTextPipe } from "../../pipes/format-text/format-text.pipe";
import { LoggerService } from "../../services/logger.service";
import { TextsService } from "../../services/texts.service";
import { CheckboxComponent } from "../checkbox/checkbox.component";
import { IconComponent } from "../icon/icon.component";
import { PaginatorComponent } from "../paginator/paginator.component";
import { PaginatorAriaLabels, PaginatorState } from "../paginator/paginator.types";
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
import { TableCellEditState } from "./helpers/table-cell-edit";
import { downloadCsv } from "./helpers/table-csv-download";
import { TableColumnLayout } from "./helpers/table-column-layout";
import { TableExpansionState } from "./helpers/table-expansion";
import { TableFilterState } from "./helpers/table-filter";
import { TableRowIdentity } from "./helpers/table-row-identity";
import { TableSelectionChange, TableSelectionState } from "./helpers/table-selection";
import { TableSortState } from "./helpers/table-sort";
import { TableStateStore } from "./helpers/table-state-store";
import { cellText, getFieldValue, toCSV } from "./table.helpers";
import {
  TableAriaLabels,
  TableCellContext,
  TableCellEditEvent,
  TableColumn,
  TableColumnReorderEvent,
  TableColumnResizeEvent,
  TableColumnView,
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

const EDITOR_FOCUS_TARGET = ".cube-table__editor input, .cube-table__editor select, .cube-table__editor textarea, .cube-table__editor [tabindex]";

let nextId = 0;

@Component({
  selector: "cube-table",
  imports: [FormatTextPipe, NgTemplateOutlet, CheckboxComponent, IconComponent, PaginatorComponent, PointerDragDirective],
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
    "[class.cube-table--resizing]": "layout.resizing() !== null",
  },
})
export class TableComponent<T extends object> implements OnInit {
  protected readonly texts = inject(TextsService).texts;
  private readonly _logger = inject(LoggerService).scoped("table");
  private readonly _destroyRef = inject(DestroyRef);
  private readonly _injector = inject(Injector);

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
  /** Text of the single body row shown with nothing to render and no active filter. A `cubeTableEmpty` template replaces it. `null` takes the text of the current language from `TextsService`. */
  public readonly emptyMessage = input<string | null>(null);
  /** Takes the place of `emptyMessage` while a filter is active and no row is left, even if `value` itself is empty. `cubeTableEmpty` overrides both. `null` takes the text of the current language from `TextsService`. */
  public readonly emptyFilterMessage = input<string | null>(null);
  /**
   * Accessible caption (`<caption>`), also shown in the header bar.
   * A `cubeTableCaption` template replaces it in the header bar only, next to the global filter.
   */
  public readonly caption = input<string>("");
  /** Accessible label on the `<table>`, for tables without a `caption`. Empty sets none. */
  public readonly ariaLabel = input<string>("");
  /** Overrides for the built-in texts, the visible boolean filter options included. `{column}` is replaced by the column header, `{index}` by the row index from 1. */
  public readonly ariaLabels = input<Partial<TableAriaLabels>>({});
  /** Overrides for the texts of the paginator, passed on as its `ariaLabels`. */
  public readonly paginatorAriaLabels = input<Partial<PaginatorAriaLabels>>({});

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
  /** Placeholder and accessible label of the search box. Only used with `showGlobalFilter`. `null` takes the text of the current language from `TextsService`. */
  public readonly globalFilterPlaceholder = input<string | null>(null);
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
   * and `{rows}`, each replaced at its first occurrence only. `null` takes the text of the current language from `TextsService`.
   */
  public readonly currentPageReportTemplate = input<string | null>(null);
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
   * and Shift adds a range. `null` turns selection off and, without `editMode`, takes the rows out of the tab order.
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
  /** Rows the header checkbox acts on besides the `frozenValue` rows: `page` the current page, `all` every row left after filtering. With `lazy` it is always the page. */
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
   * A column stops at its `minWidth`, or at 40px without one, and never gets narrower than its content. From the first resize on, every
   * column keeps a fixed width and the table is as wide as its columns, scrolling sideways when they need more room. `reset()` stretches
   * it again.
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
   * `cell` opens the `cubeTableEditor` template on a click on a cell, or on Enter or F2 on a focused cell, unless the column has `editable: false`.
   * ArrowRight on a focused row reaches its editable cells, the arrow keys move between them. The template writes to the row itself.
   * Enter or focus leaving the cell ends the edit, Escape restores the old value, both return the focus to the cell. `null` turns editing off.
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
  protected readonly identity = new TableRowIdentity<T>({ id: this.id, dataKey: this.dataKey });
  protected readonly sorting = new TableSortState<T>({
    mode: this.sortMode,
    sortField: this.sortField,
    sortOrder: this.sortOrder,
    multiSortMeta: this.multiSortMeta,
    defaultOrder: this.defaultSortOrder,
    removable: this.removableSort,
  });
  protected readonly filtering = new TableFilterState<T>({
    filters: this.filters,
    delay: this.filterDelay,
    columns: this.columns,
    globalFields: this.globalFilterFields,
    onChange: (): void => this._afterFilterChange(),
  });
  protected readonly rowSelection = new TableSelectionState<T>({
    mode: this.selectionMode,
    selection: this.selection,
    metaKeySelection: this.metaKeySelection,
    candidateRows: (): readonly T[] =>
      this.selectAllMode() === "all" && !this.lazy() ? [...this.frozenValue(), ...this.processedRows()] : this.renderedRows(),
    rows: (): readonly T[] => this.renderedRows(),
    rowSelectable: this.rowSelectable,
    key: (row: T): string | number | T => this.identity.key(row),
  });
  protected readonly expansion = new TableExpansionState<T>({ expandedRowKeys: this.expandedRowKeys, key: (row: T): string => this.identity.stringKey(row) });
  protected readonly layout = new TableColumnLayout<T>({ columns: this.columns, reorderable: this.reorderableColumns });
  protected readonly cellEdit = new TableCellEditState<T>({ key: (row: T): string => this.identity.stringKey(row) });
  protected readonly hostClasses = computed(() => `cube-table cube-table--${this.size()}`);
  protected readonly labels = computed<TableAriaLabels>(() => ({ ...this.texts().table, ...this.ariaLabels() }));
  protected readonly stacked = signal<boolean>(false);

  protected readonly hasCheckboxColumn = computed(() => this.selectionMode() === "multiple" && this.showCheckboxColumn());
  protected readonly hasTogglerColumn = computed(() => this.showRowToggler() && this.expansionTemplate() !== undefined);
  protected readonly columnCount = computed(() => this.layout.visible().length + (this.hasCheckboxColumn() ? 1 : 0) + (this.hasTogglerColumn() ? 1 : 0));
  protected readonly hasFilterRow = computed(() => this.layout.visible().some((column) => !!column.filter));
  protected readonly hasHeader = computed(() => this.layout.visible().length > 0);
  /** Rows that can be selected or edited make the body a grid with a single tab stop and arrow key navigation. */
  protected readonly isGrid = computed(() => this.selectionMode() !== null || this.editMode() !== null);
  protected readonly cellRole = computed(() => (this.isGrid() ? "gridcell" : "cell"));
  protected readonly headerRowCount = computed(() => (this.hasHeader() ? (this.hasFilterRow() ? 2 : 1) : 0));
  protected readonly activeRow = signal<number>(0);
  protected readonly processedRows = computed<T[]>(() => {
    if (this.lazy())
      return this.value();

    return this.sorting.apply(this.filtering.apply(this.value()), this.columns());
  });
  protected readonly totalCount = computed<number>(() => (this.lazy() ? (this.totalRecords() ?? this.value().length) : this.processedRows().length));
  protected readonly pageRows = computed<T[]>(() => {
    const rows = this.processedRows();

    if (!this.paginator() || this.lazy())
      return rows;

    const first = this.first();

    return rows.slice(first, first + this.rows());
  });
  protected readonly frozenCount = computed<number>(() => this.frozenValue().length);
  protected readonly renderedRows = computed<T[]>(() => (this.frozenCount() === 0 ? this.pageRows() : [...this.frozenValue(), ...this.pageRows()]));
  protected readonly tabRow = computed<number>(() => Math.min(this.activeRow(), this.renderedRows().length - 1));
  protected readonly ariaRowCount = computed<number>(() => this.headerRowCount() + this.frozenCount() + this.totalCount());
  protected readonly emptyContext = computed<TableEmptyContext>(() => ({
    $implicit: this.filtering.isFiltered(),
    filtered: this.filtering.isFiltered(),
    columnCount: this.columnCount(),
  }));
  protected readonly emptyText = computed<string>(() =>
    this.filtering.isFiltered()
      ? (this.emptyFilterMessage() ?? this.texts().table.emptyFilterMessage)
      : (this.emptyMessage() ?? this.texts().table.emptyMessage),
  );
  protected readonly footerContext = computed<TableFooterContext<T>>(() => ({
    $implicit: this.layout.visible(),
    columns: this.layout.visible(),
    columnCount: this.columnCount(),
  }));
  protected readonly showTopPaginator = computed(() => this.paginator() && this.paginatorPosition() !== "bottom");
  protected readonly showBottomPaginator = computed(() => this.paginator() && this.paginatorPosition() !== "top");

  protected readonly cellTemplates = computed<Map<string, TemplateRef<TableCellContext<T>>>>(
    () => new Map(this._cellTemplateDirectives().map((directive) => [directive.field(), directive.template])),
  );
  protected readonly headerTemplates = computed<Map<string, TemplateRef<TableHeaderContext<T>>>>(
    () => new Map(this._headerTemplateDirectives().map((directive) => [directive.field(), directive.template])),
  );
  protected readonly editorTemplates = computed<Map<string, TemplateRef<TableEditorContext<T>>>>(
    () => new Map(this._editorTemplateDirectives().map((directive) => [directive.field(), directive.template])),
  );
  /** Resolved once per column instead of once per cell. */
  protected readonly columnViews = computed<TableColumnView<T>[]>(() =>
    this.layout.visible().map((column) => {
      const editorTemplate = this.editorTemplate(column);

      return {
        column,
        editable: this.editMode() === "cell" && column.editable !== false && editorTemplate !== undefined,
        cellTemplate: this.cellTemplate(column),
        editorTemplate,
      };
    }),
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
  private readonly _store = new TableStateStore<T>({ key: this.stateKey, storage: this.stateStorage, logger: this._logger });

  constructor() {
    // CSS media queries cannot read the `breakpoint` input, so a MediaQueryList toggles the host class and the stacked layout itself stays CSS.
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

    // Sticky offsets and the resize handle values follow the rendered header widths, which change without a signal when rows arrive or a column is dragged wider.
    afterRenderEffect({
      read: (onCleanup) => {
        const cells = this._headerCells().map((cell) => cell.nativeElement);
        const columns = this.layout.visible();
        // Measuring the content limits forces a layout per column, too much for every frame of a drag, so a drag pauses it.
        const resizable = this.resizableColumns() && this.layout.resizing() === null;

        this.layout.measure(cells, columns, resizable);

        if (typeof ResizeObserver !== "function" || (!this.layout.hasFrozen() && !resizable && cells.length - columns.length < 2))
          return;

        const observer = new ResizeObserver(() => this.layout.measure(cells, columns, resizable));

        for (const cell of cells)
          observer.observe(cell);

        onCleanup(() => observer.disconnect());
      },
    });

    // Paging, filtering or a new `value` can take the edited row out of the body, which would leave the edit open with no editor shown.
    effect(() => {
      const editing = this.cellEdit.editing();

      if (editing === null || this.renderedRows().some((row) => this.identity.stringKey(row) === editing.key))
        return;

      untracked(() => {
        const held = [...this.frozenValue(), ...this.value()].some((row) => this.identity.stringKey(row) === editing.key);

        if (held) {
          this._completeEdit();
        } else {
          this.cellEdit.discard();
        }
      });
    });

    this._destroyRef.onDestroy(() => this.filtering.dispose());
  }

  public ngOnInit(): void {
    this._restoreState();

    if (this.lazy() && this.lazyLoadOnInit())
      this.lazyLoad.emit(this.createLazyLoadEvent());
  }

  public isRowExpanded(row: T): boolean {
    return this.expansion.isExpanded(row);
  }

  public isSelected(row: T): boolean {
    return this.rowSelection.isSelected(row);
  }

  /** Persists the current state under `stateKey` and emits `stateSave` if that worked. */
  public saveState(): void {
    if (this.stateKey() === null)
      return;

    const state: TableState<T> = {
      first: this.first(),
      rows: this.rows(),
      ...this.sorting.snapshot(),
      filters: this.filtering.compact(),
      ...this.layout.snapshot(),
    };

    if (this.dataKey() !== null) {
      state.selection = this.selection();
      state.expandedRowKeys = this.expandedRowKeys();
    }

    if (this._store.save(state))
      this.stateSave.emit(state);
  }

  /** Sets the global filter (`filters.global`, applied after `filterDelay`, immediately when `immediate` is true). */
  public filterGlobal(value: string, immediate = false, matchMode: TableFilterMatchMode = "contains"): void {
    this.filtering.setGlobal(value, immediate, matchMode);
  }

  /** Sets (or clears, with an empty value) the filter of one field. */
  public filter(field: string, value: unknown, matchMode?: TableFilterMatchMode, immediate = false): void {
    this.filtering.set(field, value, matchMode, immediate);
  }

  /** Removes every filter (columns and global) and shows the first page. */
  public clearFilters(): void {
    this.filtering.clear();
  }

  /** Sorts by a field programmatically (single mode semantics). */
  public sort(field: string | null, order: TableSortOrder): void {
    this.sorting.set(field, order);
    this._afterSortChange();
  }

  public clearSort(): void {
    this.sort(null, 0);
  }

  /** Completes an open cell edit, then resets sort, filters, page, selection, expansion, column layout and the persisted state. */
  public reset(): void {
    this._completeEdit();
    this.filtering.reset();
    this.sorting.reset();
    this.first.set(0);
    this.rowSelection.reset();
    this.expansion.reset();
    this.layout.reset();
    this.clearState();
    this.sortChange.emit(this.sorting.event());

    if (this.lazy()) {
      this.lazyLoad.emit(this.createLazyLoadEvent());
    } else {
      this.filtered.emit(this.processedRows());
    }
  }

  /** Removes the persisted state under `stateKey` and leaves the table as it is. */
  public clearState(): void {
    this._store.clear();
  }

  /**
   * Expands or collapses a row and emits `rowExpand` / `rowCollapse`. The row is found through `dataKey`, so a copy works too. `rowIndex`
   * defaults to the row index in the table, also for a row on another page, and is `-1` for a row the table does not hold.
   */
  public toggleRow(row: T, rowIndex = this._rowIndexOfRow(row)): void {
    const expanded = this.expansion.toggle(row);

    this.saveState();
    (expanded ? this.rowExpand : this.rowCollapse).emit({ row, rowIndex });
  }

  /** Builds the CSV of the visible columns and triggers a download (when a document is available). Returns the CSV text. Cells that would run as a spreadsheet formula get a leading `'`. */
  public exportCSV(options: TableExportOptions = {}): string {
    const delimiter = options.delimiter ?? ",";
    const rows = options.selectionOnly ? this.rowSelection.asArray() : this.processedRows();
    const csv = toCSV(rows, this.layout.visible(), delimiter);

    downloadCsv(csv, options.filename ?? "export");

    return csv;
  }

  public createLazyLoadEvent(): TableLazyLoadEvent {
    return {
      first: this.first(),
      rows: this.rows(),
      ...this.sorting.lazyPart(),
      filters: this.filtering.compact(),
      globalFilter: this.filtering.globalValue(),
    };
  }

  protected expansionId(row: T): string {
    return this.identity.elementId(row, "expansion");
  }

  /** A row of `frozenValue` may also be in `value`, so the two groups track apart. */
  protected trackRow(index: number, row: T): string {
    return `${this.isFrozenRow(index) ? "frozen" : "data"}-${this.identity.stringKey(row)}`;
  }

  /** Header rows come first, the frozen rows count once although they repeat on every page. */
  protected ariaRowIndex(index: number): number {
    return this.headerRowCount() + (this.isFrozenRow(index) ? index : this.frozenCount() + this.rowIndexOf(index)) + 1;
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
    return { $implicit: column, column, sorted: this.sorting.isSorted(column), sortOrder: this.sorting.orderOf(column) };
  }

  protected rowContext(row: T, index: number): TableRowContext<T> {
    return { $implicit: row, row, rowIndex: this.rowIndexOf(index), expanded: this.isRowExpanded(row) };
  }

  protected editorContext(row: T, index: number, column: TableColumn<T>): TableEditorContext<T> {
    return { $implicit: this.cellValue(row, column), row, rowIndex: this.rowIndexOf(index), column, field: column.field };
  }

  protected onFilterInput(column: TableColumn<T>, event: Event): void {
    this.filtering.fromInput(column, event.target as HTMLInputElement | HTMLSelectElement);
  }

  protected onGlobalFilterInput(event: Event): void {
    this.filterGlobal((event.target as HTMLInputElement).value);
  }

  protected rowClasses(row: T, index: number): string {
    const custom = this.rowClass()?.(row, this.rowIndexOf(index)) ?? "";

    return Array.isArray(custom) ? custom.join(" ") : custom;
  }

  protected rowStyles(row: T, index: number): Record<string, string> | null {
    return this.rowStyle()?.(row, this.rowIndexOf(index)) ?? null;
  }

  protected isEditable(column: TableColumn<T>): boolean {
    return this.editMode() === "cell" && column.editable !== false && this.editorTemplate(column) !== undefined;
  }

  protected onHeaderClick(column: TableColumn<T>, event: MouseEvent): void {
    if (this.layout.resizing() !== null)
      return;

    this.sorting.toggle(column, event.ctrlKey || event.metaKey);
    this._afterSortChange();
  }

  protected onRowClick(row: T, index: number, event: MouseEvent): void {
    const target = event.target as HTMLElement | null;

    if (target?.closest(".cube-table__row-toggler, .cube-table__checkbox, .cube-table__editor, a, button, input, select, textarea"))
      return;

    this._applySelection(this.rowSelection.fromRow(row, index, event.ctrlKey || event.metaKey, event.shiftKey));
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
      case "ArrowRight": {
        const cell = this._editableCells(index)[0];

        if (cell === undefined)
          return;

        event.preventDefault();
        cell.focus();
        break;
      }
      case " ":
      case "Enter":
        if (this.selectionMode() === null)
          return;

        event.preventDefault();
        this._applySelection(this.rowSelection.fromRow(row, index, event.ctrlKey || event.metaKey, event.shiftKey));
        break;
    }
  }

  protected onRowCheckboxChange(row: T, index: number, checked: boolean): void {
    this._applySelection(this.rowSelection.fromCheckbox(row, index, checked));
  }

  protected onHeaderCheckboxChange(checked: boolean): void {
    this.rowSelection.toggleAll(checked);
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
    if (!this.isEditable(column) || this.cellEdit.isEditing(row, column))
      return;

    event.stopPropagation();
    this._beginEdit(row, index, column, event.currentTarget as HTMLElement);
  }

  protected onCellKeydown(row: T, index: number, column: TableColumn<T>, event: KeyboardEvent): void {
    const cell = event.currentTarget as HTMLElement;

    if (this.cellEdit.isEditing(row, column)) {
      this._onEditorKeydown(cell, event);

      return;
    }

    if (event.target !== cell || !this.isEditable(column))
      return;

    switch (event.key) {
      case "Enter":
      case "F2":
        event.preventDefault();
        this._beginEdit(row, index, column, cell);
        break;
      case "ArrowLeft":
      case "ArrowRight":
        event.preventDefault();
        this._focusCellBeside(cell, index, event.key === "ArrowLeft" ? -1 : 1);
        break;
      case "ArrowUp":
      case "ArrowDown": {
        const target = Math.max(0, Math.min(index + (event.key === "ArrowUp" ? -1 : 1), this.renderedRows().length - 1));

        event.preventDefault();
        this._editableCells(target)[this._editableCells(index).indexOf(cell)]?.focus();
        break;
      }
    }
  }

  protected onCellFocusout(row: T, column: TableColumn<T>, event: FocusEvent): void {
    if (!this.cellEdit.isEditing(row, column))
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

    this._freezeColumns();
    this._afterResize(this.layout.startResize(column, cell, event.clientX));
  }

  protected onResizeMove(event: PointerEvent): void {
    this.layout.moveResize(event.clientX);
  }

  protected onResizeEnd(): void {
    this._afterResize(this.layout.endResize());
  }

  protected onResizerKeydown(column: TableColumn<T>, event: KeyboardEvent): void {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight")
      return;

    const cell = (event.target as HTMLElement).closest("th")!;

    event.preventDefault();
    event.stopPropagation();
    this._freezeColumns();
    this._afterResize(this.layout.resizeByKey(column, cell, event.key, event.shiftKey));
  }

  protected onColumnDragStart(index: number, event: DragEvent): void {
    if (!this.layout.dragStart(index))
      return;

    event.dataTransfer?.setData("text/plain", String(index));

    if (event.dataTransfer)
      event.dataTransfer.effectAllowed = "move";
  }

  protected onColumnDragOver(index: number, event: DragEvent): void {
    if (!this.layout.dragOver(index))
      return;

    event.preventDefault();

    if (event.dataTransfer)
      event.dataTransfer.dropEffect = "move";
  }

  protected onColumnDrop(index: number, event: DragEvent): void {
    if (this.layout.dragIndex() !== null)
      event.preventDefault();

    const change = this.layout.drop(index);

    if (change === null)
      return;

    this.columnReorder.emit(change);
    this.saveState();
  }

  protected onColumnDragEnd(): void {
    this.layout.dragEnd();
  }

  private _freezeColumns(): void {
    this.layout.freeze(
      this._headerCells().map((cell) => cell.nativeElement),
      this.layout.visible(),
    );
  }

  private _afterResize(change: TableColumnResizeEvent<T> | null): void {
    if (change === null)
      return;

    this.columnResize.emit(change);
    this.saveState();
  }

  private _afterSortChange(): void {
    this.sortChange.emit(this.sorting.event());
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

  private _applySelection(change: TableSelectionChange<T> | null): void {
    if (change === null)
      return;

    this.saveState();
    (change.kind === "select" ? this.rowSelect : this.rowUnselect).emit({ row: change.row, rowIndex: this.rowIndexOf(change.index), type: change.type });
  }

  private _rowIndexOfRow(row: T): number {
    const key = this.identity.key(row);
    const matches = (candidate: T): boolean => this.identity.key(candidate) === key;
    const rendered = this.renderedRows().findIndex(matches);

    if (rendered !== -1)
      return this.rowIndexOf(rendered);

    return this.lazy() ? -1 : this.processedRows().findIndex(matches);
  }

  private _focusRow(index: number): void {
    const rows = this._rowElements();
    const clamped = Math.max(0, Math.min(index, rows.length - 1));

    rows[clamped]?.nativeElement.focus();
  }

  private _beginEdit(row: T, index: number, column: TableColumn<T>, cell: HTMLElement): void {
    this._completeEdit();
    this.cellEditInit.emit(this.cellEdit.begin(row, this.rowIndexOf(index), column));
    afterNextRender({ write: () => cell.querySelector<HTMLElement>(EDITOR_FOCUS_TARGET)?.focus() }, { injector: this._injector });
  }

  private _onEditorKeydown(cell: HTMLElement, event: KeyboardEvent): void {
    if (event.key !== "Enter" && event.key !== "Escape")
      return;

    event.preventDefault();
    event.stopPropagation();

    if (event.key === "Enter") {
      this._completeEdit();
    } else {
      this._emitEdit(this.cellEditCancel, this.cellEdit.cancel());
    }

    cell.focus();
  }

  private _editableCells(rowIndex: number): HTMLElement[] {
    const row = this._rowElements()[rowIndex]?.nativeElement;

    return row ? Array.from(row.querySelectorAll<HTMLElement>(":scope > .cube-table__td--editable")) : [];
  }

  /** Leaving the first editable cell to the left goes back to the row. */
  private _focusCellBeside(cell: HTMLElement, rowIndex: number, step: -1 | 1): void {
    const cells = this._editableCells(rowIndex);
    const position = cells.indexOf(cell) + step;

    if (position < 0) {
      this._focusRow(rowIndex);
    } else {
      cells[position]?.focus();
    }
  }

  private _completeEdit(): void {
    this._emitEdit(this.cellEditComplete, this.cellEdit.complete());
  }

  private _emitEdit(target: OutputEmitterRef<TableCellEditEvent<T>>, event: TableCellEditEvent<T> | null): void {
    if (event !== null)
      target.emit(event);
  }

  private _restoreState(): void {
    const state = this._store.load();

    if (state === null)
      return;

    if (typeof state.first === "number")
      this.first.set(state.first);

    if (typeof state.rows === "number")
      this.rows.set(state.rows);

    this.sorting.restore(state);
    this.filtering.restore(state);
    this.layout.restore(state);

    if (this.dataKey() !== null) {
      if (state.selection !== undefined && Array.isArray(state.selection) === (this.selectionMode() === "multiple"))
        this.selection.set(state.selection);

      if (state.expandedRowKeys)
        this.expandedRowKeys.set(state.expandedRowKeys);
    }

    this.stateRestore.emit(state);
  }
}
