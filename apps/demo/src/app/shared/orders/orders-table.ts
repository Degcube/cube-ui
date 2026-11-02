import { SelectOption, TableColumn } from "@cube-ui/components";
import { Order, OrderStatus } from "./orders.model";

export const ORDER_COLUMNS: TableColumn<Order>[] = [
  { field: "id", header: "Order", width: "5rem" },
  { field: "customer", header: "Customer", sortable: true },
  { field: "total", header: "Total", width: "8rem", sortable: true, align: "right", format: (_, order): string => `${order.total.toFixed(2)} €` },
  { field: "status", header: "Status", width: "19rem" },
];

export const ORDER_STATUS_OPTIONS: SelectOption<OrderStatus>[] = [
  { label: "Open", value: "open" },
  { label: "Shipped", value: "shipped" },
  { label: "Cancelled", value: "cancelled" },
];
