import { provideHttpClient } from "@angular/common/http";
import { HttpTestingController, TestRequest, provideHttpClientTesting } from "@angular/common/http/testing";
import { ChangeDetectionStrategy, Component, Injector } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { Router, convertToParamMap, provideRouter } from "@angular/router";
import { MemoryLogSink, NotificationService, TableLazyLoadEvent, provideCubeDiagnostics } from "@cube-ui/components";
import { take } from "rxjs";
import { OrdersRxjsStore, OrdersViewModel } from "../../pages/state-rxjs/orders-rxjs.store";
import { OrdersSliceStore } from "../../pages/state-signal-slice/orders-slice.store";
import { OrdersSignalStore } from "../../pages/state-signal-store/orders-signal-store.store";
import { OrdersSignalsStore } from "../../pages/state-signals/orders-signals.store";
import { ORDERS_PAGE_SIZE, ORDERS_URL, Order, OrderStatus, OrdersQuery, parseOrdersQuery } from "./orders.model";

/** The stores have different APIs, so each one gets a small adapter and all of them run the same tests. */
interface StoreHarness {
  query(): OrdersQuery;
  orders(): Order[];
  total(): number;
  loading(): boolean;
  loadFailed(): boolean;
  savingIds(): number[];
  setStatus(status: OrderStatus | null): void;
  onTableChange(event: TableLazyLoadEvent): void;
  reload(): void;
  updateStatus(order: Order, status: OrderStatus): void;
}

