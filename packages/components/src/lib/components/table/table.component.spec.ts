import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FormsModule } from "@angular/forms";
import { TextsService } from "../../services/texts.service";
import { PaginatorAriaLabels, PaginatorState } from "../paginator/paginator.types";
import { TableComponent } from "./table.component";
import {
  TableCellTemplateDirective,
  TableEditorTemplateDirective,
  TableEmptyTemplateDirective,
  TableExpansionTemplateDirective,
  TableFooterTemplateDirective,
} from "./table-templates.directive";
import {
  TableAriaLabels,
  TableCellEditEvent,
  TableColumn,
  TableColumnResizeEvent,
  TableDataKey,
  TableFilters,
  TableLazyLoadEvent,
  TableRowExpandEvent,
  TableRowSelectEvent,
  TableSelection,
  TableSelectionMode,
  TableSortEvent,
  TableSortMeta,
  TableSortMode,
  TableSortOrder,
  TableState,
} from "./table.types";

interface Champion {
  id: number;
  name: string;
  role: string;
  winRate: number;
  free: boolean;
  stats: { games: number };
}

const CHAMPIONS: Champion[] = [
  { id: 1, name: "Ahri", role: "Mid", winRate: 51.2, free: true, stats: { games: 500 } },
  { id: 2, name: "Zed", role: "Mid", winRate: 49.1, free: false, stats: { games: 800 } },
  { id: 3, name: "Ornn", role: "Top", winRate: 52.4, free: true, stats: { games: 300 } },
  { id: 4, name: "Jinx", role: "Bot", winRate: 50.5, free: false, stats: { games: 900 } },
  { id: 5, name: "Thresh", role: "Support", winRate: 48.7, free: true, stats: { games: 700 } },
  { id: 6, name: "Lee Sin", role: "Jungle", winRate: 47.9, free: false, stats: { games: 1000 } },
  { id: 7, name: "Lux", role: "Mid", winRate: 50.1, free: true, stats: { games: 650 } },
];

@Component({
  imports: [
    TableComponent,
    TableCellTemplateDirective,
    TableExpansionTemplateDirective,
    TableEditorTemplateDirective,
    TableEmptyTemplateDirective,
    TableFooterTemplateDirective,
    FormsModule,
  ],
  template: `<cube-table
    [value]="value()"
    [columns]="columns()"
    [frozenValue]="frozenValue()"
    [dataKey]="dataKey()"
    [scrollHeight]="scrollHeight()"
    [loading]="loading()"
    [ariaLabels]="ariaLabels()"
    [paginatorAriaLabels]="paginatorAriaLabels()"
    [sortMode]="sortMode()"
    [(sortField)]="sortField"
    [(sortOrder)]="sortOrder"
    [(multiSortMeta)]="multiSortMeta"
    [removableSort]="removableSort()"
    [globalFilterFields]="globalFilterFields()"
    [showGlobalFilter]="showGlobalFilter()"
    [(filters)]="filters"
    [filterDelay]="filterDelay()"
    [paginator]="paginator()"
    [(rows)]="rows"
    [(first)]="first"
    [rowsPerPageOptions]="[5, 10]"
    [showCurrentPageReport]="true"
    [lazy]="lazy()"
    [totalRecords]="totalRecords()"
    [selectionMode]="selectionMode()"
    [(selection)]="selection"
    [metaKeySelection]="metaKeySelection()"
    [showCheckboxColumn]="showCheckboxColumn()"
    [selectAllMode]="selectAllMode()"
    [rowSelectable]="rowSelectable()"
    [showRowToggler]="showRowToggler()"
    [(expandedRowKeys)]="expandedRowKeys"
    [striped]="true"
    [resizableColumns]="resizable()"
    [rowClass]="rowClass()"
    [editMode]="editMode()"
    [stateKey]="stateKey()"
    (sortChange)="events.push('sort'); sortEvents.push($event)"
    (filtered)="filteredRows = $event"
    (pageChange)="pageEvents.push($event)"
    (lazyLoad)="lazyEvents.push($event)"
    (rowSelect)="selectEvents.push($event)"
    (rowUnselect)="unselectEvents.push($event)"
    (headerCheckboxToggle)="headerToggles.push($event.checked)"
    (rowExpand)="expandEvents.push($event)"
    (rowCollapse)="collapseEvents.push($event)"
    (columnResize)="resizeEvents.push($event)"
    (cellEditInit)="initEvents.push($event)"
    (cellEditComplete)="editEvents.push($event)"
    (cellEditCancel)="cancelEvents.push($event)"
    (stateSave)="savedStates.push($event)"
    (stateRestore)="restoredStates.push($event)">
    <ng-template cubeTableCell="winRate" [cubeTableCellOf]="value()" let-value let-row="row">
      <span class="win-rate">{{ row.name }}: {{ value }}%</span>
    </ng-template>
    <ng-template cubeTableExpansion [cubeTableExpansionOf]="value()" let-row>
      <div class="expansion">Games of {{ row.name }}: {{ row.stats.games }}</div>
    </ng-template>
    <ng-template cubeTableEditor="name" [cubeTableEditorOf]="value()" let-row="row">
      <input class="name-editor" [(ngModel)]="row.name" />
    </ng-template>
    @if (withEmptyTemplate()) {
      <ng-template cubeTableEmpty let-filtered>
        <span class="empty">{{ filtered ? "Nothing matches" : "No champions" }}</span>
      </ng-template>
    }
    @if (withFooter()) {
      <ng-template cubeTableFooter [cubeTableFooterOf]="value()" let-columns let-columnCount="columnCount">
        <td class="cube-table__td footer" [attr.colspan]="columnCount">{{ columns.length }} columns</td>
      </ng-template>
    }
  </cube-table>`,
})
class HostComponent {
  public readonly value = signal<Champion[]>(CHAMPIONS.map((champion) => ({ ...champion, stats: { ...champion.stats } })));
  public readonly frozenValue = signal<Champion[]>([]);
  public readonly dataKey = signal<TableDataKey<Champion> | null>("id");
  public readonly scrollHeight = signal<string | null>(null);
  public readonly globalFilterFields = signal<string[]>(["name", "role"]);
  public readonly resizable = signal(false);
  public readonly withEmptyTemplate = signal(true);
  public readonly withFooter = signal(false);
  public readonly sortEvents: TableSortEvent[] = [];
  public readonly resizeEvents: TableColumnResizeEvent<Champion>[] = [];
  public readonly savedStates: TableState<Champion>[] = [];
  public readonly restoredStates: TableState<Champion>[] = [];
  public readonly columns = signal<TableColumn<Champion>[]>([
    { field: "name", header: "Name", sortable: true, filter: true },
    { field: "role", header: "Role", sortable: true, filter: "equals" },
    { field: "winRate", header: "Win rate", sortable: true, filter: { type: "numeric", matchMode: "gte" }, format: (value) => `${String(value)}%` },
    { field: "stats.games", header: "Games", sortable: true },
    { field: "free", header: "Free", filter: { type: "boolean" } },
  ]);
  public readonly loading = signal(false);
  public readonly ariaLabels = signal<Partial<TableAriaLabels>>({});
  public readonly paginatorAriaLabels = signal<Partial<PaginatorAriaLabels>>({});
  public readonly sortMode = signal<TableSortMode>("single");
  public readonly sortField = signal<string | null>(null);
  public readonly sortOrder = signal<TableSortOrder>(0);
  public readonly multiSortMeta = signal<TableSortMeta[]>([]);
  public readonly removableSort = signal(false);
  public readonly showGlobalFilter = signal(false);
  public readonly filters = signal<TableFilters>({});
  public readonly filterDelay = signal(0);
  public readonly paginator = signal(false);
  public readonly rows = signal(5);
  public readonly first = signal(0);
  public readonly lazy = signal(false);
  public readonly totalRecords = signal<number | null>(null);
  public readonly selectionMode = signal<TableSelectionMode>(null);
  public readonly selection = signal<TableSelection<Champion>>(null);
  public readonly metaKeySelection = signal(false);
  public readonly showCheckboxColumn = signal(false);
  public readonly selectAllMode = signal<"page" | "all">("page");
  public readonly rowSelectable = signal<((row: Champion) => boolean) | null>(null);
  public readonly showRowToggler = signal(false);
  public readonly expandedRowKeys = signal<Record<string, boolean>>({});
  public readonly rowClass = signal<((row: Champion) => string | string[] | undefined) | null>(null);
  public readonly editMode = signal<"cell" | null>(null);
  public readonly stateKey = signal<string | null>(null);

  public readonly events: string[] = [];
  public filteredRows: Champion[] | null = null;
  public readonly pageEvents: PaginatorState[] = [];
  public readonly lazyEvents: TableLazyLoadEvent[] = [];
  public readonly selectEvents: TableRowSelectEvent<Champion>[] = [];
  public readonly unselectEvents: TableRowSelectEvent<Champion>[] = [];
  public readonly headerToggles: boolean[] = [];
  public readonly expandEvents: TableRowExpandEvent<Champion>[] = [];
  public readonly collapseEvents: TableRowExpandEvent<Champion>[] = [];
  public readonly initEvents: TableCellEditEvent<Champion>[] = [];
  public readonly editEvents: TableCellEditEvent<Champion>[] = [];
  public readonly cancelEvents: TableCellEditEvent<Champion>[] = [];
}

class ResizeObserverMock implements ResizeObserver {
  public static instances: ResizeObserverMock[] = [];

  public readonly observed: Element[] = [];
  public readonly unobserve = jest.fn();
  public readonly disconnect = jest.fn();

  constructor(private readonly _callback: ResizeObserverCallback) {
    ResizeObserverMock.instances.push(this);
  }

  public observe(target: Element): void {
    this.observed.push(target);
  }

  public fire(): void {
    this._callback([], this);
  }
}

