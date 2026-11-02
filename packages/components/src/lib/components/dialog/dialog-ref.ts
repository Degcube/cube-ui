import { InjectionToken, Signal, TemplateRef, WritableSignal, inject, signal } from "@angular/core";
import type { DialogTemplateContext } from "../../interfaces/dialog";

export class DialogRef<TResult = unknown, TData = unknown> {
  /** Header template registered by a `cubeDialogHeader` inside the content (set by the directive, read by the dialog frame). */
  public readonly headerTemplate: WritableSignal<TemplateRef<DialogTemplateContext> | null> = signal(null);
  /** Footer template registered by a `cubeDialogFooter` inside the content (set by the directive, read by the dialog frame). */
  public readonly footerTemplate: WritableSignal<TemplateRef<DialogTemplateContext> | null> = signal(null);
  /** Blocks Escape, backdrop clicks and the close button while true, like the `busy` input of `<cube-dialog>`. */
  public readonly busy: WritableSignal<boolean> = signal(false);
  /** Resolves when the dialog is gone: with the value passed to `close()`, or `undefined` when it was dismissed. */
  public readonly closed: Promise<TResult | undefined>;

  private readonly _closing = signal(false);
  /** True from the moment the dialog starts closing, however that happens. */
  public readonly closing: Signal<boolean> = this._closing.asReadonly();

  private _resolve!: (result: TResult | undefined) => void;
  private _result: TResult | undefined;

  /** @internal Created by `DialogService`. */
  constructor(
    public readonly data: TData,
    private readonly _requestClose: () => void,
  ) {
    this.closed = new Promise((resolve) => (this._resolve = resolve));
  }

  /** Closes the dialog (after its leave animation) and resolves `closed` with `result`. Only the first close counts. */
  public close(result?: TResult): void {
    if (this._closing())
      return;

    this._closing.set(true);
    this._result = result;
    this._requestClose();
  }

  /** @internal Called by `DialogService` once the dialog is gone. */
  public settle(): void {
    this._closing.set(true);
    this._resolve(this._result);
  }
}

/** Typed access to the dialog handle from inside a content component: `private readonly _dialog = injectDialogRef<User, EditUserData>();` */
export function injectDialogRef<TResult = void, TData = unknown>(): DialogRef<TResult, TData> {
  return inject(DialogRef) as DialogRef<TResult, TData>;
}

/** Provided by `<cube-dialog>`: lets its content templates know they are direct content of a dialog frame. */
export const DIALOG_HOST = new InjectionToken<true>("CUBE_DIALOG_HOST");

/** The handle of a dialog frame created by `DialogService`; only the frame itself sees it (not the content, not nested dialogs). */
export const DIALOG_FRAME_REF = new InjectionToken<DialogRef>("CUBE_DIALOG_FRAME_REF");
