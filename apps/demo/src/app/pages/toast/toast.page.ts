import { ChangeDetectionStrategy, Component, inject, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import {
  ButtonComponent,
  DialogComponent,
  DialogFooterTemplateDirective,
  IconComponent,
  NotificationService,
  SelectButtonComponent,
  SelectOption,
  ToastComponent,
  ToastMessageTemplateDirective,
  ToastMessageWithId,
  ToastPosition,
  ToastSameIdMode,
  ToastSeverity,
} from "@degcube/cube-ui";
import { isUpload } from "./toast.helpers";
import { UploadInfo } from "./toast.types";

@Component({
  selector: "cube-toast-page",
  imports: [
    FormsModule,
    ButtonComponent,
    DialogComponent,
    DialogFooterTemplateDirective,
    IconComponent,
    SelectButtonComponent,
    ToastComponent,
    ToastMessageTemplateDirective,
  ],
  templateUrl: "./toast.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToastPage {
  protected readonly notifications = inject(NotificationService);

  protected readonly severities: ToastSeverity[] = ["success", "info", "warn", "error", "secondary", "contrast"];
  protected readonly positions: SelectOption<ToastPosition>[] = [
    { label: "Top left", value: "top-left" },
    { label: "Top center", value: "top-center" },
    { label: "Top right", value: "top-right" },
    { label: "Bottom left", value: "bottom-left" },
    { label: "Bottom center", value: "bottom-center" },
    { label: "Bottom right", value: "bottom-right" },
    { label: "Center", value: "center" },
  ];

  protected readonly position = signal<ToastPosition>("bottom-right");
  protected readonly lastClosed = signal<string>("-");
  protected readonly dialogOpen = signal<boolean>(false);

  private _step = 0;
  private _stickyId: string | null = null;

  protected showStep(sameIdMode: ToastSameIdMode): void {
    this.notifications.info(`Step ${++this._step}`, `Added with ${sameIdMode}`, { id: "steps", sameIdMode });
  }

  protected show(severity: ToastSeverity): void {
    this.notifications.show({ severity, summary: `${severity[0].toUpperCase()}${severity.slice(1)}`, detail: `A ${severity} message.` });
  }

  protected showSticky(): void {
    this._stickyId = this.notifications.warn("Sticky", "Stays until you close it (or click “Dismiss sticky”).", { sticky: true });
  }

  protected dismissSticky(): void {
    if (this._stickyId)
      this.notifications.dismiss(this._stickyId);

    this._stickyId = null;
  }

  protected showLongLife(): void {
    this.notifications.info("Ten seconds", "This one lives for 10 s.", { life: 10_000 });
  }

  protected showMultiple(): void {
    this.notifications.showAll([
      { severity: "success", summary: "Saved", detail: "Profile updated." },
      { severity: "info", summary: "Synced", detail: "3 items synchronised." },
      { severity: "warn", summary: "Quota", detail: "80 % of your storage is used." },
    ]);
  }

  protected showNotClosable(): void {
    this.notifications.show({ severity: "secondary", summary: "No close button", detail: "Auto-dismisses only.", closable: false, icon: "clock" });
  }

  protected showPositioned(position: ToastPosition | ToastPosition[] | null): void {
    if (position === null || Array.isArray(position))
      return;

    this.position.set(position);
    this.notifications.show({ key: "positioned", severity: "info", summary: position, detail: "A keyed toast with its own position.", life: 2500 });
  }

  protected showCustom(): void {
    const data: UploadInfo = { file: "report.pdf", progress: 100 };

    this.notifications.show({ key: "custom", severity: "success", summary: "Upload complete", data, sticky: true });
  }

  protected configureDefaults(): void {
    this.notifications.configure({ life: 2000, lifeBySeverity: { error: 8000 } });
    this.notifications.error("Error", "Stays for 8 s.");
    this.notifications.info("Info", "Gone after 2 s.");
  }

  protected resetDefaults(): void {
    this.notifications.configure({ life: undefined, lifeBySeverity: undefined });
    this.notifications.info("Defaults reset", "Back to the life input of the toast.");
  }

  protected uploadOf(message: ToastMessageWithId): UploadInfo | null {
    return isUpload(message.data) ? message.data : null;
  }

  protected onClosed(message: ToastMessageWithId): void {
    this.lastClosed.set(`${message.id} (${message.summary ?? "no summary"})`);
  }
}
