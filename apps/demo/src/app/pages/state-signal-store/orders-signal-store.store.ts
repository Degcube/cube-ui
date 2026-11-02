import { HttpClient, httpResource } from "@angular/common/http";
import { computed, inject, linkedSignal } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { ActivatedRoute, Router } from "@angular/router";
import { LoggerService, NotificationService, TableLazyLoadEvent, correlationIdOf } from "@cube-ui/components";
import { patchState, signalStore, withComputed, withLinkedState, withMethods, withProps, withState } from "@ngrx/signals";
import { firstValueFrom } from "rxjs";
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
  parseOrdersQuery,
  patchOrder,
  tableChanges,
  toOrdersParams,
  withPendingStatus,
} from "../../shared/orders/orders.model";

/**
 * Feature store with NgRx SignalStore. Members starting with `_` stay private to the store, and `patchState` only works from inside it.
 * `withLinkedState` keeps the last rows while loading and after an error, and makes them writable, so a confirmed save shows at once.
 */
export const OrdersSignalStore = signalStore(
  withState({ _pendingStatuses: new Map() as PendingStatuses, _refreshes: 0 }),
  withProps(() => {
    const route = inject(ActivatedRoute);

    return {
      _route: route,
      _router: inject(Router),
      _http: inject(HttpClient),
      _notifications: inject(NotificationService),
      _logger: inject(LoggerService).scoped("orders"),
      _params: toSignal(route.queryParamMap, { requireSync: true }),
    };
  }),
  withComputed(({ _params, _pendingStatuses }) => ({
    query: computed<OrdersQuery>(() => parseOrdersQuery(_params())),
    savingIds: computed<number[]>(() => [..._pendingStatuses().keys()]),
  })),
  withProps(({ query, _refreshes }) => ({
    _resource: httpResource<OrdersPage>(() => {
      // `resource.reload()` is ignored during a load, but a finished save always needs a list requested after it.
      _refreshes();

      return { url: ORDERS_URL, params: { ...toOrdersParams(query()), rows: ORDERS_PAGE_SIZE } };
    }),
  })),
  withLinkedState(({ _resource }) => ({
    _page: linkedSignal<OrdersPage | undefined, OrdersPage>({
      source: () => (_resource.hasValue() ? _resource.value() : undefined),
      computation: (loaded, previous) => loaded ?? previous?.value ?? EMPTY_ORDERS_PAGE,
    }),
  })),
  withComputed(({ _page, _pendingStatuses, _resource }) => ({
    orders: computed<Order[]>(() => applyPendingStatuses(_page().items, _pendingStatuses())),
    total: computed<number>(() => _page().total),
    loading: computed<boolean>(() => _resource.isLoading()),
    loadFailed: computed<boolean>(() => _resource.error() !== undefined),
    loadErrorReference: computed<string>(() => correlationIdOf(_resource.error()) ?? "unknown"),
  })),
  withMethods((store) => ({
    reload: (): void => patchState(store, ({ _refreshes }) => ({ _refreshes: _refreshes + 1 })),
  })),
  withMethods((store) => ({
    isSaving: (id: number): boolean => store._pendingStatuses().has(id),
    setStatus: (status: OrderStatus | null): void => navigateToOrders(store._router, store._route, { ...store.query(), status, first: 0 }),
    onTableChange: (event: TableLazyLoadEvent): void => navigateToOrders(store._router, store._route, { ...store.query(), ...tableChanges(event) }),
    /** Shows the new status on top of the server rows, so a list response during the save cannot undo it and a failed save only has to drop it. */
    updateStatus: async (order: Order, status: OrderStatus): Promise<void> => {
      if (store._pendingStatuses().has(order.id))
        return;

      patchState(store, ({ _pendingStatuses }) => ({ _pendingStatuses: withPendingStatus(_pendingStatuses, order.id, status) }));

      store._logger.debug("Saving order status", { orderId: order.id, status });

      try {
        await firstValueFrom(store._http.patch<Order>(`${ORDERS_URL}/${order.id}`, { status }));

        patchState(store, ({ _page }) => ({ _page: patchOrder(_page, order.id, { status }) }));

        store._logger.info("Order status saved", { orderId: order.id, status });

        // The order can have left the current filter, so the server decides what the page shows now.
        store.reload();
      } catch (error) {
        store._logger.error("Order status not saved", error, { orderId: order.id, status, correlationId: correlationIdOf(error) });
        store._notifications.error("Order not saved", `Reference ${correlationIdOf(error) ?? "unknown"}`, { key: "orders" });
      } finally {
        patchState(store, ({ _pendingStatuses }) => ({ _pendingStatuses: withPendingStatus(_pendingStatuses, order.id, null) }));
      }
    },
  })),
);
