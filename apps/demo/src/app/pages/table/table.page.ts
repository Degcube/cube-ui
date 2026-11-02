import { DecimalPipe, JsonPipe } from "@angular/common";
import { ChangeDetectionStrategy, Component, DestroyRef, ViewEncapsulation, computed, inject, signal } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { FormControl, FormsModule, ReactiveFormsModule } from "@angular/forms";
import {
  ButtonComponent,
  CheckboxComponent,
  CubeIconName,
  CubeSize,
  IconComponent,
  InputNumberComponent,
  InputTextComponent,
  RatingComponent,
  SelectButtonComponent,
  SelectOption,
  TABLE_TEMPLATE_DIRECTIVES,
  TableCellEditEvent,
  TableColumn,
  TableComponent,
  TableFilters,
  TableLazyLoadEvent,
  TableSelectAllMode,
  TableSelection,
  TableSortMeta,
  TableState,
  ToggleButtonComponent,
  filterRows,
  sortRows,
} from "@cube-ui/components";
import { CHAMPIONS, copyOf, date, highlightRow, isoDate, onlyFreeSelectable, percent, rowOpacity } from "./table.helpers";
import { Champion, Role } from "./table.types";

const ROLE_ICONS: Record<Role, CubeIconName> = { Top: "arrow-up", Jungle: "folder", Mid: "dot", Bot: "arrow-down", Support: "plus" };

@Component({
  selector: "cube-table-page",
  imports: [
    DecimalPipe,
    JsonPipe,
    FormsModule,
    ReactiveFormsModule,
    ButtonComponent,
    CheckboxComponent,
    IconComponent,
    InputNumberComponent,
    InputTextComponent,
    RatingComponent,
    SelectButtonComponent,
    TableComponent,
    TABLE_TEMPLATE_DIRECTIVES,
    ToggleButtonComponent,
  ],
  templateUrl: "./table.page.html",
  styleUrl: "./table.page.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The `rowClass` rows are rendered by cube-table, so the demo row styles must not be view-encapsulated.
  encapsulation: ViewEncapsulation.None,
})
export class TablePage {
  protected readonly champions = CHAMPIONS;
  protected readonly roleIcons = ROLE_ICONS;
  // Pre-sliced subsets: templates must not call `.slice()` (a new array every change detection run).
  protected readonly four = CHAMPIONS.slice(0, 4);
  protected readonly five = CHAMPIONS.slice(0, 5);
  protected readonly six = CHAMPIONS.slice(0, 6);
  protected readonly eight = CHAMPIONS.slice(0, 8);
  protected readonly ten = CHAMPIONS.slice(0, 10);
  protected readonly twelve = CHAMPIONS.slice(0, 12);

  protected readonly basicColumns: TableColumn<Champion>[] = [
    { field: "name", header: "Name" },
    { field: "role", header: "Role" },
    { field: "difficulty", header: "Difficulty", align: "center" },
    { field: "winRate", header: "Win rate", align: "right", format: percent },
    { field: "releaseDate", header: "Released", format: date },
  ];
  protected readonly sizeOptions: SelectOption<CubeSize>[] = [
    { label: "Small", value: "sm" },
    { label: "Medium", value: "md" },
    { label: "Large", value: "lg" },
  ];
  protected readonly sizeControl = new FormControl<CubeSize>("md", { nonNullable: true });
  protected readonly stripedControl = new FormControl(true, { nonNullable: true });
  protected readonly gridlinesControl = new FormControl(false, { nonNullable: true });
  protected readonly hoverableControl = new FormControl(true, { nonNullable: true });
  protected readonly size = toSignal(this.sizeControl.valueChanges, { initialValue: this.sizeControl.value });
  protected readonly striped = toSignal(this.stripedControl.valueChanges, { initialValue: this.stripedControl.value });
  protected readonly gridlines = toSignal(this.gridlinesControl.valueChanges, { initialValue: this.gridlinesControl.value });
  protected readonly hoverable = toSignal(this.hoverableControl.valueChanges, { initialValue: this.hoverableControl.value });

  protected readonly highlightRow = highlightRow;
  protected readonly rowOpacity = rowOpacity;

  protected readonly sortableColumns: TableColumn<Champion>[] = [
    { field: "name", header: "Name", sortable: true },
    { field: "role", header: "Role", sortable: true },
    { field: "difficulty", header: "Difficulty", sortable: true, align: "center" },
    { field: "winRate", header: "Win rate", sortable: true, align: "right", format: percent },
    { field: "stats.games", header: "Games", sortable: true, align: "right" },
    { field: "releaseDate", header: "Released", sortable: true, format: date },
  ];
  protected readonly sortField = signal<string | null>("winRate");
  protected readonly sortOrder = signal<1 | -1 | 0>(-1);
  protected readonly multiSortMeta = signal<TableSortMeta[]>([
    { field: "role", order: 1 },
    { field: "winRate", order: -1 },
  ]);

