import { Injectable, inject } from "@angular/core";
import { ButtonVariant } from "../components/button/button.types";
import { ConfirmDialogComponent } from "../components/confirm-dialog/confirm-dialog.component";
import { DialogRef } from "../components/dialog/dialog-ref";
import { CubeIconName } from "../helpers/icons";
import { withoutUndefined } from "../helpers/without-undefined";
import {
  AlertOptions,
  ChooseOptions,
  ConfirmButton,
  ConfirmDefaults,
  ConfirmDialogButton,
  ConfirmDialogOptions,
  ConfirmDialogOutcome,
  ConfirmDialogRequest,
  ConfirmOptions,
  ConfirmSeverity,
} from "../interfaces/confirm";
import { DialogService } from "./dialog.service";
import { TextsService } from "./texts.service";

type ResolvedDefaults = Required<Omit<ConfirmDefaults, "width">> & Pick<ConfirmDefaults, "width">;
type LabelDefaults = "acceptLabel" | "rejectLabel" | "okLabel" | "closeLabel";
type ButtonDefaults<T> = Pick<ConfirmDialogButton<T>, "label" | "variant" | "value">;

const DEFAULTS: Omit<ResolvedDefaults, LabelDefaults> = {
  closable: false,
  closeOnEscape: true,
  closeOnBackdropClick: false,
  position: "center",
};

const ACCEPT_VARIANTS: Record<ConfirmSeverity, ButtonVariant> = { info: "primary", warn: "warning", danger: "danger" };
const SEVERITY_ICONS: Record<ConfirmSeverity, CubeIconName> = { info: "info", warn: "alert-triangle", danger: "alert-circle" };
let nextId = 0;

@Injectable({ providedIn: "root" })
export class ConfirmService {
  private readonly _dialogs = inject(DialogService);
  private readonly _texts = inject(TextsService).texts;

  private readonly _refs = new Set<Pick<DialogRef, "busy" | "close">>();
  private _overrides: ConfirmDefaults = {};

  private get _defaults(): ResolvedDefaults {
    const { confirm, common } = this._texts();

    return { ...DEFAULTS, acceptLabel: confirm.accept, rejectLabel: confirm.reject, okLabel: confirm.ok, closeLabel: common.close, ...this._overrides };
  }

  /** Merges application-wide defaults, e.g. `configure({ acceptLabel: "Ja", rejectLabel: "Nein", position: "top" })`; `undefined` restores a key. */
  public configure(defaults: ConfirmDefaults): void {
    this._overrides = withoutUndefined({ ...this._overrides, ...defaults });
  }

  /** Resolves `false` for reject and for every dismissal (Escape, backdrop, close button). */
  public confirm(options: ConfirmOptions): Promise<boolean> {
    const { severity } = options;
    const reject = this._button(options.reject, { label: this._defaults.rejectLabel, variant: "default", value: false });
    const accept = this._button(options.accept, { label: this._defaults.acceptLabel, variant: this._acceptVariant(severity), value: true });

    // Enter must not trigger a destructive action by accident: danger dialogs start on the reject button.
    return this._open(options, this._withFocus([reject, accept], severity === "danger" ? 0 : 1), false);
  }

  /** Resolves when the dialog is closed, however that happens. */
  public alert(options: AlertOptions): Promise<void> {
    const ok = this._button<void>(options.ok, { label: this._defaults.okLabel, variant: this._acceptVariant(options.severity), value: undefined });

    return this._open(options, this._withFocus([ok], 0), undefined);
  }

  /** Resolves `null` when the dialog is dismissed. */
  public choose<T>(options: ChooseOptions<T>): Promise<T | null> {
    const choices = options.choices.map((choice) =>
      this._button<T | null>(choice, { label: choice.label, variant: choice.variant ?? "default", value: choice.value }),
    );

    return this._open<T | null>(options, this._withFocus(choices, 0), null);
  }

  /** The promises resolve with the dismiss value (`false`, `undefined` or `null`). Dialogs with a running button action stay open. */
  public dismissAll(): void {
    this._refs.forEach((ref) => {
      if (!ref.busy())
        ref.close();
    });
  }

  private async _open<T>(options: ConfirmDialogOptions, buttons: readonly ConfirmDialogButton<T>[], dismissValue: T): Promise<T> {
    const { header, message, content, severity, icon, ...frame } = options;
    const id = ++nextId;
    const headerId = `cube-confirm-dialog-header-${id}`;
    const messageId = `cube-confirm-dialog-message-${id}`;
    const hasMessage = Boolean(message || content);
    const request: ConfirmDialogRequest<T> = {
      header,
      message,
      content,
      icon: icon === undefined ? (severity ? SEVERITY_ICONS[severity] : "help-circle") : icon,
      headerId,
      messageId,
      buttons,
    };

    const ref = this._dialogs.open<ConfirmDialogOutcome<T>>(ConfirmDialogComponent, {
      ...this._defaults,
      ...withoutUndefined(frame),
      role: "alertdialog",
      hostClass: severity ? `cube-confirm-dialog cube-confirm-dialog--${severity}` : "cube-confirm-dialog",
      // Without a header the message is all there is to name the dialog, and naming it twice would have it read twice.
      ariaLabelledBy: header ? headerId : hasMessage ? messageId : undefined,
      ariaDescribedBy: header && hasMessage ? messageId : undefined,
      inputs: { request },
    });

    this._refs.add(ref);
    const outcome = await ref.closed;

    this._refs.delete(ref);

    if (outcome === undefined)
      return dismissValue;

    if (outcome.kind === "value")
      return outcome.value;

    throw outcome.error;
  }

  private _button<T>(spec: string | ConfirmButton | undefined, defaults: ButtonDefaults<T>): ConfirmDialogButton<T> {
    const button: ConfirmButton = typeof spec === "string" ? { label: spec } : (spec ?? {});

    return {
      label: button.label ?? defaults.label,
      icon: button.icon ?? null,
      variant: button.variant ?? defaults.variant,
      outlined: button.outlined ?? false,
      autofocus: button.autofocus ?? false,
      action: button.action,
      value: defaults.value,
    };
  }

  private _withFocus<T>(buttons: ConfirmDialogButton<T>[], fallbackIndex: number): ConfirmDialogButton<T>[] {
    if (buttons.some((button) => button.autofocus))
      return buttons;

    return buttons.map((button, index) => (index === fallbackIndex ? { ...button, autofocus: true } : button));
  }

  private _acceptVariant(severity: ConfirmSeverity | undefined): ButtonVariant {
    return severity ? ACCEPT_VARIANTS[severity] : "primary";
  }
}
