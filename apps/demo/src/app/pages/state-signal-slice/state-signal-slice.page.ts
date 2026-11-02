import { JsonPipe } from "@angular/common";
import { ChangeDetectionStrategy, Component, computed, inject } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ButtonComponent, SelectButtonComponent, TableCellTemplateDirective, TableComponent, ToastComponent } from "@cube-ui/components";
import { OrdersLogComponent } from "../../shared/orders/orders-log.component";
import { OrdersServerSwitchComponent } from "../../shared/orders/orders-server-switch.component";
import { ORDER_COLUMNS, ORDER_STATUS_OPTIONS } from "../../shared/orders/orders-table";
import { ORDERS_PAGE_SIZE } from "../../shared/orders/orders.model";
import { OrdersSliceStore } from "./orders-slice.store";

@Component({
  selector: "cube-state-signal-slice-page",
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
  providers: [OrdersSliceStore],
  templateUrl: "./state-signal-slice.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StateSignalSlicePage {
  protected readonly store = inject(OrdersSliceStore);

  protected readonly state = this.store.state;
  protected readonly pageSize = ORDERS_PAGE_SIZE;
  protected readonly columns = ORDER_COLUMNS;
  protected readonly statusOptions = ORDER_STATUS_OPTIONS;
  protected readonly liveState = computed(() => ({
    query: this.state.query(),
    loading: this.state.loading(),
    loadFailed: this.state.loadFailed(),
    savingIds: this.state.savingIds(),
    total: this.state.total(),
  }));
}
