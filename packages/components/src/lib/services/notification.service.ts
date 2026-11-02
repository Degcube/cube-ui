import { Injectable } from "@angular/core";
import { Observable, Subject } from "rxjs";
import { withoutUndefined } from "../helpers/without-undefined";
import { ToastEvent, ToastMessage, ToastMessageWithId, ToastOptions, ToastSeverity } from "../interfaces/toast-message";

let nextId = 0;

export interface NotificationDefaults {
  /** Auto-dismiss time in milliseconds for messages without `life`. Without it the `life` input of `<cube-toast>` applies. */
  life?: number;
  /** Per-severity auto-dismiss times; take precedence over `life`. */
  lifeBySeverity?: Partial<Record<ToastSeverity, number>>;
}

@Injectable({ providedIn: "root" })
export class NotificationService {
  private readonly _events = new Subject<ToastEvent>();
  private _defaults: NotificationDefaults = {};

  public readonly messages$: Observable<ToastEvent> = this._events.asObservable();

  /** Merges application-wide defaults, e.g. `configure({ life: 6000, lifeBySeverity: { error: 10000 } })`; `undefined` restores a key. */
  public configure(defaults: NotificationDefaults): void {
    this._defaults = withoutUndefined({ ...this._defaults, ...defaults });
  }

  public show(message: ToastMessage): string {
    const id = message.id ?? `cube-toast-${++nextId}`;
    const withId: ToastMessageWithId = { ...message, life: message.life ?? this._defaultLife(message.severity), id };

    this._events.next({ type: "add", message: withId });

    return id;
  }

  public showAll(messages: ToastMessage[]): string[] {
    return messages.map((message) => this.show(message));
  }

  public success(summary: string, detail?: string, options?: ToastOptions): string {
    return this._showWithSeverity("success", summary, detail, options);
  }

  public info(summary: string, detail?: string, options?: ToastOptions): string {
    return this._showWithSeverity("info", summary, detail, options);
  }

  public warn(summary: string, detail?: string, options?: ToastOptions): string {
    return this._showWithSeverity("warn", summary, detail, options);
  }

  public error(summary: string, detail?: string, options?: ToastOptions): string {
    return this._showWithSeverity("error", summary, detail, options);
  }

  public dismiss(id: string): void {
    this._events.next({ type: "dismiss", id });
  }

  /** Without a key, every toast is cleared. */
  public clear(key?: string): void {
    this._events.next({ type: "clear", key });
  }

  private _defaultLife(severity: ToastSeverity | undefined): number | undefined {
    return (severity === undefined ? undefined : this._defaults.lifeBySeverity?.[severity]) ?? this._defaults.life;
  }

  private _showWithSeverity(severity: ToastSeverity, summary: string, detail: string | undefined, options: ToastOptions | undefined): string {
    return this.show({ ...options, severity, summary, detail });
  }
}
