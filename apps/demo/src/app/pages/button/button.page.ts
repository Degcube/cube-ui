import { ChangeDetectionStrategy, Component, signal } from "@angular/core";
import { ButtonComponent, ButtonVariant } from "@cube-ui/components";
import { Tab } from "./button.types";

@Component({
  selector: "cube-button-page",
  imports: [ButtonComponent],
  templateUrl: "./button.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ButtonPage {
  protected readonly variants: ButtonVariant[] = ["default", "primary", "secondary", "success", "warning", "info", "danger", "ghost", "text", "link"];
  protected readonly severities: ButtonVariant[] = ["default", "primary", "secondary", "success", "warning", "info", "danger"];
  protected readonly tabs: Tab[] = ["overview", "stats", "matches"];
  protected readonly clickCount = signal(0);
  protected readonly activeTab = signal<Tab>("overview");
  protected readonly saving = signal(false);

  protected save(): void {
    this.saving.set(true);
    setTimeout(() => this.saving.set(false), 1500);
  }
}
