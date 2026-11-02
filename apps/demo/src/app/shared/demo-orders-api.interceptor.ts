import { HttpErrorResponse, HttpInterceptorFn, HttpRequest, HttpResponse } from "@angular/common/http";
import { of, switchMap, throwError, timer } from "rxjs";
import { Order, OrderSortField, OrderStatus, OrdersPage } from "./orders/orders.model";

const ORDERS_URL = /^\/demo-api\/orders(?:\/(\d+))?$/;
const READ_DELAY_MS = 400;
const WRITE_DELAY_MS = 900;
const CUSTOMERS = ["Ann Becker", "Ben Fischer", "Clara Hahn", "David Klein", "Eva Lang", "Felix Maier", "Greta Neumann", "Hannes Otto"];
const STATUSES: OrderStatus[] = ["open", "open", "shipped", "cancelled"];
const orders: Order[] = Array.from({ length: 17 }, (_, index) => ({
  id: 1001 + index,
  customer: CUSTOMERS[index % CUSTOMERS.length],
  total: 19.9 + ((index * 37) % 240),
  status: STATUSES[index % STATUSES.length],
}));

let serverDown = false;

export function setOrdersServerDown(down: boolean): void {
  serverDown = down;
}

function readOrders({ params }: HttpRequest<unknown>): OrdersPage {
  const status = params.get("status");
  const sortField = params.get("sort") as OrderSortField | null;
  const direction = Number(params.get("dir"));
  const first = Number(params.get("first") ?? 0);
  const rows = Number(params.get("rows"));
  const matches = orders.filter((order) => status === null || order.status === status);

  if (sortField)
    matches.sort((a, b) => direction * (sortField === "total" ? a.total - b.total : a.customer.localeCompare(b.customer)));

  return { items: matches.slice(first, first + rows), total: matches.length };
}

function writeOrder(id: number, { status }: Pick<Order, "status">): Order | undefined {
  const order = orders.find((candidate) => candidate.id === id);

  if (order)
    order.status = status;

  return order;
}

/** Stands in for a backend on the state pages. Registered behind `diagnosticsInterceptor`, so its requests are logged like real ones. */
export const demoOrdersApiInterceptor: HttpInterceptorFn = (request, next) => {
  const match = ORDERS_URL.exec(request.url);

  if (!match)
    return next(request);

  const url = request.urlWithParams;
  const isWrite = request.method === "PATCH";

  return timer(isWrite ? WRITE_DELAY_MS : READ_DELAY_MS).pipe(
    switchMap(() => {
      if (serverDown)
        return throwError(() => new HttpErrorResponse({ status: 503, url }));

      const body = isWrite ? writeOrder(Number(match[1]), request.body as Pick<Order, "status">) : readOrders(request);

      return of(new HttpResponse({ status: 200, url, body }));
    }),
  );
};
