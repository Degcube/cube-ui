import { TemplateRef, inject } from "@angular/core";
import { DialogTemplateContext } from "../../interfaces/dialog";
import { DIALOG_HOST, DialogRef } from "./dialog-ref";

/**
 * A header/footer template inside a component opened through `DialogService` has no `<cube-dialog>` around it (the
 * frame only sees the component's host element), so it hands itself to the frame through the `DialogRef`.
 */
export function registerWithFrame(slot: "headerTemplate" | "footerTemplate", template: TemplateRef<DialogTemplateContext>): void {
  if (inject(DIALOG_HOST, { optional: true }) !== null)
    return;

  inject(DialogRef, { optional: true })?.[slot].set(template);
}
