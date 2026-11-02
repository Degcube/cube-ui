import { ChangeDetectionStrategy, Component, TemplateRef, ViewContainerRef, inject, signal, viewChild } from "@angular/core";
import { ButtonComponent, ConfirmService, NotificationService, ToastComponent } from "@cube-ui/components";
import { wait } from "./confirm-dialog.helpers";
import { SaveAnswer } from "./confirm-dialog.types";

@Component({
  selector: "cube-confirm-dialog-page",
  imports: [ButtonComponent, ToastComponent],
  templateUrl: "./confirm-dialog.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmDialogPage {
  protected readonly confirm = inject(ConfirmService);
  protected readonly notifications = inject(NotificationService);
  private readonly _viewContainerRef = inject(ViewContainerRef);

  protected readonly result = signal<string>("-");
  protected readonly files = ["report-2026.pdf", "budget.xlsx", "notes.md"];

  private readonly _fileList = viewChild.required<TemplateRef<unknown>>("fileList");

  protected async basic(): Promise<void> {
    const accepted = await this.confirm.confirm({ header: "Publish article?", message: "It becomes visible to every reader immediately." });

    this.result.set(`confirm() → ${accepted}`);
  }

  protected async danger(): Promise<void> {
    const accepted = await this.confirm.confirm({
      header: "Delete project?",
      message: "All 12 files and their history are removed.\nThis cannot be undone.",
      severity: "danger",
      accept: { label: "Delete", icon: "trash" },
    });

    this.result.set(`danger confirm() → ${accepted}`);
  }

  protected async warn(): Promise<void> {
    const accepted = await this.confirm.confirm({
      header: "Leave page?",
      message: "Your draft has unsaved changes.",
      severity: "warn",
      accept: "Leave",
      reject: "Stay",
    });

    this.result.set(`warn confirm() → ${accepted}`);
  }

  protected async asyncAction(): Promise<void> {
    try {
      const accepted = await this.confirm.confirm({
        header: "Archive order #4711?",
        message: "The order is archived on the server while the dialog waits.",
        accept: { label: "Archive", action: () => wait(1500) },
      });

      this.result.set(`async action → ${accepted}`);
    } catch (error) {
      this.result.set(`async action failed: ${String(error)}`);
    }
  }

  protected async failingAction(): Promise<void> {
    try {
      await this.confirm.confirm({
        header: "Send invoice?",
        message: "The action rejects after a second; the promise rejects too.",
        severity: "info",
        accept: { label: "Send", action: () => wait(1000).then(() => Promise.reject(new Error("Mail server unreachable"))) },
      });

      this.result.set("failing action → accepted?!");
    } catch (error) {
      this.notifications.error("Not sent", error instanceof Error ? error.message : String(error));
      this.result.set("failing action → rejected");
    }
  }

  protected async alert(): Promise<void> {
    await this.confirm.alert({ header: "Export finished", message: "Your download starts in a moment.", severity: "info" });
    this.result.set("alert() → closed");
  }

  protected async choose(): Promise<void> {
    const answer = await this.confirm.choose<SaveAnswer>({
      header: "Unsaved changes",
      message: "Save the document before closing it?",
      choices: [
        { label: "Save", value: "save", variant: "primary" },
        { label: "Don't save", value: "discard", variant: "danger", outlined: true },
      ],
      closable: true,
    });

    this.result.set(`choose() → ${answer === null ? "null (dismissed)" : answer}`);
  }

  protected async options(): Promise<void> {
    const accepted = await this.confirm.confirm({
      header: "Top position, wider, dismissable",
      message: "Escape, the backdrop and the × all dismiss this one.",
      position: "top",
      width: "36rem",
      closable: true,
      closeOnBackdropClick: true,
      icon: null,
    });

    this.result.set(`options → ${accepted}`);
  }

  protected async template(): Promise<void> {
    const accepted = await this.confirm.confirm({
      header: "Delete 3 files?",
      content: this._fileList(),
      severity: "danger",
      accept: "Delete",
      viewContainerRef: this._viewContainerRef,
    });

    this.result.set(`template → ${accepted}`);
  }

  protected async nested(): Promise<void> {
    const first = await this.confirm.confirm({ header: "Level 1", message: "Open a second dialog on top of this one?" });

    if (!first) {
      this.result.set("nested → stopped at level 1");

      return;
    }

    const second = await this.confirm.confirm({ header: "Level 2", message: "Dialogs stack; Escape closes the top one only.", severity: "info" });

    this.result.set(`nested → level 2 ${second}`);
  }

  protected async german(): Promise<void> {
    this.confirm.configure({ acceptLabel: "Ja", rejectLabel: "Nein", okLabel: "Verstanden", closeLabel: "Schließen" });
    const accepted = await this.confirm.confirm({ header: "Sprache", message: "Die Labels kommen jetzt aus configure()." });

    this.result.set(`configure() → ${accepted}`);
  }

  protected resetDefaults(): void {
    this.confirm.configure({ acceptLabel: undefined, rejectLabel: undefined, okLabel: undefined, closeLabel: undefined });
    this.result.set("defaults reset");
  }
}
