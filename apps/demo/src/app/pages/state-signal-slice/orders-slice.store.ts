import { HttpClient } from "@angular/common/http";
import { Injectable, Signal, inject } from "@angular/core";
import { ActivatedRoute, Router } from "@angular/router";
import { LoggerService, NotificationService, TableLazyLoadEvent, correlationIdOf } from "@cube-ui/components";
import { signalSlice } from "ngxtension/signal-slice";
import { Observable, Subject, catchError, combineLatest, filter, map, mergeMap, of, shareReplay, startWith, switchMap, tap } from "rxjs";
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

interface OrdersSliceState {
  query: OrdersQuery;
  page: OrdersPage;
  loading: boolean;
  loadError: unknown;
  pendingStatuses: PendingStatuses;
}

interface OrderUpdate {
  order: Order;
  status: OrderStatus;
}

@Injectable()
export class OrdersSliceStore {
  private readonly _route = inject(ActivatedRoute);
  private readonly _router = inject(Router);
  private readonly _http = inject(HttpClient);
  private readonly _notifications = inject(NotificationService);
  private readonly _logger = inject(LoggerService).scoped("orders");

  private readonly _reload$ = new Subject<void>();
  private readonly _query$ = ordersQueryChanges(this._route);

  public readonly state = signalSlice({
    initialState: {
      query: parseOrdersQuery(this._route.snapshot.queryParamMap),
      page: EMPTY_ORDERS_PAGE,
      loading: true,
      loadError: undefined,
      pendingStatuses: new Map(),
    } as OrdersSliceState,
    sources: [
      this._query$.pipe(map((query) => ({ query }))),
      // `switchMap` drops the response of an outdated request.
      combineLatest([this._query$, this._reload$.pipe(startWith(undefined))]).pipe(switchMap(([query]) => this._load(query))),
    ],
    actionSources: {
      reload: this._reload$,
      updateStatus: (state, update$: Observable<OrderUpdate>) =>
        update$.pipe(
          filter(({ order }) => !state().pendingStatuses.has(order.id)),
          mergeMap(({ order, status }) => this._save(state, order, status)),
        ),
    },
    selectors: (state) => ({
      orders: (): Order[] => applyPendingStatuses(state.page().items, state.pendingStatuses()),
      savingIds: (): number[] => [...state.pendingStatuses().keys()],
      total: (): number => state.page().total,
      loadFailed: (): boolean => state.loadError() !== undefined,
      loadErrorReference: (): string => correlationIdOf(state.loadError()) ?? "unknown",
    }),
  });

  public setStatus(status: OrderStatus | null): void {
    navigateToOrders(this._router, this._route, { ...this.state.query(), status, first: 0 });
  }

  public onTableChange(event: TableLazyLoadEvent): void {
    navigateToOrders(this._router, this._route, { ...this.state.query(), ...tableChanges(event) });
  }

  private _load(query: OrdersQuery): Observable<Partial<OrdersSliceState>> {
    return this._http.get<OrdersPage>(ORDERS_URL, { params: { ...toOrdersParams(query), rows: ORDERS_PAGE_SIZE } }).pipe(
      map((page) => ({ page, loading: false })),
      catchError((loadError: unknown) => of({ loadError, loading: false })),
      startWith({ loading: true, loadError: undefined }),
    );
  }

  /** Shows the new status on top of the server rows, so a list response during the save cannot undo it and a failed save only has to drop it. */
  private _save(state: Signal<OrdersSliceState>, order: Order, status: OrderStatus): Observable<Partial<OrdersSliceState>> {
    this._logger.debug("Saving order status", { orderId: order.id, status });

    return this._http.patch<Order>(`${ORDERS_URL}/${order.id}`, { status }).pipe(
      // The order can have left the current filter, so the server decides what the page shows now.
      tap(() => {
        this._logger.info("Order status saved", { orderId: order.id, status });
        this._reload$.next();
      }),
      map(() => ({ page: patchOrder(state().page, order.id, { status }), pendingStatuses: withPendingStatus(state().pendingStatuses, order.id, null) })),
      catchError((error: unknown) => {
        this._logger.error("Order status not saved", error, { orderId: order.id, status, correlationId: correlationIdOf(error) });
        this._notifications.error("Order not saved", `Reference ${correlationIdOf(error) ?? "unknown"}`, { key: "orders" });

        return of({ pendingStatuses: withPendingStatus(state().pendingStatuses, order.id, null) });
      }),
      // signalSlice unsubscribes with the page. `refCount: false` keeps the request alive, so a save the user started still finishes.
      shareReplay({ bufferSize: 1, refCount: false }),
      startWith({ pendingStatuses: withPendingStatus(state().pendingStatuses, order.id, status) }),
    );
  }
}
