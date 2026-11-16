import { Injector, TemplateRef, Type, ViewContainerRef } from "@angular/core";
import type { DialogRef } from "../components/dialog/dialog-ref";

export type DialogPosition = "center" | "top";
/** `alertdialog` for prompts that interrupt the user (confirmations, errors); `dialog` for everything else. */
export type DialogRole = "dialog" | "alertdialog";

/** Context of the `cubeDialogHeader` / `cubeDialogFooter` templates inside `<cube-dialog>`: `let-close="close"`. */
export interface DialogTemplateContext {
  close: () => void;
}

/** Context of a template opened through `DialogService.open()`: `let-dialog` (implicit), `let-close="close"`. */
export interface DialogContentContext<TResult = unknown, TData = unknown> {
  $implicit: DialogRef<TResult, TData>;
  dialog: DialogRef<TResult, TData>;
  close: (result?: TResult) => void;
}

export type DialogContent<TResult = unknown, TData = unknown> = Type<unknown> | TemplateRef<DialogContentContext<TResult, TData>>;

/** Defaults match the inputs of `<cube-dialog>`. */
export interface DialogOptions<TData = unknown> {
  header?: string;
  /** Handed to the content through `injectDialogRef().data` (and to a template as `dialog.data`). */
  data?: TData;
  /** Signal inputs to set on the content component (`setInput` per key), for components that know nothing about dialogs. */
  inputs?: Record<string, unknown>;
  /** CSS width of the panel (default: `--cube-dialog-width`, 32rem). */
  width?: string;
  position?: DialogPosition;
  /** `false` shows the dialog without backdrop and focus trap (default true). */
  modal?: boolean;
  /** Shows the close (×) button (default true). */
  closable?: boolean;
  /** Accessible name of the close button (default: the `common.close` text of the language in use). */
  closeLabel?: string;
  closeOnEscape?: boolean;
  closeOnBackdropClick?: boolean;
  role?: DialogRole;
  /** Accessible name when there is no header. */
  ariaLabel?: string;
  /** Overrides the header as the accessible name. */
  ariaLabelledBy?: string;
  ariaDescribedBy?: string;
  /** Extra classes on the `<cube-dialog>` host. */
  hostClass?: string;
  /**
   * Where the dialog is created: inside this view container (its injector and DOM position, e.g. to inherit a scoped
   * theme) instead of `document.body`. The native `<dialog>` is in the top layer either way.
   */
  viewContainerRef?: ViewContainerRef;
  /** Parent injector of the content and the dialog (default: the view container's injector, else the root environment injector). */
  injector?: Injector;
}
