import { JsonPipe } from "@angular/common";
import { ChangeDetectionStrategy, Component, computed, inject } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ButtonComponent, SelectButtonComponent, TableCellTemplateDirective, TableComponent, ToastComponent } from "@cube-ui/components";
import { OrdersLogComponent } from "../../shared/orders/orders-log.component";
import { OrdersServerSwitchComponent } from "../../shared/orders/orders-server-switch.component";
import { ORDER_COLUMNS, ORDER_STATUS_OPTIONS } from "../../shared/orders/orders-table";
import { ORDERS_PAGE_SIZE } from "../../shared/orders/orders.model";
import { OrdersSignalsStore } from "./orders-signals.store";

@Component({
  selector: "cube-state-signals-page",
  imports: [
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
  providers: [OrdersSignalsStore],
  templateUrl: "./state-signals.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StateSignalsPage {
  protected readonly store = inject(OrdersSignalsStore);

  protected readonly pageSize = ORDERS_PAGE_SIZE;
  protected readonly columns = ORDER_COLUMNS;
  protected readonly statusOptions = ORDER_STATUS_OPTIONS;
  protected readonly liveState = computed(() => ({
    query: this.store.query(),
    loading: this.store.loading(),
    loadFailed: this.store.loadFailed(),
    savingIds: this.store.savingIds(),
    total: this.store.total(),
  }));
}
