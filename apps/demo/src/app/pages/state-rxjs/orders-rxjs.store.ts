import { HttpClient } from "@angular/common/http";
import { Injectable, inject } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { ActivatedRoute, Router } from "@angular/router";
import { LoggerService, NotificationService, TableLazyLoadEvent, correlationIdOf } from "@cube-ui/components";
import { BehaviorSubject, Observable, Subject, catchError, combineLatest, map, merge, of, scan, startWith, switchMap } from "rxjs";
import {
  EMPTY_ORDERS_PAGE,
  ORDERS_PAGE_SIZE,
  ORDERS_URL,
  Order,
  OrderStatus,
  OrdersPage,
  OrdersQuery,
  PendingStatuses,
  applyPendingStatuses,
  navigateToOrders,
  ordersQueryChanges,
  parseOrdersQuery,
  patchOrder,
  tableChanges,
  toOrdersParams,
  withPendingStatus,
} from "../../shared/orders/orders.model";

interface OrdersRxjsState {
  page: OrdersPage;
  loading: boolean;
  loadError: unknown;
  pendingStatuses: PendingStatuses;
}

export interface OrdersViewModel {
  query: OrdersQuery;
  orders: Order[];
  total: number;
  loading: boolean;
  loadFailed: boolean;
  loadErrorReference: string;
  savingIds: number[];
}

type OrdersEvent =
  | { type: "loadStarted" }
  | { type: "loaded"; page: OrdersPage }
  | { type: "loadFailed"; error: unknown }
  | { type: "saveStarted"; id: number; status: OrderStatus }
  | { type: "saveSucceeded"; id: number; status: OrderStatus }
  | { type: "saveFailed"; id: number };

const INITIAL_STATE: OrdersRxjsState = { page: EMPTY_ORDERS_PAGE, loading: true, loadError: undefined, pendingStatuses: new Map() };

function reduce(state: OrdersRxjsState, event: OrdersEvent): OrdersRxjsState {
  switch (event.type) {
    case "loadStarted":
      return { ...state, loading: true, loadError: undefined };
    case "loaded":
      return { ...state, loading: false, page: event.page };
    case "loadFailed":
      return { ...state, loading: false, loadError: event.error };
    case "saveStarted":
      return { ...state, pendingStatuses: withPendingStatus(state.pendingStatuses, event.id, event.status) };
    case "saveSucceeded":
      return {
        ...state,
        page: patchOrder(state.page, event.id, { status: event.status }),
        pendingStatuses: withPendingStatus(state.pendingStatuses, event.id, null),
      };
    case "saveFailed":
      return { ...state, pendingStatuses: withPendingStatus(state.pendingStatuses, event.id, null) };
  }
}

function toViewModel(query: OrdersQuery, { page, loading, loadError, pendingStatuses }: OrdersRxjsState): OrdersViewModel {
  return {
    query,
    orders: applyPendingStatuses(page.items, pendingStatuses),
    total: page.total,
    loading,
    loadFailed: loadError !== undefined,
    loadErrorReference: correlationIdOf(loadError) ?? "unknown",
    savingIds: [...pendingStatuses.keys()],
  };
}

@Injectable()
export class OrdersRxjsStore {
  private readonly _route = inject(ActivatedRoute);
  private readonly _router = inject(Router);
  private readonly _http = inject(HttpClient);
  private readonly _notifications = inject(NotificationService);
  private readonly _logger = inject(LoggerService).scoped("orders");

  private readonly _reload$ = new Subject<void>();
  private readonly _events$ = new Subject<OrdersEvent>();
  private readonly _state$ = new BehaviorSubject<OrdersRxjsState>(INITIAL_STATE);
  private readonly _query$ = ordersQueryChanges(this._route);

  public readonly vm$: Observable<OrdersViewModel> = combineLatest([this._query$, this._state$]).pipe(map(([query, state]) => toViewModel(query, state)));

  constructor() {
    // `switchMap` drops the response of an outdated request.
    const loads$ = combineLatest([this._query$, this._reload$.pipe(startWith(undefined))]).pipe(switchMap(([query]) => this._load(query)));

    merge(loads$, this._events$).pipe(scan(reduce, INITIAL_STATE), takeUntilDestroyed()).subscribe(this._state$);
  }

  public setStatus(status: OrderStatus | null): void {
    navigateToOrders(this._router, this._route, { ...this._currentQuery(), status, first: 0 });
  }

  public onTableChange(event: TableLazyLoadEvent): void {
    navigateToOrders(this._router, this._route, { ...this._currentQuery(), ...tableChanges(event) });
  }

  public reload(): void {
    this._reload$.next();
  }

  /** Shows the new status on top of the server rows, so a list response during the save cannot undo it and a failed save only has to drop it. */
  public updateStatus(order: Order, status: OrderStatus): void {
    if (this._state$.value.pendingStatuses.has(order.id))
      return;

    this._logger.debug("Saving order status", { orderId: order.id, status });
    this._events$.next({ type: "saveStarted", id: order.id, status });

    // Not bound to the store: a save the user started finishes even after they left the page.
    this._http.patch<Order>(`${ORDERS_URL}/${order.id}`, { status }).subscribe({
      next: () => {
        this._logger.info("Order status saved", { orderId: order.id, status });
        this._events$.next({ type: "saveSucceeded", id: order.id, status });

        // The order can have left the current filter, so the server decides what the page shows now.
        this.reload();
      },
      error: (error: unknown) => {
        this._logger.error("Order status not saved", error, { orderId: order.id, status, correlationId: correlationIdOf(error) });
        this._events$.next({ type: "saveFailed", id: order.id });
        this._notifications.error("Order not saved", `Reference ${correlationIdOf(error) ?? "unknown"}`, { key: "orders" });
      },
    });
  }

  private _currentQuery(): OrdersQuery {
    return parseOrdersQuery(this._route.snapshot.queryParamMap);
  }

  private _load(query: OrdersQuery): Observable<OrdersEvent> {
    return this._http.get<OrdersPage>(ORDERS_URL, { params: { ...toOrdersParams(query), rows: ORDERS_PAGE_SIZE } }).pipe(
      map((page): OrdersEvent => ({ type: "loaded", page })),
      catchError((error: unknown) => of<OrdersEvent>({ type: "loadFailed", error })),
      startWith<OrdersEvent>({ type: "loadStarted" }),
    );
  }
}
