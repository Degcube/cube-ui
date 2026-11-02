import { HttpClient, httpResource } from "@angular/common/http";
import { Injectable, computed, inject, linkedSignal, signal } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { ActivatedRoute, Router } from "@angular/router";
import { LoggerService, NotificationService, TableLazyLoadEvent, correlationIdOf } from "@cube-ui/components";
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

@Injectable()
export class OrdersSignalsStore {
  private readonly _route = inject(ActivatedRoute);
  private readonly _router = inject(Router);
  private readonly _http = inject(HttpClient);
  private readonly _notifications = inject(NotificationService);
  private readonly _logger = inject(LoggerService).scoped("orders");

  public readonly query = computed<OrdersQuery>(() => parseOrdersQuery(this._params()));
  public readonly orders = computed<Order[]>(() => applyPendingStatuses(this._page().items, this._pendingStatuses()));
  public readonly total = computed<number>(() => this._page().total);
  public readonly loading = computed<boolean>(() => this._resource.isLoading());
  public readonly loadFailed = computed<boolean>(() => this._resource.error() !== undefined);
  public readonly loadErrorReference = computed<string>(() => correlationIdOf(this._resource.error()) ?? "unknown");
  public readonly savingIds = computed<number[]>(() => [...this._pendingStatuses().keys()]);
  private readonly _params = toSignal(this._route.queryParamMap, { requireSync: true });
  private readonly _refreshes = signal(0);
  private readonly _resource = httpResource<OrdersPage>(() => {
    // `resource.reload()` is ignored during a load, but a finished save always needs a list requested after it.
    this._refreshes();

    return { url: ORDERS_URL, params: { ...toOrdersParams(this.query()), rows: ORDERS_PAGE_SIZE } };
  });
  /**
   * Writable, so a confirmed save shows at once, and reset by every response. Keeps the old rows while loading and after a failed load.
   * A linkedSignal only computes when read, so `previous` is the last value a reader saw. The template reads it on every change.
   */
  private readonly _page = linkedSignal<OrdersPage | undefined, OrdersPage>({
    source: () => (this._resource.hasValue() ? this._resource.value() : undefined),
    computation: (loaded, previous) => loaded ?? previous?.value ?? EMPTY_ORDERS_PAGE,
  });
  private readonly _pendingStatuses = signal<PendingStatuses>(new Map());

  public isSaving(id: number): boolean {
    return this._pendingStatuses().has(id);
  }

  public setStatus(status: OrderStatus | null): void {
    navigateToOrders(this._router, this._route, { ...this.query(), status, first: 0 });
  }

  public onTableChange(event: TableLazyLoadEvent): void {
    navigateToOrders(this._router, this._route, { ...this.query(), ...tableChanges(event) });
  }

  public reload(): void {
    this._refreshes.update((count) => count + 1);
  }

  /** Shows the new status on top of the server rows, so a list response during the save cannot undo it and a failed save only has to drop it. */
  public async updateStatus(order: Order, status: OrderStatus): Promise<void> {
    if (this.isSaving(order.id))
      return;

    this._pendingStatuses.update((pending) => withPendingStatus(pending, order.id, status));

    this._logger.debug("Saving order status", { orderId: order.id, status });

    try {
      await firstValueFrom(this._http.patch<Order>(`${ORDERS_URL}/${order.id}`, { status }));

      this._page.update((page) => patchOrder(page, order.id, { status }));

      this._logger.info("Order status saved", { orderId: order.id, status });

      // The order can have left the current filter, so the server decides what the page shows now.
      this.reload();
    } catch (error) {
      this._logger.error("Order status not saved", error, { orderId: order.id, status, correlationId: correlationIdOf(error) });
      this._notifications.error("Order not saved", `Reference ${correlationIdOf(error) ?? "unknown"}`, { key: "orders" });
    } finally {
      this._pendingStatuses.update((pending) => withPendingStatus(pending, order.id, null));
    }
  }
}