  protected readonly filterColumns: TableColumn<Champion>[] = [
    { field: "name", header: "Name", sortable: true, filter: { placeholder: "Search name" } },
    { field: "role", header: "Role", sortable: true, filter: { matchMode: "startsWith", placeholder: "Starts with…" } },
    { field: "difficulty", header: "Difficulty", sortable: true, align: "center", filter: { type: "numeric", matchMode: "equals", placeholder: "=" } },
    { field: "winRate", header: "Win rate", sortable: true, align: "right", filter: { type: "numeric", matchMode: "gte", placeholder: "≥" }, format: percent },
    { field: "releaseDate", header: "Released", sortable: true, filter: { type: "date", matchMode: "dateAfter" }, format: date },
    { field: "free", header: "Free", align: "center", filter: { type: "boolean", placeholder: "Any" } },
  ];
  protected readonly filters = signal<TableFilters>({});
  protected readonly filteredCount = signal<number>(CHAMPIONS.length);

  protected readonly first = signal(0);
  protected readonly rows = signal(10);

  protected readonly singleSelection = signal<TableSelection<Champion>>(null);
  protected readonly multipleSelection = signal<TableSelection<Champion>>([]);
  protected readonly checkboxSelection = signal<TableSelection<Champion>>([CHAMPIONS[1], CHAMPIONS[4]]);
  protected readonly selectionNames = computed<string>(() => this.namesOf(this.checkboxSelection()));
  protected readonly onlyFreeSelectable = onlyFreeSelectable;
  protected readonly selectAllModeOptions: SelectOption<TableSelectAllMode>[] = [
    { label: "Current page", value: "page" },
    { label: "All filtered rows", value: "all" },
  ];
  protected readonly selectAllModeControl = new FormControl<TableSelectAllMode>("page", { nonNullable: true });
  protected readonly selectAllMode = toSignal(this.selectAllModeControl.valueChanges, { initialValue: this.selectAllModeControl.value });
  protected readonly selectAllSelection = signal<TableSelection<Champion>>([]);
  protected readonly selectAllCount = computed<number>(() => {
    const selection = this.selectAllSelection();

    return Array.isArray(selection) ? selection.length : 0;
  });
  protected readonly selectionLog = signal<string[]>([]);

  protected readonly expandedRowKeys = signal<Record<string, boolean>>({ "2": true });
  protected readonly expansionLog = signal<string[]>([]);

  protected readonly templateColumns: TableColumn<Champion>[] = [
    { field: "name", header: "Champion", sortable: true },
    { field: "role", header: "Role", sortable: true },
    { field: "difficulty", header: "Difficulty", sortable: true, align: "center" },
    { field: "winRate", header: "Win rate", sortable: true },
    { field: "stats.games", header: "Games", sortable: true, align: "right" },
    { field: "free", header: "Rotation", align: "center" },
  ];
  /** Own copy: the toggle button replaces the edited row immutably instead of mutating the shared dataset. */
  protected readonly templateRows = signal<Champion[]>(copyOf(8));
  protected readonly templateGames = computed<number>(() => this.templateRows().reduce((sum, champion) => sum + champion.stats.games, 0));
  protected readonly freeCount = computed<number>(() => this.templateRows().filter((champion) => champion.free).length);

  protected readonly wideColumns: TableColumn<Champion>[] = [
    { field: "name", header: "Name", frozen: "left", width: "160px", sortable: true },
    { field: "role", header: "Role", width: "140px" },
    { field: "difficulty", header: "Difficulty", width: "140px", align: "center" },
    { field: "winRate", header: "Win rate", width: "140px", align: "right", format: percent },
    { field: "pickRate", header: "Pick rate", width: "140px", align: "right", format: percent },
    { field: "stats.games", header: "Games", width: "160px", align: "right" },
    { field: "stats.bans", header: "Bans", width: "160px", align: "right" },
    { field: "releaseDate", header: "Released", width: "160px", format: date },
    { field: "free", header: "Free", frozen: "right", width: "100px", align: "center" },
  ];
  protected readonly frozenRows: Champion[] = [CHAMPIONS[1], CHAMPIONS[59]];
  protected readonly scrollableRows = CHAMPIONS.filter((champion) => !this.frozenRows.includes(champion));

  protected readonly breakpointOptions: SelectOption<string>[] = [
    { label: "768px", value: "768px" },
    { label: "1200px", value: "1200px" },
    { label: "Always (9999px)", value: "9999px" },
  ];
  protected readonly breakpointControl = new FormControl<string>("9999px", { nonNullable: true });
  protected readonly breakpoint = toSignal(this.breakpointControl.valueChanges, { initialValue: this.breakpointControl.value });

