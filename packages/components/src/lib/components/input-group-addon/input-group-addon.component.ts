import { ChangeDetectionStrategy, Component, ViewEncapsulation } from "@angular/core";

@Component({
  selector: "cube-input-group-addon",
  templateUrl: "./input-group-addon.component.html",
  styleUrl: "./input-group-addon.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: "cube-input-group-addon",
  },
})
export class InputGroupAddonComponent {}
