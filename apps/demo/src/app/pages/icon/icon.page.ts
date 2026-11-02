import { ChangeDetectionStrategy, Component, computed, inject, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { CUBE_ICONS, CubeIconName, IconComponent, InputTextComponent, NotificationService } from "@cube-ui/components";

@Component({
  selector: "cube-icon-page",
  imports: [FormsModule, IconComponent, InputTextComponent],
  templateUrl: "./icon.page.html",
  styleUrl: "./icon.page.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IconPage {
  private readonly _notifications = inject(NotificationService);

  protected readonly names = Object.keys(CUBE_ICONS) as CubeIconName[];
  protected readonly filter = signal("");
  protected readonly filtered = computed(() => {
    const term = this.filter().trim().toLowerCase();

    return term ? this.names.filter((name) => name.includes(term)) : this.names;
  });

  protected async copy(name: CubeIconName): Promise<void> {
    const snippet = `<cube-icon name="${name}" />`;

    try {
      await navigator.clipboard.writeText(snippet);
      this._notifications.success("Copied", snippet, { life: 1500 });
    } catch {
      this._notifications.info(name, snippet, { life: 2500 });
    }
  }
}
