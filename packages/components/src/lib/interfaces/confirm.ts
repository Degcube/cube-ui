import { TemplateRef } from "@angular/core";
import { ButtonVariant } from "../components/button/button.types";
import { CubeIconName } from "../helpers/icons";
import { DialogOptions } from "./dialog";

/** Tints the icon and the accept button; `danger` also moves the initial focus to the reject button. */
export type ConfirmSeverity = "info" | "warn" | "danger";

/** Every field is optional: the service fills in label, variant and focus. */
export interface ConfirmButton {
  label?: string;
  icon?: CubeIconName | null;
  variant?: ButtonVariant;
  outlined?: boolean;
  /**
   * Runs when the button is pressed. The dialog stays open with a spinner on the button (and Escape / backdrop blocked)
   * until the returned promise settles; a rejection closes the dialog and rejects the promise returned by the service.
   */
  action?: () => unknown;
  /** Receives the initial focus (default: the accept button, or the reject button when `severity` is `danger`). */
  autofocus?: boolean;
}

/** A button of `ConfirmService.choose()`: the promise resolves with `value` when it is pressed. */
export interface ConfirmChoice<T> extends ConfirmButton {
  label: string;
  value: T;
}

/**
 * Unlike in `DialogOptions`, `width` defaults to `--cube-confirm-dialog-width` (28rem) and `closable` to false: the reject
 * button is the way out.
 */
export interface ConfirmDialogOptions extends Pick<
  DialogOptions,
  "position" | "width" | "closable" | "closeOnEscape" | "closeOnBackdropClick" | "viewContainerRef"
> {
  header?: string;
  /** Plain text; line breaks are kept. Use `content` for rich markup. */
  message?: string;
  /** Rendered instead of `message`. */
  content?: TemplateRef<unknown>;
  severity?: ConfirmSeverity;
  /** Overrides the severity icon; `null` hides it. */
  icon?: CubeIconName | null;
}

export interface ConfirmOptions extends ConfirmDialogOptions {
  /** Accept button: a label, or a full button config. Defaults: the `confirm.accept` text of the language in use, variant by severity (`primary` / `warning` / `danger`). */
  accept?: string | ConfirmButton;
  /** Reject button: a label, or a full button config. Defaults: the `confirm.reject` text of the language in use, neutral variant. */
  reject?: string | ConfirmButton;
}

export interface AlertOptions extends ConfirmDialogOptions {
  /** The only button. Defaults: the `confirm.ok` text of the language in use, variant by severity. */
  ok?: string | ConfirmButton;
}

export interface ChooseOptions<T> extends ConfirmDialogOptions {
  /** Rendered left to right. Without an explicit `autofocus` the first choice is focused. */
  choices: readonly ConfirmChoice<T>[];
}

/** Application-wide defaults, set once with `ConfirmService.configure()`. A label left out follows the language in use. */
export interface ConfirmDefaults extends Pick<DialogOptions, "position" | "width" | "closable" | "closeLabel" | "closeOnEscape" | "closeOnBackdropClick"> {
  acceptLabel?: string;
  rejectLabel?: string;
  /** Label of the `alert()` button. */
  okLabel?: string;
}

/** A button after the service resolved every default; consumed by `<cube-confirm-dialog>`. */
export interface ConfirmDialogButton<T> extends Required<Omit<ConfirmButton, "action">>, Pick<ConfirmButton, "action"> {
  readonly value: T;
}

/** What `<cube-confirm-dialog>` renders; everything about the frame goes to `DialogService.open()`. */
export interface ConfirmDialogRequest<T> extends Pick<ConfirmDialogOptions, "header" | "message" | "content"> {
  readonly icon: CubeIconName | null;
  readonly headerId: string;
  readonly messageId: string;
  readonly buttons: readonly ConfirmDialogButton<T>[];
}

/** How a button ended the dialog: with its value, or with the error thrown by its `action`. */
export type ConfirmDialogOutcome<T> = { readonly kind: "value"; readonly value: T } | { readonly kind: "error"; readonly error: unknown };