  protected readonly resizableColumns: TableColumn<Champion>[] = [
    { field: "name", header: "Name", sortable: true, minWidth: "8rem" },
    { field: "role", header: "Role", sortable: true, minWidth: "100px" },
    { field: "winRate", header: "Win rate", sortable: true, align: "right", format: percent, minWidth: "10%" },
    { field: "stats.games", header: "Games", sortable: true, align: "right" },
  ];
  protected readonly lastColumnEvent = signal<string>("none yet");
  protected readonly lastSavedState = signal<TableState<Champion> | null>(null);

  protected readonly lazyColumns: TableColumn<Champion>[] = [
    { field: "name", header: "Name", sortable: true, filter: true },
    { field: "role", header: "Role", sortable: true, filter: "equals" },
    { field: "winRate", header: "Win rate", sortable: true, align: "right", format: percent },
    { field: "stats.games", header: "Games", sortable: true, align: "right" },
  ];
  protected readonly lazyRows = signal<Champion[]>([]);
  protected readonly lazyTotal = signal(0);
  protected readonly lazyLoading = signal(false);
  protected readonly lastLazyEvent = signal<TableLazyLoadEvent | null>(null);
  protected readonly lazyStarted = signal(false);

  protected readonly editColumns: TableColumn<Champion>[] = [
    { field: "name", header: "Name" },
    { field: "role", header: "Role", editable: false },
    { field: "winRate", header: "Win rate", align: "right", format: percent },
    { field: "stats.games", header: "Games", align: "right" },
  ];
  /** Own deep copy: cell editing writes into the rows it is given. */
  protected readonly editRows = copyOf(5);
  protected readonly lastEdit = signal<TableCellEditEvent<Champion> | null>(null);

  protected readonly exportColumns: TableColumn<Champion>[] = [
    { field: "name", header: "Name", sortable: true },
    { field: "role", header: "Role", sortable: true },
    { field: "winRate", header: "Win rate", sortable: true, align: "right", format: percent, exportFormatter: (value) => String(value) },
    { field: "releaseDate", header: "Released", sortable: true, format: date, exportFormatter: isoDate },
  ];

  protected readonly loading = signal(true);
  protected readonly loadingIconOptions: SelectOption<CubeIconName>[] = [
    { label: "loader", value: "loader" },
    { label: "settings", value: "settings" },
    { label: "star", value: "star" },
  ];
  protected readonly loadingIconControl = new FormControl<CubeIconName>("loader", { nonNullable: true });
  protected readonly loadingIcon = toSignal(this.loadingIconControl.valueChanges, { initialValue: this.loadingIconControl.value });

  private _lazyTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this._clearLazyTimer());
  }

  /** Simulates a server: sorts, filters and slices a copy of the data after a short delay. */
  protected loadLazy(event: TableLazyLoadEvent): void {
    this.lazyStarted.set(true);
    this.lastLazyEvent.set(event);
    this.lazyLoading.set(true);
    this._clearLazyTimer();
    this._lazyTimer = setTimeout(() => {
      this._lazyTimer = null;
      const filtered = filterRows(CHAMPIONS, event.filters, ["name", "role"], this.lazyColumns);
      const sorted = sortRows(filtered, event.sortField ? [{ field: event.sortField, order: event.sortOrder }] : event.multiSortMeta, this.lazyColumns);

      this.lazyTotal.set(sorted.length);
      this.lazyRows.set(sorted.slice(event.first, event.first + event.rows));
      this.lazyLoading.set(false);
    }, 600);
  }

  protected exportCSV(table: TableComponent<Champion>, selectionOnly: boolean): void {
    table.exportCSV({ filename: selectionOnly ? "selected-champions" : "champions", selectionOnly });
  }

  protected toggleLoading(): void {
    this.loading.update((loading) => !loading);
  }

  protected describeColumnEvent(kind: "resize" | "reorder", detail: string): void {
    this.lastColumnEvent.set(`${kind}: ${detail}`);
  }

  protected setFree(row: Champion, free: boolean): void {
    this.templateRows.update((rows) => rows.map((candidate) => (candidate.id === row.id ? { ...candidate, free } : candidate)));
  }

  protected log(target: "selection" | "expansion", message: string): void {
    const sink = target === "selection" ? this.selectionLog : this.expansionLog;

    sink.update((entries) => [message, ...entries].slice(0, 5));
  }

  protected namesOf(selection: TableSelection<Champion>): string {
    return Array.isArray(selection) ? selection.map((champion) => champion.name).join(", ") : "";
  }

  private _clearLazyTimer(): void {
    if (this._lazyTimer !== null)
      clearTimeout(this._lazyTimer);

    this._lazyTimer = null;
  }
}
