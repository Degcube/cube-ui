import { CubeIconName } from "../helpers/icons";

export type ToastSeverity = "success" | "info" | "warn" | "error" | "secondary" | "contrast";

export type ToastSameIdMode = "append" | "replace";

export interface ToastMessage {
  /** Stable id, generated when omitted. Use it with `NotificationService.dismiss()`. Several messages can share it, see `sameIdMode`. */
  id?: string;
  /**
   * What happens while a toast with this `id` is visible. `append`, the default, adds a toast of its own right after that one, with its own timer and
   * close button. `replace` puts the message into that toast and restarts the timer, without `closed` for the old message.
   */
  sameIdMode?: ToastSameIdMode;
  severity?: ToastSeverity;
  summary?: string;
  detail?: string;
  /** Milliseconds until the toast auto-dismisses (default: `NotificationService.configure()` defaults, then the `life` input of `<cube-toast>`, 4000). */
  life?: number;
  sticky?: boolean;
  /** Default true. */
  closable?: boolean;
  /** Overrides the severity icon. */
  icon?: CubeIconName;
  /** Targets the `<cube-toast key>` with the same key; messages without key go to toasts without key. */
  key?: string;
  /** Arbitrary payload for custom templates. */
  data?: unknown;
}

export type ToastMessageWithId = Required<Pick<ToastMessage, "id">> & ToastMessage;

/** Options accepted by the `success()` / `info()` / `warn()` / `error()` shortcuts. */
export type ToastOptions = Omit<ToastMessage, "severity" | "summary" | "detail">;

export type ToastEvent = { type: "add"; message: ToastMessageWithId } | { type: "dismiss"; id: string } | { type: "clear"; key?: string };

/** Context of an `<ng-template cubeToastMessage>` inside `<cube-toast>`: `let-message` (implicit), `let-close="close"`. */
export interface ToastTemplateContext {
  $implicit: ToastMessageWithId;
  message: ToastMessageWithId;
  close: () => void;
}
