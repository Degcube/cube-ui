import { AsyncPipe, JsonPipe } from "@angular/common";
import { ChangeDetectionStrategy, Component, inject } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ButtonComponent, SelectButtonComponent, TableCellTemplateDirective, TableComponent, ToastComponent } from "@cube-ui/components";
import { OrdersLogComponent } from "../../shared/orders/orders-log.component";
import { OrdersServerSwitchComponent } from "../../shared/orders/orders-server-switch.component";
import { ORDER_COLUMNS, ORDER_STATUS_OPTIONS } from "../../shared/orders/orders-table";
import { ORDERS_PAGE_SIZE } from "../../shared/orders/orders.model";
import { OrdersRxjsStore } from "./orders-rxjs.store";

@Component({
  selector: "cube-state-rxjs-page",
  imports: [
    AsyncPipe,
    JsonPipe,
    FormsModule,
    ButtonComponent,
    SelectButtonComponent,
    TableCellTemplateDirective,
    TableComponent,
    ToastComponent,
    OrdersLogComponent,
    OrdersServerSwitchComponent,
  ],
  providers: [OrdersRxjsStore],
  templateUrl: "./state-rxjs.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StateRxjsPage {
  protected readonly store = inject(OrdersRxjsStore);

  protected readonly pageSize = ORDERS_PAGE_SIZE;
  protected readonly columns = ORDER_COLUMNS;
  protected readonly statusOptions = ORDER_STATUS_OPTIONS;
}