describe("TableComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;

  const query = <E extends HTMLElement>(selector: string): E | null => fixture.nativeElement.querySelector(selector);
  const queryAll = <E extends HTMLElement>(selector: string): E[] => Array.from(fixture.nativeElement.querySelectorAll(selector));
  const bodyRows = (): HTMLTableRowElement[] => queryAll<HTMLTableRowElement>(".cube-table__body-row");
  const headers = (): HTMLTableCellElement[] => queryAll<HTMLTableCellElement>(".cube-table__header-row .cube-table__th");
  const names = (): string[] =>
    bodyRows().map((row) => row.querySelectorAll(".cube-table__td")[row.querySelectorAll(".cube-table__td").length - 5].textContent!.trim());
  const sortButton = (header: string): HTMLButtonElement =>
    headers()
      .find((cell) => cell.textContent!.includes(header))!
      .querySelector(".cube-table__sort-button")!;
  const setInput = (input: HTMLInputElement, value: string): void => {
    input.value = value;
    input.dispatchEvent(new Event("input", { bubbles: true }));
  };
  const keydown = (element: HTMLElement, key: string, init: KeyboardEventInit = {}): void => {
    element.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }));
  };

  beforeEach(async () => {
    sessionStorage.clear();
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
  });

  afterEach(() => jest.restoreAllMocks());

  describe("[columns]", () => {
    it("by default: renders a header per column with its sort state above plain values, nested fields and cell templates", () => {
      const firstCells = Array.from(bodyRows()[0].querySelectorAll(".cube-table__td")).map((cell) => cell.textContent!.trim());

      expect(headers().map((cell) => cell.textContent!.trim())).toEqual(["Name", "Role", "Win rate", "Games", "Free"]);
      expect(headers()[0].getAttribute("aria-sort")).toBe("none");
      expect(headers()[4].getAttribute("aria-sort")).toBeNull();
      expect(headers()[0].querySelector(".cube-table__sort-icon-idle")).not.toBeNull();
      expect(firstCells).toEqual(["Ahri", "Mid", "Ahri: 51.2%", "500", "true"]);
    });

    it("column with a format: renders the formatted value", async () => {
      host.columns.set([{ field: "role", header: "Role", format: (value) => `Lane: ${String(value)}` }]);
      await fixture.whenStable();
      expect(bodyRows()[0].querySelector(".cube-table__td")!.textContent!.trim()).toBe("Lane: Mid");
    });

    it("render without a width or offset change: builds no cell style again", async () => {
      let widthReads = 0;

      host.columns.set([
        {
          field: "name",
          header: "Name",
          get width(): string {
            widthReads++;

            return "100px";
          },
        },
      ]);

      await fixture.whenStable();
      widthReads = 0;

      host.loading.set(true);
      await fixture.whenStable();
      expect(widthReads).toBe(0);
    });
  });

  describe("header cell resize", () => {
    let cellWidth: jest.SpyInstance<number>;

    const observer = (): ResizeObserverMock => ResizeObserverMock.instances[ResizeObserverMock.instances.length - 1];

    beforeEach(async () => {
      Object.defineProperty(globalThis, "ResizeObserver", { value: ResizeObserverMock, configurable: true, writable: true });
      cellWidth = jest.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(100);
      host.columns.set([
        { field: "name", header: "Name", frozen: "left" },
        { field: "role", header: "Role", frozen: "left" },
        { field: "free", header: "Free" },
      ]);

      await fixture.whenStable();
    });

    afterEach(() => {
      Reflect.deleteProperty(globalThis, "ResizeObserver");
      ResizeObserverMock.instances = [];
    });

    it("frozen column that gets wider: moves the offset of the next frozen column", async () => {
      expect(headers()[1].style.left).toBe("100px");

      cellWidth.mockReturnValue(140);
      observer().fire();
      await fixture.whenStable();

      expect(headers()[1].style.left).toBe("140px");
    });

    it("checkbox and toggler columns: sticks the toggler after the checkbox and the frozen columns after both", async () => {
      host.selectionMode.set("multiple");
      host.showCheckboxColumn.set(true);
      host.showRowToggler.set(true);
      await fixture.whenStable();

      const toggler = query<HTMLTableCellElement>(".cube-table__header-row .cube-table__th--toggler")!;

      expect(toggler.classList).toContain("cube-table__th--frozen-left");
      expect(toggler.style.left).toBe("100px");
      expect(bodyRows()[0].querySelector<HTMLElement>(".cube-table__td--toggler")!.style.left).toBe("100px");
      expect(headers()[2].style.left).toBe("200px");
    });

    it("columns replaced: observes the new header cells and releases the old ones", async () => {
      const previous = observer();

      host.columns.set([{ field: "role", header: "Role", frozen: "left" }]);
      await fixture.whenStable();

      expect(previous.disconnect).toHaveBeenCalledTimes(1);
      expect(observer().observed).toEqual(headers());
    });

    it("no frozen column left: stops observing", async () => {
      const previous = observer();

      host.columns.set([{ field: "role", header: "Role" }]);
      await fixture.whenStable();

      expect(previous.disconnect).toHaveBeenCalledTimes(1);
      expect(ResizeObserverMock.instances).toHaveLength(1);
    });

    it("destroy: stops observing", () => {
      const previous = observer();

      fixture.destroy();

      expect(previous.disconnect).toHaveBeenCalledTimes(1);
    });
  });

  describe("[value]", () => {
    it("by default: renders a row per record and reports the count", () => {
      expect(bodyRows()).toHaveLength(7);
      expect(query("table")!.getAttribute("aria-rowcount")).toBe("9");
      expect(query("table")!.getAttribute("role")).toBe("table");
      expect(bodyRows()[0].getAttribute("aria-rowindex")).toBe("3");
      expect(bodyRows()[0].getAttribute("tabindex")).toBeNull();
    });

    it("date: renders the same text as the CSV export", async () => {
      const released = new Date(2011, 11, 14);

      host.columns.set([
        { field: "name", header: "Name" },
        { field: "released", header: "Released" },
      ] as TableColumn<Champion>[]);

      host.value.set([{ ...CHAMPIONS[0], released } as Champion]);
      await fixture.whenStable();

      const cell = bodyRows()[0].querySelectorAll(".cube-table__td")[1].textContent!.trim();

      expect(cell).toBe(released.toLocaleDateString());
      const table = fixture.debugElement.children[0].componentInstance as TableComponent<Champion>;

      expect(table.exportCSV().split("\r\n")[1]).toBe(`Ahri,${released.toLocaleDateString()}`);
    });

    it("copies of the rows: keeps their DOM rows through the row key", async () => {
      const first = bodyRows()[0];

      host.value.set(host.value().map((row) => ({ ...row })));
      await fixture.whenStable();
      expect(bodyRows()[0]).toBe(first);
    });
  });

  describe("[striped]", () => {
    it("true: marks every second row", () => {
      expect(bodyRows()[1].classList).toContain("cube-table__tr--stripe");
    });
  });

  describe("[rowClass]", () => {
    it("string with a space: applies both classes", async () => {
      host.rowClass.set(() => "strong dimmed");
      await fixture.whenStable();
      expect(bodyRows()[0].classList).toContain("strong");
      expect(bodyRows()[0].classList).toContain("dimmed");
    });

    it("list: applies each entry, also one with a space", async () => {
      host.rowClass.set(() => ["strong", "dimmed new"]);
      await fixture.whenStable();
      expect(bodyRows()[0].classList).toContain("strong");
      expect(bodyRows()[0].classList).toContain("dimmed");
      expect(bodyRows()[0].classList).toContain("new");
    });
  });

  describe("cubeTableEmpty", () => {
    it("no rows: renders the template across all columns", async () => {
      host.value.set([]);
      await fixture.whenStable();

      expect(query(".cube-table__empty .empty")!.textContent).toBe("No champions");
      expect(query(".cube-table__empty-cell")!.getAttribute("colspan")).toBe("5");
    });

    it("no row matches a column filter: tells the template", async () => {
      host.filters.set({ name: { value: "zzz", matchMode: "contains" } });
      await fixture.whenStable();
      expect(query(".empty")!.textContent).toBe("Nothing matches");
    });

    it("no row matches the global filter: tells the template", async () => {
      host.showGlobalFilter.set(true);
      host.globalFilterFields.set([]);
      host.filters.set({ global: { value: "nothing", matchMode: "contains" } });
      await fixture.whenStable();
      expect(query(".empty")!.textContent).toBe("Nothing matches");
    });
  });

  describe("[emptyMessage]", () => {
    it("no rows and no empty template: shows the default message", async () => {
      host.withEmptyTemplate.set(false);
      host.value.set([]);
      await fixture.whenStable();
      expect(query(".cube-table__empty-cell")!.textContent!.trim()).toBe("No records found");
    });
  });

  describe("[emptyFilterMessage]", () => {
    it("no match and no empty template: shows the default message", async () => {
      host.withEmptyTemplate.set(false);
      host.filters.set({ name: { value: "zzz", matchMode: "contains" } });
      await fixture.whenStable();
      expect(query(".cube-table__empty-cell")!.textContent!.trim()).toBe("No records match the filters");
    });
  });

  describe("[loading]", () => {
    it("true: shows the overlay", async () => {
      host.loading.set(true);
      await fixture.whenStable();

      expect(query(".cube-table__loading")).not.toBeNull();
      expect(query("cube-table")!.classList).toContain("cube-table--loading");
    });
  });

  describe("[frozenValue]", () => {
    beforeEach(async () => {
      host.frozenValue.set([{ id: 99, name: "Total", role: "-", winRate: 50, free: false, stats: { games: 4850 } }]);
      host.paginator.set(true);
      host.sortField.set("name");
      host.sortOrder.set(-1);
      await fixture.whenStable();
    });

    it("first page: renders the frozen rows on top, outside the sort, the paging and the row index", () => {
      expect(bodyRows()).toHaveLength(6);
      expect(bodyRows()[0].classList).toContain("cube-table__tr--frozen");
      expect(names()).toEqual(["Total", "Zed", "Thresh", "Ornn", "Lux", "Lee Sin"]);
      expect(bodyRows()[0].getAttribute("aria-rowindex")).toBe("3");
      expect(bodyRows()[1].getAttribute("aria-rowindex")).toBe("4");
      expect(query("table")!.getAttribute("aria-rowcount")).toBe("10");
      expect(query(".cube-paginator__report")!.textContent!.trim()).toBe("1 - 5 of 7");
    });

    it("German in use: writes the page report in German", async () => {
      TestBed.inject(TextsService).use("de");
      await fixture.whenStable();
      expect(query(".cube-paginator__report")!.textContent!.trim()).toBe("1 - 5 von 7");
    });

    it("row that is also in value: renders it in both places without a duplicate track key", async () => {
      const warn = jest.spyOn(console, "warn").mockImplementation();
      const zed = host.value().find((row) => row.name === "Zed")!;

      host.frozenValue.set([zed]);
      await fixture.whenStable();

      expect(names().slice(0, 2)).toEqual(["Zed", "Zed"]);
      expect(warn).not.toHaveBeenCalled();
    });

    it("next page: keeps the frozen rows on top", async () => {
      query<HTMLButtonElement>(".cube-paginator__next")!.click();
      await fixture.whenStable();
      expect(names()).toEqual(["Total", "Jinx", "Ahri"]);
      expect(bodyRows()[1].getAttribute("aria-rowindex")).toBe("9");
    });
  });

  describe("cubeTableFooter", () => {
    it("by default: renders inside tfoot across all columns", async () => {
      host.withFooter.set(true);
      await fixture.whenStable();
      const footer = query(".cube-table__tfoot .cube-table__footer-row .footer")!;

      expect(footer.textContent).toBe("5 columns");
      expect(footer.getAttribute("colspan")).toBe("5");
    });
  });

  describe("[scrollHeight]", () => {
    it("by default: leaves the table unscrollable", () => {
      const table = query("cube-table")!;
      const wrapper = query(".cube-table__wrapper")!;

      expect(table.classList).not.toContain("cube-table--scrollable");
      expect(wrapper.style.maxHeight).toBe("");
    });

    it("length: scrolls under a sticky header with that height", async () => {
      const table = query("cube-table")!;
      const wrapper = query(".cube-table__wrapper")!;

      host.scrollHeight.set("300px");
      await fixture.whenStable();
      expect(table.classList).toContain("cube-table--scrollable");
      expect(table.classList).not.toContain("cube-table--flex-scroll");
      expect(wrapper.style.maxHeight).toBe("300px");
    });

    it("flex after a length: replaces the fixed height", async () => {
      const table = query("cube-table")!;
      const wrapper = query(".cube-table__wrapper")!;

      host.scrollHeight.set("300px");
      await fixture.whenStable();

      host.scrollHeight.set("flex");
      await fixture.whenStable();
      expect(table.classList).toContain("cube-table--scrollable");
      expect(table.classList).toContain("cube-table--flex-scroll");
      expect(wrapper.style.maxHeight).toBe("");
    });
  });

  describe("header click", () => {
    it("first click: sorts ascending under a marked header", async () => {
      sortButton("Name").click();
      await fixture.whenStable();
      expect(names()).toEqual(["Ahri", "Jinx", "Lee Sin", "Lux", "Ornn", "Thresh", "Zed"]);
      expect(host.sortField()).toBe("name");
      expect(host.sortOrder()).toBe(1);
      expect(headers()[0].getAttribute("aria-sort")).toBe("ascending");
      expect(headers()[0].classList).toContain("cube-table__th--sorted");
      expect(headers()[0].querySelector(".cube-table__sort-icon-idle")).toBeNull();
    });

    it("second click: sorts descending", async () => {
      sortButton("Name").click();
      await fixture.whenStable();

      sortButton("Name").click();
      await fixture.whenStable();
      expect(names()[0]).toBe("Zed");
      expect(host.sortOrder()).toBe(-1);
      expect(headers()[0].getAttribute("aria-sort")).toBe("descending");
    });

    it("third click: sorts ascending again and emits (sortChange) once per click", async () => {
      sortButton("Name").click();
      await fixture.whenStable();
      sortButton("Name").click();
      await fixture.whenStable();

      sortButton("Name").click();
      await fixture.whenStable();
      expect(host.sortOrder()).toBe(1);
      expect(host.events).toEqual(["sort", "sort", "sort"]);
    });

    it("nested field: sorts by the nested value", async () => {
      sortButton("Games").click();
      sortButton("Games").click();
      await fixture.whenStable();
      expect(names()[0]).toBe("Lee Sin");
    });
  });

  describe("[removableSort]", () => {
    it("third click: removes the sort", async () => {
      host.removableSort.set(true);
      await fixture.whenStable();
      sortButton("Games").click();
      sortButton("Games").click();
      await fixture.whenStable();

      sortButton("Games").click();
      await fixture.whenStable();
      expect(host.sortField()).toBeNull();
      expect(host.sortOrder()).toBe(0);
      expect(names()[0]).toBe("Ahri");
    });
  });

  describe("[(sortField)]", () => {
    it("set from outside: applies the sort", async () => {
      host.sortField.set("winRate");
      host.sortOrder.set(-1);
      await fixture.whenStable();
      expect(names().slice(0, 2)).toEqual(["Ornn", "Ahri"]);
    });
  });

  describe('[sortMode]="multiple"', () => {
    beforeEach(async () => {
      host.sortMode.set("multiple");
      await fixture.whenStable();

      sortButton("Role").click();
      await fixture.whenStable();
    });

    it("plain click: sorts by that column", () => {
      expect(host.multiSortMeta()).toEqual([{ field: "role", order: 1 }]);
    });

    it("Ctrl+click on a second column: sorts by both columns", async () => {
      sortButton("Name").dispatchEvent(new MouseEvent("click", { bubbles: true, ctrlKey: true }));
      await fixture.whenStable();
      expect(host.multiSortMeta()).toEqual([
        { field: "role", order: 1 },
        { field: "name", order: 1 },
      ]);

      expect(names()).toEqual(["Jinx", "Lee Sin", "Ahri", "Lux", "Zed", "Thresh", "Ornn"]);
      expect(queryAll(".cube-table__sort-badge").map((badge) => badge.textContent!.trim())).toEqual(["2", "1"]);
    });

    it("plain click after a Ctrl+click: replaces the sort", async () => {
      sortButton("Name").dispatchEvent(new MouseEvent("click", { bubbles: true, ctrlKey: true }));
      await fixture.whenStable();

      // A plain click replaces the multi sort (and keeps cycling the clicked column).
      sortButton("Name").click();
      await fixture.whenStable();
      expect(host.multiSortMeta()).toEqual([{ field: "name", order: -1 }]);
    });
  });

  describe("filter row", () => {
    let inputs: HTMLInputElement[];

    beforeEach(() => {
      inputs = queryAll<HTMLInputElement>(".cube-table__filter-input");
    });

    it("by default: renders a control per filterable column", () => {
      expect(inputs).toHaveLength(3);
      expect(query(".cube-table__filter-select")).not.toBeNull();
    });

    it("typed text: applies the filter to the rows and the model and emits (filtered)", async () => {
      setInput(inputs[0], "L");
      await fixture.whenStable();
      expect(names()).toEqual(["Lee Sin", "Lux"]);
      expect(host.filters()).toEqual({ name: { value: "L", matchMode: "contains" } });
      expect(host.filteredRows!.map((row) => row.name)).toEqual(["Lee Sin", "Lux"]);
    });

    it("second filter: narrows the rows with its match mode", async () => {
      setInput(inputs[0], "L");
      await fixture.whenStable();

      setInput(inputs[2], "50");
      await fixture.whenStable();
      expect(names()).toEqual(["Lux"]);
      expect(host.filters()["winRate"]).toEqual({ value: 50, matchMode: "gte" });
    });

    it("cleared input: drops its filter", async () => {
      setInput(inputs[0], "L");
      await fixture.whenStable();
      setInput(inputs[2], "50");
      await fixture.whenStable();

      setInput(inputs[0], "");
      await fixture.whenStable();
      expect(host.filters()["name"]).toBeUndefined();
      expect(names()).toEqual(["Ahri", "Ornn", "Jinx", "Lux"]);
    });

    it("boolean select: keeps the matching rows", async () => {
      const select = query<HTMLSelectElement>(".cube-table__filter-select")!;

      select.value = "false";
      select.dispatchEvent(new Event("change", { bubbles: true }));
      await fixture.whenStable();
      expect(names()).toEqual(["Zed", "Jinx", "Lee Sin"]);
    });
  });

  describe("[showGlobalFilter]", () => {
    beforeEach(async () => {
      host.showGlobalFilter.set(true);
      await fixture.whenStable();
      setInput(query<HTMLInputElement>(".cube-table__global-filter-input")!, "mid");
      await fixture.whenStable();
    });

    it("typed text: filters on the global filter fields through filters.global and emits (filtered)", () => {
      expect(names()).toEqual(["Ahri", "Zed", "Lux"]);
      expect(host.filters()).toEqual({ global: { value: "mid", matchMode: "contains" } });
      expect(host.filteredRows!.map((row) => row.name)).toEqual(["Ahri", "Zed", "Lux"]);
    });
  });

  describe("filterGlobal()", () => {
    it("immediate: filters the rows at once", async () => {
      const table = fixture.debugElement.children[0].componentInstance as TableComponent<Champion>;

      table.filterGlobal("thr", true);
      await fixture.whenStable();
      expect(names()).toEqual(["Thresh"]);
    });

    it("filter applied and more text typed before the next render: keeps the typed text", async () => {
      host.showGlobalFilter.set(true);
      host.filterDelay.set(1000);
      await fixture.whenStable();

      const table = fixture.debugElement.children[0].componentInstance as TableComponent<Champion>;

      table.filterGlobal("mi", true);
      setInput(query<HTMLInputElement>(".cube-table__global-filter-input")!, "mid");
      await fixture.whenStable();
      expect(query<HTMLInputElement>(".cube-table__global-filter-input")!.value).toBe("mid");
    });
  });

  describe("createLazyLoadEvent()", () => {
    it("global filter: reports it as globalFilter and filters.global", async () => {
      const table = fixture.debugElement.children[0].componentInstance as TableComponent<Champion>;

      table.filterGlobal("thr", true);
      await fixture.whenStable();
      expect(table.createLazyLoadEvent()).toMatchObject({ globalFilter: "thr", filters: { global: { value: "thr", matchMode: "contains" } } });
    });
  });

  describe("clearFilters()", () => {
    it("active global filter: resets the rows, the model and the search box", async () => {
      host.showGlobalFilter.set(true);
      await fixture.whenStable();

      const table = fixture.debugElement.children[0].componentInstance as TableComponent<Champion>;

      table.filterGlobal("thr", true);
      await fixture.whenStable();

      table.clearFilters();
      await fixture.whenStable();
      expect(bodyRows()).toHaveLength(7);
      expect(host.filters()).toEqual({});
      expect(query<HTMLInputElement>(".cube-table__global-filter-input")!.value).toBe("");
    });

    it("search text still waiting for the filter delay: empties the search box", async () => {
      host.showGlobalFilter.set(true);
      host.filterDelay.set(1000);
      await fixture.whenStable();
      setInput(query<HTMLInputElement>(".cube-table__global-filter-input")!, "thr");
      await fixture.whenStable();

      const table = fixture.debugElement.children[0].componentInstance as TableComponent<Champion>;

      table.clearFilters();
      await fixture.whenStable();
      expect(query<HTMLInputElement>(".cube-table__global-filter-input")!.value).toBe("");
    });
  });

  describe("[(filters)]", () => {
    it("global entry set from outside: mirrors it in the search box", async () => {
      host.showGlobalFilter.set(true);
      host.globalFilterFields.set([]);
      host.filters.set({ global: { value: "900", matchMode: "contains" } });
      await fixture.whenStable();
      expect(query<HTMLInputElement>(".cube-table__global-filter-input")!.value).toBe("900");
    });
  });

  describe("[globalFilterFields]", () => {
    it("empty: matches every column", async () => {
      host.showGlobalFilter.set(true);
      host.globalFilterFields.set([]);
      host.filters.set({ global: { value: "900", matchMode: "contains" } });
      await fixture.whenStable();
      expect(names()).toEqual(["Jinx"]);
      expect(query(".empty")).toBeNull();
    });
  });

  describe("[paginator]", () => {
    beforeEach(async () => {
      host.paginator.set(true);
      await fixture.whenStable();
    });

    it("by default: renders the first page", () => {
      expect(bodyRows()).toHaveLength(5);
      expect(query(".cube-paginator__report")!.textContent!.trim()).toBe("1 - 5 of 7");
    });

    it("next click: renders and reports the next page", async () => {
      query<HTMLButtonElement>(".cube-paginator__next")!.click();
      await fixture.whenStable();
      expect(bodyRows()).toHaveLength(2);
      expect(names()).toEqual(["Lee Sin", "Lux"]);
      expect(bodyRows()[0].getAttribute("aria-rowindex")).toBe("8");
      expect(host.first()).toBe(5);
      expect(host.pageEvents).toEqual([{ first: 5, rows: 5, page: 1, pageCount: 2 }]);
    });

    it("changed filter: returns to the first page", async () => {
      host.first.set(5);
      await fixture.whenStable();
      // Six rows stay, so page 2 remains valid: only the reset can move `first`, the paginator has nothing to clamp.
      setInput(queryAll<HTMLInputElement>(".cube-table__filter-input")[2], "48");
      await fixture.whenStable();
      expect(host.first()).toBe(0);
    });
  });

  describe("[lazy]", () => {
    const sortByName = async (): Promise<void> => {
      sortButton("Name").click();
      await fixture.whenStable();
    };
    const filterByRole = async (): Promise<void> => {
      setInput(queryAll<HTMLInputElement>(".cube-table__filter-input")[1], "Mid");
      await fixture.whenStable();
    };
    const nextPage = async (): Promise<void> => {
      query<HTMLButtonElement>(".cube-paginator__next")!.click();
      await fixture.whenStable();
    };

    beforeEach(async () => {
      fixture.destroy();
      fixture = TestBed.createComponent(HostComponent);
      host = fixture.componentInstance;
      host.lazy.set(true);
      host.paginator.set(true);
      host.totalRecords.set(40);
      await fixture.whenStable();
    });

    it("init: requests the first page and renders the value as it is", () => {
      expect(host.lazyEvents).toEqual([{ first: 0, rows: 5, sortField: null, sortOrder: 0, multiSortMeta: [], filters: {}, globalFilter: null }]);
      expect(bodyRows()).toHaveLength(7);
      expect(query(".cube-paginator__report")!.textContent!.trim()).toBe("1 - 5 of 40");
    });

    it("sort: emits (lazyLoad) and keeps the order of the value", async () => {
      await sortByName();
      expect(names()[0]).toBe("Ahri");
      expect(names()[1]).toBe("Zed");
      expect(host.lazyEvents[1]).toMatchObject({ sortField: "name", sortOrder: 1 });
    });

    it("column filter after a sort: emits (lazyLoad) and keeps every row of the value", async () => {
      await sortByName();
      await filterByRole();
      expect(bodyRows()).toHaveLength(7);
      expect(host.lazyEvents[2]).toMatchObject({ first: 0, filters: { role: { value: "Mid", matchMode: "equals" } } });
    });

    it("next page after a filter: emits (lazyLoad) with the new offset", async () => {
      await sortByName();
      await filterByRole();
      await nextPage();
      expect(host.lazyEvents[3]).toMatchObject({ first: 5, rows: 5 });
    });

    it("global filter on a later page: emits (lazyLoad) from the first page with all filters", async () => {
      await sortByName();
      await filterByRole();
      await nextPage();

      host.showGlobalFilter.set(true);
      await fixture.whenStable();
      setInput(query<HTMLInputElement>(".cube-table__global-filter-input")!, "ah");
      await fixture.whenStable();
      expect(host.lazyEvents[4]).toMatchObject({
        first: 0,
        globalFilter: "ah",
        filters: { role: { value: "Mid" }, global: { value: "ah", matchMode: "contains" } },
      });
    });

    it("first set before the total arrives: keeps the requested page", async () => {
      fixture.destroy();
      fixture = TestBed.createComponent(HostComponent);
      host = fixture.componentInstance;
      host.lazy.set(true);
      host.paginator.set(true);
      host.value.set([]);
      host.first.set(5);
      await fixture.whenStable();

      host.value.set(CHAMPIONS);
      host.totalRecords.set(40);
      await fixture.whenStable();
      expect(host.lazyEvents[0]).toMatchObject({ first: 5 });
      expect(host.first()).toBe(5);
      expect(query(".cube-paginator__report")!.textContent!.trim()).toBe("6 - 10 of 40");
    });
  });

  describe('[selectionMode]="single"', () => {
    beforeEach(async () => {
      host.selectionMode.set("single");
      await fixture.whenStable();
    });

    it("by default: makes the table a grid with the first row as its only tab stop", () => {
      expect(query("table")!.getAttribute("role")).toBe("grid");
      expect(query("table")!.getAttribute("aria-multiselectable")).toBeNull();
      expect(bodyRows()[0].getAttribute("tabindex")).toBe("0");
      expect(bodyRows()[1].getAttribute("tabindex")).toBe("-1");
      expect(bodyRows()[0].querySelector(".cube-table__td")!.getAttribute("role")).toBe("gridcell");
    });

    it("row click: selects the row and emits (rowSelect) with its index and the type", async () => {
      bodyRows()[1].click();
      await fixture.whenStable();
      expect(host.selection()).toEqual(expect.objectContaining({ id: 2 }));
      expect(bodyRows()[1].classList).toContain("cube-table__tr--selected");
      expect(bodyRows()[1].getAttribute("aria-selected")).toBe("true");
      expect(host.selectEvents).toEqual([{ row: expect.objectContaining({ id: 2 }), rowIndex: 1, type: "row" }]);
    });

    it("click on the selected row: unselects it and emits (rowUnselect) once", async () => {
      bodyRows()[1].click();
      await fixture.whenStable();

      bodyRows()[1].click();
      await fixture.whenStable();
      expect(host.selection()).toBeNull();
      expect(host.unselectEvents).toHaveLength(1);
    });
  });

  describe('[selectionMode]="multiple"', () => {
    it("click on a selected row: removes only that row", async () => {
      host.selectionMode.set("multiple");
      await fixture.whenStable();

      bodyRows()[0].click();
      bodyRows()[3].click();
      await fixture.whenStable();

      bodyRows()[0].click();
      await fixture.whenStable();
      expect((host.selection() as Champion[]).map((row) => row.id)).toEqual([4]);
    });

    it("Shift+click on another page than the last clicked row: selects only the clicked row", async () => {
      host.selectionMode.set("multiple");
      host.paginator.set(true);
      host.rows.set(3);
      await fixture.whenStable();
      bodyRows()[0].click();
      query<HTMLButtonElement>(".cube-paginator__next")!.click();
      await fixture.whenStable();

      bodyRows()[2].dispatchEvent(new MouseEvent("click", { bubbles: true, shiftKey: true }));
      await fixture.whenStable();
      expect((host.selection() as Champion[]).map((row) => row.id)).toEqual([1, 6]);
    });

    it("Shift+click after a sort: starts the range at the new place of the last clicked row", async () => {
      host.selectionMode.set("multiple");
      await fixture.whenStable();
      bodyRows()[1].click();
      sortButton("Name").click();
      await fixture.whenStable();

      bodyRows()[5].dispatchEvent(new MouseEvent("click", { bubbles: true, shiftKey: true }));
      await fixture.whenStable();
      expect((host.selection() as Champion[]).map((row) => row.name)).toEqual(["Thresh", "Zed"]);
    });
  });

  describe("[rowSelectable]", () => {
    beforeEach(async () => {
      host.selectionMode.set("multiple");
      host.rowSelectable.set((row) => row.id !== 3);
      await fixture.whenStable();
    });

    it("row that fails the check: stays out of the selection", async () => {
      bodyRows()[0].click();
      bodyRows()[2].click();
      bodyRows()[3].click();
      await fixture.whenStable();
      expect((host.selection() as Champion[]).map((row) => row.id)).toEqual([1, 4]);
    });

    it("row that fails the check: is marked as unselectable", () => {
      expect(bodyRows()[2].classList).toContain("cube-table__tr--unselectable");
    });
  });

  describe("[metaKeySelection]", () => {
    beforeEach(async () => {
      host.selectionMode.set("multiple");
      host.metaKeySelection.set(true);
      await fixture.whenStable();

      bodyRows()[0].click();
      bodyRows()[1].click();
      await fixture.whenStable();
    });

    it("plain clicks: replace the selection", () => {
      expect((host.selection() as Champion[]).map((row) => row.id)).toEqual([2]);
    });

    it("Ctrl+click: adds the row", async () => {
      bodyRows()[3].dispatchEvent(new MouseEvent("click", { bubbles: true, ctrlKey: true }));
      await fixture.whenStable();
      expect((host.selection() as Champion[]).map((row) => row.id)).toEqual([2, 4]);
    });

    it("Shift+click: selects the range from the last clicked row", async () => {
      bodyRows()[3].dispatchEvent(new MouseEvent("click", { bubbles: true, ctrlKey: true }));
      await fixture.whenStable();

      bodyRows()[5].dispatchEvent(new MouseEvent("click", { bubbles: true, shiftKey: true }));
      await fixture.whenStable();
      expect((host.selection() as Champion[]).map((row) => row.id)).toEqual([4, 5, 6]);
    });
  });

  describe("[showCheckboxColumn]", () => {
    const rowCheckbox = (index: number): HTMLInputElement => bodyRows()[index].querySelector<HTMLInputElement>(".cube-table__row-checkbox input")!;
    const headerCheckbox = (): HTMLInputElement => query<HTMLInputElement>(".cube-table__header-checkbox input")!;

    beforeEach(async () => {
      host.selectionMode.set("multiple");
      host.showCheckboxColumn.set(true);
      host.paginator.set(true);
      await fixture.whenStable();
    });

    it("row click: renders the table once", async () => {
      const rowClass = jest.fn().mockReturnValue(undefined);

      host.rowClass.set(rowClass);
      await fixture.whenStable();
      rowClass.mockClear();

      bodyRows()[0].click();
      await fixture.whenStable();

      expect(rowClass).toHaveBeenCalledTimes(bodyRows().length);
    });

    it("header checkbox: renders the table once", async () => {
      const rowClass = jest.fn().mockReturnValue(undefined);

      host.rowClass.set(rowClass);
      await fixture.whenStable();
      rowClass.mockClear();

      headerCheckbox().click();
      await fixture.whenStable();

      expect(rowClass).toHaveBeenCalledTimes(bodyRows().length);
    });

    it("row checkbox: selects the row as a checkbox selection under a partly checked header", async () => {
      rowCheckbox(0).click();
      await fixture.whenStable();
      expect((host.selection() as Champion[]).map((row) => row.id)).toEqual([1]);
      expect(host.selectEvents[0].type).toBe("checkbox");
      expect(headerCheckbox().indeterminate).toBe(true);
    });

    it("header checkbox on a partly selected page: selects the page and reports the toggle", async () => {
      rowCheckbox(0).click();
      await fixture.whenStable();

      headerCheckbox().click();
      await fixture.whenStable();
      expect((host.selection() as Champion[]).map((row) => row.id)).toEqual([1, 2, 3, 4, 5]);
      expect(headerCheckbox().checked).toBe(true);
      expect(host.headerToggles).toEqual([true]);
    });

    it("header checkbox on a fully selected page: clears the selection", async () => {
      headerCheckbox().click();
      await fixture.whenStable();

      headerCheckbox().click();
      await fixture.whenStable();
      expect(host.selection()).toEqual([]);
    });

    it("header checkbox with selectAllMode all: selects the rows of every page", async () => {
      host.selectAllMode.set("all");
      await fixture.whenStable();
      headerCheckbox().click();
      await fixture.whenStable();
      expect(host.selection()).toHaveLength(7);
    });

    it("header checkbox with frozen rows: selects them along with the page", async () => {
      const total: Champion = { id: 99, name: "Total", role: "-", winRate: 50, free: false, stats: { games: 4850 } };

      host.frozenValue.set([total]);
      await fixture.whenStable();
      headerCheckbox().click();
      await fixture.whenStable();
      expect((host.selection() as Champion[]).map((row) => row.id)).toEqual([99, 1, 2, 3, 4, 5]);
      expect(headerCheckbox().checked).toBe(true);
    });
  });

  describe("keydown", () => {
    beforeEach(async () => {
      host.selectionMode.set("single");
      await fixture.whenStable();

      bodyRows()[0].focus();
      keydown(bodyRows()[0], "ArrowDown");
      await fixture.whenStable();
    });

    it("arrow keys and End: move the focus between the rows", async () => {
      expect(document.activeElement).toBe(bodyRows()[1]);
      expect(bodyRows()[1].getAttribute("tabindex")).toBe("0");
      expect(bodyRows()[0].getAttribute("tabindex")).toBe("-1");

      keydown(bodyRows()[1], "ArrowDown");
      keydown(bodyRows()[2], "ArrowUp");
      await fixture.whenStable();
      expect(document.activeElement).toBe(bodyRows()[1]);

      keydown(bodyRows()[1], "End");
      await fixture.whenStable();
      expect(document.activeElement).toBe(bodyRows()[6]);
    });

    it("Enter: selects the focused row", async () => {
      keydown(bodyRows()[1], "Enter");
      await fixture.whenStable();
      expect(host.selection()).toEqual(expect.objectContaining({ id: 2 }));
    });

    it("Space on the selected row: unselects it", async () => {
      keydown(bodyRows()[1], "Enter");
      await fixture.whenStable();

      keydown(bodyRows()[1], " ");
      await fixture.whenStable();
      expect(host.selection()).toBeNull();
    });
  });

  describe("[showRowToggler]", () => {
    let toggler: HTMLButtonElement;

    beforeEach(async () => {
      host.showRowToggler.set(true);
      await fixture.whenStable();
      toggler = bodyRows()[0].querySelector<HTMLButtonElement>(".cube-table__row-toggler")!;
    });

    it("by default: adds a column with collapsed togglers", () => {
      expect(headers()).toHaveLength(6);
      expect(toggler.getAttribute("aria-expanded")).toBe("false");
    });

    it("toggler click: expands and reports the row", async () => {
      toggler.click();
      await fixture.whenStable();

      expect(host.expandedRowKeys()).toEqual({ "1": true });
      expect(query(".cube-table__expansion .expansion")!.textContent).toBe("Games of Ahri: 500");
      expect(query(".cube-table__expansion-cell")!.getAttribute("colspan")).toBe("6");
      expect(bodyRows()[0].classList).toContain("cube-table__tr--expanded");
      expect(toggler.getAttribute("aria-expanded")).toBe("true");
      expect(host.expandEvents).toEqual([{ row: expect.objectContaining({ id: 1 }), rowIndex: 0 }]);
    });

    it("second toggler click: collapses and reports the row", async () => {
      toggler.click();
      await fixture.whenStable();

      toggler.click();
      await fixture.whenStable();
      expect(host.expandedRowKeys()).toEqual({});
      expect(query(".cube-table__expansion")).toBeNull();
      expect(host.collapseEvents).toHaveLength(1);
    });
  });

  describe("[(expandedRowKeys)]", () => {
    it("set from outside: expands those rows", async () => {
      host.showRowToggler.set(true);
      host.expandedRowKeys.set({ "3": true });
      await fixture.whenStable();
      expect(query(".expansion")!.textContent).toBe("Games of Ornn: 300");
    });
  });

  describe("toggleRow()", () => {
    it("collapsed row: expands and reports it", async () => {
      const table = fixture.debugElement.children[0].componentInstance as TableComponent<Champion>;
      const row = host.value()[1];

      table.toggleRow(row);
      await fixture.whenStable();
      expect(host.expandedRowKeys()).toEqual({ "2": true });
      expect(host.expandEvents).toEqual([{ row, rowIndex: 1 }]);
    });

    it("expanded row: collapses and reports it", async () => {
      const table = fixture.debugElement.children[0].componentInstance as TableComponent<Champion>;
      const row = host.value()[1];

      table.toggleRow(row);
      await fixture.whenStable();

      table.toggleRow(row);
      await fixture.whenStable();
      expect(host.expandedRowKeys()).toEqual({});
      expect(host.collapseEvents).toEqual([{ row, rowIndex: 1 }]);
    });

    it("copy of a row on another page: reports the row index in the data set", async () => {
      const table = fixture.debugElement.children[0].componentInstance as TableComponent<Champion>;

      host.paginator.set(true);
      host.rows.set(2);
      await fixture.whenStable();

      table.toggleRow({ ...host.value()[4] });
      await fixture.whenStable();
      expect(host.expandedRowKeys()).toEqual({ "5": true });
      expect(host.expandEvents).toEqual([{ row: expect.objectContaining({ id: 5 }), rowIndex: 4 }]);
    });

    it("row the table does not hold: reports row index -1", async () => {
      const table = fixture.debugElement.children[0].componentInstance as TableComponent<Champion>;
      const stranger: Champion = { ...host.value()[0], id: 42 };

      table.toggleRow(stranger);
      await fixture.whenStable();
      expect(host.expandEvents).toEqual([{ row: stranger, rowIndex: -1 }]);
    });
  });

  describe("[dataKey]", () => {
    const expandWithoutDataKey = async (): Promise<void> => {
      host.dataKey.set(null);
      host.showRowToggler.set(true);
      await fixture.whenStable();

      bodyRows()[1].querySelector<HTMLButtonElement>(".cube-table__row-toggler")!.click();
      await fixture.whenStable();
    };

    it("null: identifies the expanded row by object", async () => {
      await expandWithoutDataKey();
      expect(query(".expansion")!.textContent).toBe("Games of Zed: 800");
      const keys = Object.keys(host.expandedRowKeys());

      expect(keys).toHaveLength(1);
      // Not the dataKey value ("2") and not the array position ("1" would be both).
      expect(keys[0]).not.toBe("2");
    });

    it("null with sorted rows: keeps the expansion on the row", async () => {
      await expandWithoutDataKey();

      sortButton("Name").click();
      await fixture.whenStable();
      expect(names()[0]).toBe("Ahri");
      expect(queryAll(".expansion").map((element) => element.textContent)).toEqual(["Games of Zed: 800"]);
      expect(bodyRows()[6].classList).toContain("cube-table__tr--expanded");
    });

    it("null with a prepended row: keeps the expansion on the row", async () => {
      await expandWithoutDataKey();
      const keys = Object.keys(host.expandedRowKeys());

      sortButton("Name").click();
      await fixture.whenStable();

      host.value.set([{ id: 8, name: "Aatrox", role: "Top", winRate: 50, free: false, stats: { games: 1 } }, ...host.value()]);
      await fixture.whenStable();
      expect(queryAll(".expansion").map((element) => element.textContent)).toEqual(["Games of Zed: 800"]);
      expect(host.expandedRowKeys()).toEqual({ [keys[0]]: true });
    });

    it("key with unsafe characters: escapes it for the element id and keeps it in the model", async () => {
      host.dataKey.set((row) => `${row.role} #${row.id}/x`);
      host.showRowToggler.set(true);
      await fixture.whenStable();

      const toggler = bodyRows()[0].querySelector<HTMLButtonElement>(".cube-table__row-toggler")!;

      toggler.click();
      await fixture.whenStable();
      const controls = toggler.getAttribute("aria-controls")!;

      expect(/^[A-Za-z0-9_-]+$/.test(controls)).toBe(true);
      expect(document.getElementById(controls)).toBe(query(".cube-table__expansion"));
      expect(host.expandedRowKeys()).toEqual({ "Mid #1/x": true });
    });
  });

  describe("[resizableColumns]", () => {
    beforeEach(async () => {
      host.resizable.set(true);
      await fixture.whenStable();

      for (const element of queryAll(".cube-table__resizer"))
        element.setPointerCapture = jest.fn();
    });

    const resizer = (index: number): HTMLElement => headers()[index].querySelector<HTMLElement>(".cube-table__resizer")!;
    /** Squeezed to 0px a cell reports 0, so its content sets no lower limit. */
    const mockCellWidth = (width: number): void => {
      jest.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement): number {
        return this.style.width === "0px" ? 0 : width;
      });
    };
    const press = (index: number, clientX: number, button = 0): MouseEvent => {
      const event = new MouseEvent("pointerdown", { bubbles: true, cancelable: true, clientX, button });

      resizer(index).dispatchEvent(event);

      return event;
    };
    const move = (index: number, clientX: number): void => {
      resizer(index).dispatchEvent(new MouseEvent("pointermove", { bubbles: true, clientX }));
    };
    /** jsdom has no pointer capture: the browser fires `lostpointercapture` itself right after the release. */
    const release = (index: number, clientX = 0): void => {
      const element = resizer(index);

      element.dispatchEvent(new MouseEvent("pointerup", { bubbles: true, clientX }));
      element.dispatchEvent(new Event("lostpointercapture"));
    };

    it("press on a handle: gives every column its rendered width and stops stretching the table", async () => {
      mockCellWidth(100);

      press(1, 200);
      await fixture.whenStable();

      expect(query("table")!.classList).toContain("cube-table__table--sized");
      expect(headers().map((header) => header.style.width)).toEqual(["100px", "100px", "100px", "100px", "100px"]);
    });

    it("by default: exposes the resizer as a separator without a width jsdom cannot measure", () => {
      expect(resizer(0).getAttribute("role")).toBe("separator");
      expect(resizer(0).getAttribute("tabindex")).toBe("0");
      expect(resizer(0).getAttribute("aria-valuenow")).toBeNull();
      expect(resizer(0).getAttribute("aria-valuemin")).toBe("40");
    });

    it("measured header cells: announces the width, the minimum and the table width", async () => {
      mockCellWidth(100);
      host.resizable.set(false);
      await fixture.whenStable();
      host.resizable.set(true);
      await fixture.whenStable();

      expect(resizer(0).getAttribute("aria-valuenow")).toBe("100");
      expect(resizer(0).getAttribute("aria-valuemin")).toBe("40");
      expect(resizer(0).getAttribute("aria-valuemax")).toBe("500");
    });

    it("arrow keys: resize by 10px, with Shift by 50px, never below minWidth", async () => {
      mockCellWidth(100);

      keydown(resizer(0), "ArrowRight");
      await fixture.whenStable();
      expect(headers()[0].style.width).toBe("110px");
      expect(resizer(0).getAttribute("aria-valuenow")).toBe("110");

      keydown(resizer(0), "ArrowRight", { shiftKey: true });
      await fixture.whenStable();
      expect(headers()[0].style.width).toBe("160px");

      keydown(resizer(0), "ArrowLeft", { shiftKey: true });
      keydown(resizer(0), "ArrowLeft", { shiftKey: true });
      keydown(resizer(0), "ArrowLeft", { shiftKey: true });
      await fixture.whenStable();
      expect(headers()[0].style.width).toBe("40px");
      expect(host.resizeEvents).toHaveLength(5);
    });

    it("arrow key: emits (columnResize) with the new width", async () => {
      jest.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(100);

      keydown(resizer(0), "ArrowRight");
      await fixture.whenStable();
      expect(host.resizeEvents.at(-1)).toMatchObject({ width: 110, delta: 10, column: expect.objectContaining({ field: "name" }) });
    });

    it("second drag during a drag: finishes the first one", () => {
      press(0, 100);
      move(0, 130);
      press(1, 200);

      expect(host.resizeEvents).toHaveLength(1);
      expect(host.resizeEvents[0]).toMatchObject({ column: expect.objectContaining({ field: "name" }) });
      release(1);
    });

    it("destroyed during a drag: neither throws nor persists the width", async () => {
      host.stateKey.set("champions-destroyed-drag");
      await fixture.whenStable();

      const element = resizer(0);

      press(0, 100);

      expect(() => fixture.destroy()).not.toThrow();
      element.dispatchEvent(new Event("lostpointercapture"));

      // Outputs of a destroyed component never reach the host, so a finished drag only shows in the persisted state.
      expect(sessionStorage.getItem("champions-destroyed-drag")).toBeNull();
    });

    it("minWidth with a unit: stops at the parsed or measured width", async () => {
      host.columns.set([
        { field: "name", header: "Name", minWidth: "120px" },
        { field: "role", header: "Role", minWidth: "10rem" },
      ]);

      await fixture.whenStable();
      // A browser renders a column at least as wide as its minWidth, and a squeezed cell reports only its content.
      const rendered = new Map<HTMLElement, number>([
        [headers()[0], 125],
        [headers()[1], 165],
      ]);

      jest.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement): number {
        return this.style.width === "0px" ? 0 : (rendered.get(this) ?? 100);
      });

      jest.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ width: 160 } as DOMRect);

      keydown(resizer(0), "ArrowLeft");
      await fixture.whenStable();
      expect(headers()[0].style.width).toBe("120px");

      keydown(resizer(1), "ArrowLeft");
      await fixture.whenStable();
      expect(headers()[1].style.width).toBe("160px");
    });

    it("pointer drag: resizes the column while it runs and emits (columnResize) with the final width", async () => {
      jest.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(100);

      press(0, 100);
      move(0, 130);
      await fixture.whenStable();
      expect(headers()[0].style.width).toBe("130px");
      expect(query("cube-table")!.classList).toContain("cube-table--resizing");

      release(0, 130);
      await fixture.whenStable();
      expect(host.resizeEvents.at(-1)).toMatchObject({ width: 130, delta: 30 });
    });

    it("press without a move: emits no (columnResize)", async () => {
      press(0, 100);
      release(0, 100);
      await fixture.whenStable();
      expect(host.resizeEvents).toHaveLength(0);
    });

    it("drag back to the start width: emits no (columnResize)", async () => {
      jest.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(100);

      press(0, 100);
      move(0, 130);
      move(0, 100);
      release(0, 100);
      await fixture.whenStable();
      expect(host.resizeEvents).toHaveLength(0);
    });

    it("move after the release: keeps the width", async () => {
      jest.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(100);

      press(0, 100);
      move(0, 130);
      release(0, 130);
      move(0, 300);
      await fixture.whenStable();
      expect(headers()[0].style.width).toBe("130px");
      expect(query("cube-table")!.classList).not.toContain("cube-table--resizing");
    });

    it("move of a second press after the first one ended: keeps the width", async () => {
      jest.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(100);

      press(0, 100);
      press(1, 200);
      release(0, 100);
      move(1, 230);
      await fixture.whenStable();
      expect(headers()[1].style.width).not.toBe("130px");
    });

    it("right press without a release: leaves the press to the browser and starts no resize", async () => {
      jest.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(100);

      const event = press(0, 100, 2);

      move(0, 130);
      await fixture.whenStable();
      expect(event.defaultPrevented).toBe(false);
      expect(query("cube-table")!.classList).not.toContain("cube-table--resizing");
      expect(headers()[0].style.width).not.toBe("130px");
      expect(host.resizeEvents).toHaveLength(0);
    });

    it("header click after a right press without a release: sorts", async () => {
      press(0, 100, 2);
      sortButton("Name").click();
      await fixture.whenStable();
      expect(headers()[0].getAttribute("aria-sort")).toBe("ascending");
    });

    it("header click during a drag: does not sort", async () => {
      press(0, 100);
      sortButton("Name").click();
      await fixture.whenStable();
      expect(headers()[0].getAttribute("aria-sort")).toBe("none");
      release(0, 100);
    });

    it("header click after a drag: sorts", async () => {
      press(0, 100);
      release(0, 100);
      sortButton("Name").click();
      await fixture.whenStable();
      expect(headers()[0].getAttribute("aria-sort")).toBe("ascending");
    });
  });

  describe("[editMode]", () => {
    beforeEach(async () => {
      host.editMode.set("cell");
      await fixture.whenStable();
    });

    const nameCell = (index: number): HTMLTableCellElement => bodyRows()[index].querySelector<HTMLTableCellElement>(".cube-table__td")!;

    it("by default: marks the cells with an editor as editable", () => {
      expect(nameCell(0).classList).toContain("cube-table__td--editable");
    });

    it("cell click: opens the editor", async () => {
      nameCell(0).click();
      await fixture.whenStable();

      const editor = query<HTMLInputElement>(".name-editor")!;

      expect(editor).not.toBeNull();
      expect(nameCell(0).classList).toContain("cube-table__td--editing");
    });

    it("Enter in the editor: commits the value", async () => {
      nameCell(0).click();
      await fixture.whenStable();

      const editor = query<HTMLInputElement>(".name-editor")!;

      setInput(editor, "Ahri Prime");
      await fixture.whenStable();
      keydown(editor, "Enter");
      await fixture.whenStable();

      expect(query(".name-editor")).toBeNull();
      expect(host.value()[0].name).toBe("Ahri Prime");
      expect(nameCell(0).textContent!.trim()).toBe("Ahri Prime");
      expect(host.editEvents).toEqual([{ row: expect.objectContaining({ id: 1 }), rowIndex: 0, field: "name", value: "Ahri Prime" }]);
    });

    it("Escape in the editor: restores the value", async () => {
      nameCell(1).click();
      await fixture.whenStable();
      setInput(query<HTMLInputElement>(".name-editor")!, "Changed");
      await fixture.whenStable();
      keydown(query<HTMLInputElement>(".name-editor")!, "Escape");
      await fixture.whenStable();

      expect(host.value()[1].name).toBe("Zed");
      expect(host.cancelEvents).toHaveLength(1);
      expect(host.editEvents).toHaveLength(0);
    });

    it("Enter on a focused cell: opens the editor and focuses it", async () => {
      nameCell(0).focus();
      keydown(nameCell(0), "Enter");
      await fixture.whenStable();

      expect(document.activeElement).toBe(query(".name-editor"));
      expect(nameCell(0).getAttribute("tabindex")).toBe("-1");
      expect(host.initEvents).toHaveLength(1);
    });

    it("Escape in an editor opened by F2: restores the value and focuses the cell", async () => {
      nameCell(1).focus();
      keydown(nameCell(1), "F2");
      await fixture.whenStable();
      setInput(query<HTMLInputElement>(".name-editor")!, "Changed");
      await fixture.whenStable();

      keydown(query<HTMLInputElement>(".name-editor")!, "Escape");
      await fixture.whenStable();

      expect(host.value()[1].name).toBe("Zed");
      expect(document.activeElement).toBe(nameCell(1));
    });

    it("arrow keys: move from the row into the editable cells and between them", async () => {
      expect(query("table")!.getAttribute("role")).toBe("grid");

      bodyRows()[0].focus();
      keydown(bodyRows()[0], "ArrowRight");
      await fixture.whenStable();
      expect(document.activeElement).toBe(nameCell(0));

      keydown(nameCell(0), "ArrowDown");
      await fixture.whenStable();
      expect(document.activeElement).toBe(nameCell(1));
      expect(bodyRows()[1].getAttribute("tabindex")).toBe("0");

      keydown(nameCell(1), "ArrowLeft");
      await fixture.whenStable();
      expect(document.activeElement).toBe(bodyRows()[1]);
    });

    it("edited row paged away: completes the edit", async () => {
      host.paginator.set(true);
      host.rows.set(2);
      await fixture.whenStable();
      nameCell(1).click();
      await fixture.whenStable();

      query<HTMLButtonElement>(".cube-paginator__next")!.click();
      await fixture.whenStable();

      expect(query(".cube-table__td--editing")).toBeNull();
      expect(host.editEvents).toEqual([expect.objectContaining({ field: "name", rowIndex: 1 })]);
    });

    it("edited row removed from value: closes the editor without an event", async () => {
      nameCell(0).click();
      await fixture.whenStable();

      host.value.set(host.value().slice(1));
      await fixture.whenStable();

      expect(query(".name-editor")).toBeNull();
      expect(host.editEvents).toHaveLength(0);
      expect(host.cancelEvents).toHaveLength(0);
    });

    it("focus leaving the cell: commits the edit", async () => {
      nameCell(1).click();
      await fixture.whenStable();
      nameCell(1).dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: document.body }));
      await fixture.whenStable();
      expect(query(".name-editor")).toBeNull();
      expect(host.editEvents).toHaveLength(1);
    });
  });

  describe("[ariaLabels]", () => {
    it("by default: uses the English texts", async () => {
      host.selectionMode.set("multiple");
      host.showCheckboxColumn.set(true);
      host.loading.set(true);
      await fixture.whenStable();

      expect(query(".cube-table__header-checkbox input")!.getAttribute("aria-label")).toBe("Select all rows");
      expect(bodyRows()[1].querySelector(".cube-table__row-checkbox input")!.getAttribute("aria-label")).toBe("Select row 2");
      expect(queryAll(".cube-table__filter-input")[0].getAttribute("aria-label")).toBe("Filter Name");
      expect(queryAll(".cube-table__filter-select option").map((option) => option.textContent!.trim())).toEqual(["All", "Yes", "No"]);
      expect(query(".cube-table__loading")!.getAttribute("aria-label")).toBe("Loading");
    });

    it("overrides: replaces the texts and fills in the column and the row index", async () => {
      host.ariaLabels.set({
        selectRow: "Zeile {index} auswählen",
        filter: "{column} filtern",
        filterAll: "Alle",
        filterTrue: "Ja",
        filterFalse: "Nein",
        expandRow: "Aufklappen",
      });

      host.selectionMode.set("multiple");
      host.showCheckboxColumn.set(true);
      host.showRowToggler.set(true);
      await fixture.whenStable();

      expect(bodyRows()[0].querySelector(".cube-table__row-checkbox input")!.getAttribute("aria-label")).toBe("Zeile 1 auswählen");
      expect(queryAll(".cube-table__filter-input")[0].getAttribute("aria-label")).toBe("Name filtern");
      expect(queryAll(".cube-table__filter-select option").map((option) => option.textContent!.trim())).toEqual(["Alle", "Ja", "Nein"]);
      expect(bodyRows()[0].querySelector(".cube-table__row-toggler")!.getAttribute("aria-label")).toBe("Aufklappen");
      expect(query(".cube-table__header-checkbox input")!.getAttribute("aria-label")).toBe("Select all rows");
    });
  });

  describe("[paginatorAriaLabels]", () => {
    it("overrides: reach the paginator", async () => {
      host.paginator.set(true);
      host.paginatorAriaLabels.set({ next: "Weiter" });
      await fixture.whenStable();

      expect(query(".cube-paginator__next")!.getAttribute("aria-label")).toBe("Weiter");
    });
  });

  describe("exportCSV()", () => {
    let downloads: string[];
    let createObjectURL: jest.Mock<string, [Blob]>;
    let revokeObjectURL: jest.Mock<void, [string]>;
    let table: TableComponent<Champion>;

    beforeEach(() => {
      downloads = [];
      createObjectURL = jest.fn<string, [Blob]>(() => "blob:champions");
      revokeObjectURL = jest.fn<void, [string]>();

      // jsdom has neither, and the table skips the download without createObjectURL.
      Object.assign(URL, { createObjectURL, revokeObjectURL });
      jest.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement): void {
        downloads.push(this.download);
      });

      table = fixture.debugElement.children[0].componentInstance as TableComponent<Champion>;
    });

    afterEach(() => {
      Reflect.deleteProperty(URL, "createObjectURL");
      Reflect.deleteProperty(URL, "revokeObjectURL");
    });

    it("filename: returns the visible columns as CSV and downloads them with a BOM under that name, releasing the object URL", () => {
      const csv = table.exportCSV({ filename: "champions" });
      const lines = csv.split("\r\n");

      expect(lines[0]).toBe("Name,Role,Win rate,Games,Free");
      expect(lines[1]).toBe("Ahri,Mid,51.2%,500,true");
      expect(lines).toHaveLength(8);
      expect(downloads).toEqual(["champions.csv"]);
      expect(revokeObjectURL).toHaveBeenCalledWith("blob:champions");

      // The CSV is plain ASCII here, so the three extra bytes are the UTF-8 BOM.
      expect(createObjectURL.mock.calls[0][0].size).toBe(csv.length + 3);
    });

    it("selectionOnly with a delimiter: exports the selected rows with it", async () => {
      host.selectionMode.set("multiple");
      host.selection.set([host.value()[5]]);
      await fixture.whenStable();
      expect(table.exportCSV({ selectionOnly: true, delimiter: ";" }).split("\r\n")).toEqual([
        "Name;Role;Win rate;Games;Free",
        "Lee Sin;Jungle;47.9%;1000;false",
      ]);
    });
  });

  describe("[stateKey]", () => {
    const createPagedTable = (): void => {
      fixture.destroy();
      fixture = TestBed.createComponent(HostComponent);
      host = fixture.componentInstance;
      host.stateKey.set("champions-table");
      host.paginator.set(true);
    };
    const changeSortFilterAndPage = async (): Promise<void> => {
      createPagedTable();
      host.rows.set(2);
      await fixture.whenStable();

      sortButton("Name").click();
      await fixture.whenStable();
      setInput(queryAll<HTMLInputElement>(".cube-table__filter-input")[1], "Mid");
      await fixture.whenStable();
      query<HTMLButtonElement>(".cube-paginator__next")!.click();
      await fixture.whenStable();
    };
    const createSelectableTable = async (): Promise<void> => {
      fixture.destroy();
      fixture = TestBed.createComponent(HostComponent);
      host = fixture.componentInstance;
      host.stateKey.set("champions-selection");
      host.selectionMode.set("multiple");
      host.showRowToggler.set(true);
      await fixture.whenStable();
    };
    const selectAndExpand = async (): Promise<void> => {
      bodyRows()[1].click();
      bodyRows()[2].querySelector<HTMLButtonElement>(".cube-table__row-toggler")!.click();
      await fixture.whenStable();
    };

    it("changed sort, filter and page: persists them", async () => {
      await changeSortFilterAndPage();
      const saved = JSON.parse(sessionStorage.getItem("champions-table")!);

      expect(saved).toMatchObject({ sortField: "name", sortOrder: 1, filters: { role: { value: "Mid", matchMode: "equals" } }, first: 2, rows: 2 });
    });

    it("table created with a saved sort, filter and page: restores them and emits (stateRestore)", async () => {
      await changeSortFilterAndPage();
      const saved = JSON.parse(sessionStorage.getItem("champions-table")!);

      createPagedTable();
      await fixture.whenStable();

      expect(host.sortField()).toBe("name");
      expect(host.filters()).toEqual({ role: { value: "Mid", matchMode: "equals" } });
      expect(host.first()).toBe(2);
      expect(host.rows()).toBe(2);
      expect(names()).toEqual(["Zed"]);
      expect(queryAll<HTMLInputElement>(".cube-table__filter-input")[1].value).toBe("Mid");
      expect(host.restoredStates).toEqual([saved]);
    });

    it("selected and expanded rows: persists them and emits (stateSave)", async () => {
      await createSelectableTable();
      await selectAndExpand();
      const saved = JSON.parse(sessionStorage.getItem("champions-selection")!) as TableState<Champion>;

      expect(saved.selection).toEqual([expect.objectContaining({ id: 2 })]);
      expect(saved.expandedRowKeys).toEqual({ "3": true });
      expect(host.savedStates.at(-1)).toMatchObject({ expandedRowKeys: { "3": true } });
    });

    it("storage that refuses the write: keeps the sort and emits no (stateSave)", async () => {
      host.stateKey.set("champions-full");
      await fixture.whenStable();
      jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
        throw new DOMException("Storage is full", "QuotaExceededError");
      });

      sortButton("Name").click();
      await fixture.whenStable();
      expect(host.sortField()).toBe("name");
      expect(host.savedStates).toHaveLength(0);
    });

    it("storage that refuses the write: warns in the log", async () => {
      const warn = jest.spyOn(console, "warn").mockImplementation();

      host.stateKey.set("champions-full");
      await fixture.whenStable();
      jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
        throw new DOMException("Storage is full", "QuotaExceededError");
      });

      sortButton("Name").click();
      await fixture.whenStable();

      expect(warn).toHaveBeenCalledWith(expect.stringContaining("[table] State not saved"), { stateKey: "champions-full" });
    });

    it("saved state that is no JSON: warns in the log and starts fresh", async () => {
      const warn = jest.spyOn(console, "warn").mockImplementation();

      sessionStorage.setItem("champions-broken", "{broken");

      const broken = TestBed.createComponent(HostComponent);

      broken.componentInstance.stateKey.set("champions-broken");
      await broken.whenStable();

      expect(warn).toHaveBeenCalledWith(expect.stringContaining("[table] Saved state ignored"), { stateKey: "champions-broken" });
      expect(broken.componentInstance.restoredStates).toEqual([]);
    });

    it("table created with a saved selection and expansion: restores them", async () => {
      await createSelectableTable();
      await selectAndExpand();
      await createSelectableTable();
      expect((host.selection() as Champion[]).map((row) => row.id)).toEqual([2]);
      expect(bodyRows()[1].classList).toContain("cube-table__tr--selected");
      expect(query(".expansion")!.textContent).toBe("Games of Ornn: 300");
    });

    it("table created with a saved single row in multiple mode: leaves the selection empty", async () => {
      sessionStorage.setItem("champions-selection", JSON.stringify({ selection: { id: 2 } }));

      await createSelectableTable();

      expect(host.selection()).toBeNull();
      expect(queryAll(".cube-table__tr--selected")).toHaveLength(0);
    });

    it("no dataKey: leaves selection and expansion out", async () => {
      await createSelectableTable();

      // Without a dataKey neither selection nor expansion is persisted.
      host.dataKey.set(null);
      await fixture.whenStable();
      await selectAndExpand();
      const withoutKey = JSON.parse(sessionStorage.getItem("champions-selection")!) as TableState<Champion>;

      expect(withoutKey.selection).toBeUndefined();
      expect(withoutKey.expandedRowKeys).toBeUndefined();
    });
  });

  describe("clearState()", () => {
    it("persisted state: removes only that state", async () => {
      host.stateKey.set("champions-clear");
      await fixture.whenStable();
      sortButton("Name").click();
      await fixture.whenStable();
      expect(sessionStorage.getItem("champions-clear")).not.toBeNull();

      const table = fixture.debugElement.children[0].componentInstance as TableComponent<Champion>;

      table.clearState();
      await fixture.whenStable();

      expect(sessionStorage.getItem("champions-clear")).toBeNull();
      expect(host.sortField()).toBe("name");
    });
  });

  describe("reset()", () => {
    let sortEventsBefore: number;
    let table: TableComponent<Champion>;

    beforeEach(async () => {
      host.paginator.set(true);
      host.selectionMode.set("multiple");
      host.showRowToggler.set(true);
      host.stateKey.set("champions-reset");
      await fixture.whenStable();

      sortButton("Name").click();
      bodyRows()[0].click();
      bodyRows()[1].querySelector<HTMLButtonElement>(".cube-table__row-toggler")!.click();
      await fixture.whenStable();
      host.filters.set({ role: { value: "Mid", matchMode: "equals" } });
      host.first.set(5);
      await fixture.whenStable();
      sortEventsBefore = host.sortEvents.length;
      table = fixture.debugElement.children[0].componentInstance as TableComponent<Champion>;
    });

    it("resized columns: stretches the table again", async () => {
      host.resizable.set(true);
      await fixture.whenStable();
      jest.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(100);
      keydown(query<HTMLElement>(".cube-table__resizer")!, "ArrowRight");
      await fixture.whenStable();
      expect(query("table")!.classList).toContain("cube-table__table--sized");

      table.reset();
      await fixture.whenStable();

      expect(query("table")!.classList).not.toContain("cube-table__table--sized");
      expect(query<HTMLElement>(".cube-table__resizer")!.closest("th")!.style.width).toBe("");
    });

    it("open cell edit: completes it", async () => {
      host.editMode.set("cell");
      await fixture.whenStable();
      query<HTMLTableCellElement>(".cube-table__td--editable")!.click();
      await fixture.whenStable();

      table.reset();
      await fixture.whenStable();

      expect(query(".name-editor")).toBeNull();
      expect(host.editEvents).toHaveLength(1);
    });

    it("changed table: restores the untouched table and reports it", async () => {
      expect(sessionStorage.getItem("champions-reset")).not.toBeNull();

      table.reset();
      await fixture.whenStable();

      expect(host.sortField()).toBeNull();
      expect(host.sortOrder()).toBe(0);
      expect(host.filters()).toEqual({});
      expect(host.first()).toBe(0);
      expect(host.selection()).toEqual([]);
      expect(host.expandedRowKeys()).toEqual({});
      expect(query(".cube-table__expansion")).toBeNull();
      expect(names()).toEqual(["Ahri", "Zed", "Ornn", "Jinx", "Thresh"]);
      expect(sessionStorage.getItem("champions-reset")).toBeNull();
      expect(host.sortEvents).toHaveLength(sortEventsBefore + 1);
      expect(host.sortEvents.at(-1)).toEqual({ sortField: null, sortOrder: 0, multiSortMeta: [] });
      expect(host.filteredRows).toHaveLength(7);
    });

    it("search text still waiting for the filter delay: empties the search box", async () => {
      host.showGlobalFilter.set(true);
      host.filterDelay.set(1000);
      await fixture.whenStable();
      setInput(query<HTMLInputElement>(".cube-table__global-filter-input")!, "thr");
      await fixture.whenStable();

      table.reset();
      await fixture.whenStable();
      expect(query<HTMLInputElement>(".cube-table__global-filter-input")!.value).toBe("");
    });
  });
});
