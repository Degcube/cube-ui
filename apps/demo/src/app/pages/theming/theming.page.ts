import { ChangeDetectionStrategy, Component } from "@angular/core";
import { ButtonComponent, InputTextComponent, SelectComponent } from "@cube-ui/components";
import { ROLES } from "../../shared/demo-data";

@Component({
  selector: "cube-theming-page",
  imports: [ButtonComponent, InputTextComponent, SelectComponent],
  templateUrl: "./theming.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ThemingPage {
  protected readonly roles = ROLES;
}
