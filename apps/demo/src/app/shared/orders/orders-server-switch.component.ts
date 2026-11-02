import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ToggleSwitchComponent } from "@cube-ui/components";
import { setOrdersServerDown } from "../demo-orders-api.interceptor";

@Component({
  selector: "cube-orders-server-switch",
  imports: [FormsModule, ToggleSwitchComponent],
  template: `<cube-toggle-switch label="Server down" [ngModel]="down()" (ngModelChange)="setDown($event)" />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrdersServerSwitchComponent {
  protected readonly down = signal<boolean>(false);

  constructor() {
    inject(DestroyRef).onDestroy(() => setOrdersServerDown(false));
  }

  protected setDown(down: boolean): void {
    this.down.set(down);
    setOrdersServerDown(down);
  }
}
