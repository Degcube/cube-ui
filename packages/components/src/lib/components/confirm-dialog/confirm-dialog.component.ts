import { NgTemplateOutlet } from "@angular/common";
import { ChangeDetectionStrategy, Component, ViewEncapsulation, input, signal } from "@angular/core";
import { ConfirmDialogButton, ConfirmDialogOutcome, ConfirmDialogRequest } from "../../interfaces/confirm";
import { ButtonComponent } from "../button/button.component";
import { injectDialogRef } from "../dialog/dialog-ref";
import { DialogFooterTemplateDirective } from "../dialog/dialog-templates.directive";
import { IconComponent } from "../icon/icon.component";

@Component({
  selector: "cube-confirm-dialog",
  imports: [NgTemplateOutlet, ButtonComponent, DialogFooterTemplateDirective, IconComponent],
  templateUrl: "./confirm-dialog.component.html",
  styleUrl: "./confirm-dialog.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: "cube-confirm-dialog__body",
  },
})
export class ConfirmDialogComponent<T> {
  public readonly request = input.required<ConfirmDialogRequest<T>>();

  /** The button whose `action` is running; the other buttons and every dismiss path are blocked meanwhile. */
  protected readonly pending = signal<ConfirmDialogButton<T> | null>(null);

  private readonly _dialog = injectDialogRef<ConfirmDialogOutcome<T>>();

  protected async onButton(button: ConfirmDialogButton<T>): Promise<void> {
    if (this._dialog.busy() || this._dialog.closing())
      return;

    if (!button.action) {
      this._dialog.close({ kind: "value", value: button.value });

      return;
    }

    this.pending.set(button);
    this._dialog.busy.set(true);
    try {
      await button.action();
      this._dialog.close({ kind: "value", value: button.value });
    } catch (error) {
      this._dialog.close({ kind: "error", error });
    } finally {
      this.pending.set(null);
      this._dialog.busy.set(false);
    }
  }
}