/** The stores are provided per page, so they end with this host as they do with a page. */
@Component({
  template: "",
  providers: [OrdersSignalsStore, OrdersSignalStore, OrdersSliceStore, OrdersRxjsStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class OrdersPageHost {}

function sliceHarness(injector: Injector): StoreHarness {
  const store = injector.get(OrdersSliceStore);
  const { state } = store;

  return {
    query: () => state.query(),
    orders: () => state.orders(),
    total: () => state.total(),
    loading: () => state.loading(),
    loadFailed: () => state.loadFailed(),
    savingIds: () => state.savingIds(),
    setStatus: (status) => store.setStatus(status),
    onTableChange: (event) => store.onTableChange(event),
    reload: () => void state.reload(),
    updateStatus: (order, status) => void state.updateStatus({ order, status }),
  };
}

function rxjsHarness(injector: Injector): StoreHarness {
  const store = injector.get(OrdersRxjsStore);
  const vm = (): OrdersViewModel => {
    let current!: OrdersViewModel;

    store.vm$.pipe(take(1)).subscribe((value) => (current = value));

    return current;
  };

  return {
    query: () => vm().query,
    orders: () => vm().orders,
    total: () => vm().total,
    loading: () => vm().loading,
    loadFailed: () => vm().loadFailed,
    savingIds: () => vm().savingIds,
    setStatus: (status) => store.setStatus(status),
    onTableChange: (event) => store.onTableChange(event),
    reload: () => store.reload(),
    updateStatus: (order, status) => store.updateStatus(order, status),
  };
}

describe("parseOrdersQuery()", () => {
  it("valid query: reads it", () => {
    const params = convertToParamMap({ status: "shipped", sort: "total", dir: "-1", first: "10" });

    expect(parseOrdersQuery(params)).toEqual({ status: "shipped", sortField: "total", sortOrder: -1, first: 10 });
  });

  it("unknown values: falls back to the defaults", () => {
    const params = convertToParamMap({ status: "lost", sort: "password", dir: "1", first: "-5" });

    expect(parseOrdersQuery(params)).toEqual({ status: null, sortField: null, sortOrder: 0, first: 0 });
  });

  it("sort without a direction: ignores the sort", () => {
    expect(parseOrdersQuery(convertToParamMap({ sort: "total" })).sortField).toBeNull();
  });
});

describe.each<[string, (injector: Injector) => StoreHarness]>([
  ["signals", (injector) => injector.get(OrdersSignalsStore)],
  ["NgRx SignalStore", (injector) => injector.get(OrdersSignalStore)],
  ["signalSlice", sliceHarness],
  ["RxJS", rxjsHarness],
])("Orders store with %s", (_, createHarness) => {
  let fixture: ComponentFixture<OrdersPageHost>;
  let http: HttpTestingController;
  let router: Router;
  let store: StoreHarness;
  let toastError: jest.SpyInstance;

  const order = (id: number, status: OrderStatus = "open"): Order => ({ id, customer: `Customer ${id}`, total: 10 * id, status });
  const settle = async (): Promise<void> => {
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
  };
  const list = (): TestRequest => http.expectOne((request) => request.method === "GET" && request.url === ORDERS_URL);
  const save = (id: number): TestRequest => http.expectOne((request) => request.method === "PATCH" && request.url === `${ORDERS_URL}/${id}`);
  const load = async (...items: Order[]): Promise<void> => {
    await settle();
    list().flush({ items, total: items.length });
    await settle();
  };
  const statuses = (): OrderStatus[] => store.orders().map((item) => item.status);

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), provideCubeDiagnostics({ sinks: [MemoryLogSink], minLevel: "debug" })],
    });

    fixture = TestBed.createComponent(OrdersPageHost);
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    store = createHarness(fixture.debugElement.injector);
    toastError = jest.spyOn(TestBed.inject(NotificationService), "error");
  });

  afterEach(() => http.verify());

  describe("first load", () => {
    it("by default: is loading until the response brings rows and total", async () => {
      await settle();
      expect(store.loading()).toBe(true);
      expect(store.orders()).toEqual([]);

      list().flush({ items: [order(1)], total: 12 });
      await settle();
      expect(store.loading()).toBe(false);
      expect(store.orders()).toEqual([order(1)]);
      expect(store.total()).toBe(12);
    });
  });

  describe("URL", () => {
    it("query params: requests the page they describe", async () => {
      await settle();
      list().flush({ items: [], total: 0 });

      await router.navigate([], { queryParams: { status: "open", sort: "total", dir: 1, first: 5 } });
      await settle();

      const request = list();
      const { params } = request.request;

      expect(params.get("status")).toBe("open");
      expect(params.get("sort")).toBe("total");
      expect(params.get("dir")).toBe("1");
      expect(params.get("first")).toBe("5");
      expect(params.get("rows")).toBe(String(ORDERS_PAGE_SIZE));
      request.flush({ items: [], total: 0 });
      await settle();
    });

    it("moved on during a request: drops the outdated response", async () => {
      await settle();

      const outdated = list();

      await router.navigate([], { queryParams: { status: "open" } });
      await settle();
      expect(outdated.cancelled).toBe(true);
      list().flush({ items: [order(2)], total: 1 });
      await settle();
      expect(store.orders()).toEqual([order(2)]);
    });
  });

  describe("onTableChange()", () => {
    it("new page and sort: writes them to the URL, which loads again", async () => {
      await load(order(1));

      store.onTableChange({ first: 5, rows: 5, sortField: "customer", sortOrder: -1, multiSortMeta: [], filters: {}, globalFilter: null });
      await settle();
      expect(router.url).toBe("/?sort=customer&dir=-1&first=5");
      expect(store.query().first).toBe(5);
      list().flush({ items: [], total: 0 });
      await settle();
    });
  });

  describe("setStatus()", () => {
    it("on a later page: goes back to the first page", async () => {
      await load(order(1));
      await router.navigate([], { queryParams: { first: 10 } });
      await settle();
      list().flush({ items: [order(1)], total: 1 });
      await settle();

      store.setStatus("shipped");
      await settle();
      expect(router.url).toBe("/?status=shipped");
      list().flush({ items: [], total: 0 });
      await settle();
    });

    it("rows loaded: keeps them visible during the next load", async () => {
      await load(order(1));
      expect(store.orders()).toEqual([order(1)]);

      store.setStatus("open");
      await settle();
      expect(store.loading()).toBe(true);
      expect(store.orders()).toEqual([order(1)]);
      list().flush({ items: [], total: 0 });
      await settle();
    });
  });

  describe("reload()", () => {
    it("load fails: keeps the rows with the failure flag", async () => {
      await load(order(1));
      expect(store.orders()).toEqual([order(1)]);

      store.reload();
      await settle();
      list().flush(null, { status: 503, statusText: "Service Unavailable" });
      await settle();
      expect(store.loadFailed()).toBe(true);
      expect(store.orders()).toEqual([order(1)]);
    });

    it("after a failed load: recovers with the new rows", async () => {
      await load(order(1));

      store.reload();
      await settle();
      list().flush(null, { status: 503, statusText: "Service Unavailable" });
      await settle();

      store.reload();
      await settle();
      list().flush({ items: [order(2)], total: 1 });
      await settle();
      expect(store.loadFailed()).toBe(false);
      expect(store.orders()).toEqual([order(2)]);
    });
  });

  describe("updateStatus()", () => {
    it("save succeeds: shows the new status as saving until the answer ends the saving state", async () => {
      await load(order(1));

      store.updateStatus(order(1), "shipped");
      expect(statuses()).toEqual(["shipped"]);
      expect(store.savingIds()).toEqual([1]);

      save(1).flush(order(1, "shipped"));
      await settle();
      expect(store.savingIds()).toEqual([]);
      expect(statuses()).toEqual(["shipped"]);
      list().flush({ items: [order(1, "shipped")], total: 1 });
      await settle();
    });

    it("save succeeds: logs the start and the saved status", async () => {
      await load(order(1));

      store.updateStatus(order(1), "shipped");
      save(1).flush(order(1, "shipped"));
      await settle();
      list().flush({ items: [order(1, "shipped")], total: 1 });
      await settle();

      expect(TestBed.inject(MemoryLogSink).entries()).toEqual([
        expect.objectContaining({ level: "debug", scope: "orders", message: "Saving order status", context: { orderId: 1, status: "shipped" } }),
        expect.objectContaining({ level: "info", scope: "orders", message: "Order status saved", context: { orderId: 1, status: "shipped" } }),
      ]);
    });

    it("save fails: logs the error with the order", async () => {
      await load(order(1));

      store.updateStatus(order(1), "shipped");
      save(1).flush(null, { status: 503, statusText: "Service Unavailable" });
      await settle();

      expect(TestBed.inject(MemoryLogSink).entries().at(-1)).toMatchObject({
        level: "error",
        scope: "orders",
        message: "Order status not saved",
        error: { message: expect.stringContaining("503") },
        context: { orderId: 1, status: "shipped" },
      });
    });

    it("save succeeds on a filtered page: lets the server decide what the page shows", async () => {
      await settle();
      list().flush({ items: [], total: 0 });
      await router.navigate([], { queryParams: { status: "open" } });
      await load(order(1), order(2));

      store.updateStatus(order(1), "shipped");
      save(1).flush(order(1, "shipped"));
      await settle();
      list().flush({ items: [order(2)], total: 1 });
      await settle();
      expect(store.orders()).toEqual([order(2)]);
    });

    it("save fails: rolls back the status and reports it in a toast", async () => {
      await load(order(1));

      store.updateStatus(order(1), "shipped");
      save(1).flush(null, { status: 503, statusText: "Service Unavailable" });
      await settle();

      expect(statuses()).toEqual(["open"]);
      expect(store.savingIds()).toEqual([]);
      expect(toastError).toHaveBeenCalledWith("Order not saved", "Reference unknown", { key: "orders" });
    });

    it("one of two saves fails: rolls back only that order", async () => {
      await load(order(1), order(2));

      store.updateStatus(order(1), "shipped");
      store.updateStatus(order(2), "cancelled");
      save(1).flush(null, { status: 503, statusText: "Service Unavailable" });
      await settle();
      expect(statuses()).toEqual(["open", "cancelled"]);

      save(2).flush(order(2, "cancelled"));
      await settle();
      list().flush({ items: [order(1), order(2, "cancelled")], total: 2 });
      await settle();
    });

    it("list response during a save: keeps the status being saved", async () => {
      await load(order(1), order(2));

      store.updateStatus(order(1), "shipped");
      store.updateStatus(order(2), "cancelled");
      save(1).flush(order(1, "shipped"));
      await settle();
      list().flush({ items: [order(1, "shipped"), order(2)], total: 2 });
      await settle();
      expect(statuses()).toEqual(["shipped", "cancelled"]);

      save(2).flush(order(2, "cancelled"));
      await settle();
      list().flush({ items: [order(1, "shipped"), order(2, "cancelled")], total: 2 });
      await settle();
      expect(statuses()).toEqual(["shipped", "cancelled"]);
    });

    it("save ends during another load: requests the list again", async () => {
      await load(order(1));

      store.updateStatus(order(1), "shipped");
      await router.navigate([], { queryParams: { status: "open" } });
      await settle();

      const outdated = list();

      save(1).flush(order(1, "shipped"));
      await settle();
      expect(outdated.cancelled).toBe(true);
      list().flush({ items: [], total: 0 });
      await settle();
      expect(store.orders()).toEqual([]);
    });

    it("page left during a save: finishes the request", async () => {
      await load(order(1));

      store.updateStatus(order(1), "shipped");
      fixture.destroy();

      const request = save(1);

      expect(request.cancelled).toBe(false);
      request.flush(order(1, "shipped"));
      await settle();
    });

    it("page left during a save that fails: still reports it in a toast", async () => {
      await load(order(1));

      store.updateStatus(order(1), "shipped");
      fixture.destroy();
      save(1).flush(null, { status: 503, statusText: "Service Unavailable" });
      await settle();

      expect(toastError).toHaveBeenCalledWith("Order not saved", "Reference unknown", { key: "orders" });
    });

    it("order being saved: ignores a second change", async () => {
      await load(order(1));

      store.updateStatus(order(1), "shipped");
      store.updateStatus(order(1), "cancelled");
      expect(statuses()).toEqual(["shipped"]);

      save(1).flush(order(1, "shipped"));
      await settle();
      list().flush({ items: [order(1, "shipped")], total: 1 });
      await settle();
    });
  });
});
