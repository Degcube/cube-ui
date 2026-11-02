import { ActivatedRoute, ParamMap, Router } from "@angular/router";
import { TableLazyLoadEvent, TableSortOrder } from "@cube-ui/components";
import { Observable, distinctUntilChanged, map } from "rxjs";

export type OrderStatus = "open" | "shipped" | "cancelled";
export type OrderSortField = "customer" | "total";
export type PendingStatuses = ReadonlyMap<number, OrderStatus>;

export interface Order {
  id: number;
  customer: string;
  total: number;
  status: OrderStatus;
}

export interface OrdersPage {
  items: Order[];
  total: number;
}

export interface OrdersQuery {
  status: OrderStatus | null;
  sortField: OrderSortField | null;
  sortOrder: TableSortOrder;
  first: number;
}

export const ORDERS_URL = "/demo-api/orders";
export const ORDERS_PAGE_SIZE = 5;
export const EMPTY_ORDERS_PAGE: OrdersPage = { items: [], total: 0 };

const STATUSES: readonly string[] = ["open", "shipped", "cancelled"];
const SORT_FIELDS: readonly string[] = ["customer", "total"];

/** The URL can be edited by hand, so everything unknown falls back to the default instead of reaching the server. */
export function parseOrdersQuery(params: ParamMap): OrdersQuery {
  const status = params.get("status") ?? "";
  const sortField = params.get("sort") ?? "";
  const sortOrder = Number(params.get("dir"));
  const first = Number(params.get("first"));
  const hasSort = SORT_FIELDS.includes(sortField) && (sortOrder === 1 || sortOrder === -1);

  return {
    status: STATUSES.includes(status) ? (status as OrderStatus) : null,
    sortField: hasSort ? (sortField as OrderSortField) : null,
    sortOrder: hasSort ? sortOrder : 0,
    first: Number.isInteger(first) && first > 0 ? first : 0,
  };
}

export function toOrdersParams({ status, sortField, sortOrder, first }: OrdersQuery): Record<string, string | number> {
  return {
    ...(status ? { status } : {}),
    ...(sortField ? { sort: sortField, dir: sortOrder } : {}),
    ...(first > 0 ? { first } : {}),
  };
}

export function ordersQueryChanges(route: ActivatedRoute): Observable<OrdersQuery> {
  return route.queryParamMap.pipe(
    map(parseOrdersQuery),
    distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
  );
}

export function navigateToOrders(router: Router, route: ActivatedRoute, query: OrdersQuery): void {
  void router.navigate([], { relativeTo: route, queryParams: toOrdersParams(query) });
}

export function tableChanges({ first, sortField, sortOrder }: TableLazyLoadEvent): Partial<OrdersQuery> {
  return { first, sortField: sortField as OrderSortField | null, sortOrder };
}

export function patchOrder(page: OrdersPage, id: number, changes: Partial<Order>): OrdersPage {
  return { ...page, items: page.items.map((order) => (order.id === id ? { ...order, ...changes } : order)) };
}

export function withPendingStatus(pending: PendingStatuses, id: number, status: OrderStatus | null): PendingStatuses {
  const next = new Map(pending);

  if (status)
    next.set(id, status);
  else
    next.delete(id);

  return next;
}

export function applyPendingStatuses(orders: Order[], pending: PendingStatuses): Order[] {
  return orders.map((order) => ({ ...order, status: pending.get(order.id) ?? order.status }));
}
