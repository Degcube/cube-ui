import { ToastMessageWithId, ToastSeverity, ToastTemplateContext } from "../../interfaces/toast-message";

export type ToastPosition = "top-right" | "top-left" | "top-center" | "bottom-right" | "bottom-left" | "bottom-center" | "center";

export type ToastPauseReason = "hover" | "focus";

export interface ToastItem {
  /** Tells toasts apart: several of them can share a message `id`. */
  readonly uid: number;
  readonly message: ToastMessageWithId;
  readonly severity: ToastSeverity;
  readonly context: ToastTemplateContext;
  readonly leaving: boolean;
}

export interface ToastTimer {
  handle: ReturnType<typeof setTimeout> | null;
  /** Milliseconds left when the timer is paused. */
  remaining: number;
  startedAt: number;
  /** Hover and focus pause the timer independently, so it runs again only once this is empty. */
  pausedBy: Set<ToastPauseReason>;
}
