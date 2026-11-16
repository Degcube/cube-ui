import { NgTemplateOutlet } from "@angular/common";
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  ViewEncapsulation,
  afterRenderEffect,
  computed,
  contentChild,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { OverlayPanelDirective } from "../../directives/overlay-panel/overlay-panel.directive";
import { CubeIconName } from "../../helpers/icons";
import { ToastEvent, ToastMessage, ToastMessageWithId, ToastSeverity } from "../../interfaces/toast-message";
import { ModalStack } from "../../services/modal-stack.service";
import { NotificationService } from "../../services/notification.service";
import { TextsService } from "../../services/texts.service";
import { IconComponent } from "../icon/icon.component";
import { ToastMessageTemplateDirective } from "./toast-message-template.directive";
import { ToastItem, ToastPauseReason, ToastPosition, ToastTimer } from "./toast.types";

/** Duration of the leave animation (keep in sync with `$leave-duration` in toast.component.scss). */
const LEAVE_DURATION = 200;

const SEVERITY_ICONS: Record<ToastSeverity, CubeIconName> = {
  success: "check-circle",
  info: "info",
  warn: "alert-circle",
  error: "alert-circle",
  secondary: "info",
  contrast: "info",
};

let nextUid = 0;

@Component({
  selector: "cube-toast",
  imports: [NgTemplateOutlet, IconComponent, OverlayPanelDirective],
  templateUrl: "./toast.component.html",
  styleUrl: "./toast.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    "[class]": "hostClasses()",
  },
})
export class ToastComponent {
  protected readonly texts = inject(TextsService).texts;
  private readonly _modals = inject(ModalStack);
  private readonly _host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /** Place of the stack in the viewport: a corner, the middle of the top or bottom edge, or `center`. The stack grows upwards from the bottom positions. */
  public readonly position = input<ToastPosition>("top-right");
  /** Only messages with the same key are shown; without a key, only messages without key. */
  public readonly key = input<string | null>(null);
  /**
   * Time in ms a toast stays up unless the message or the `NotificationService` defaults set a `life`.
   * The timer pauses on hover and focus. `0` closes the toast at once.
   */
  public readonly life = input<number>(4000);
  /** Ignores a message while an identical one (severity, summary, detail) is visible. A message without a severity counts as `info`. */
  public readonly preventDuplicates = input<boolean>(false);
  /** Cap on visible toasts: a new one dismisses the oldest to make room. `null` sets no limit, `0` acts like `1` because the new toast always shows. */
  public readonly maxVisible = input<number | null>(null);
  /** Closes a toast on a click anywhere on it and makes it focusable, so Enter and Space close it as well. */
  public readonly closeOnClick = input<boolean>(false);
  /**
   * Fires with the message, including its `id`, after a toast finished leaving, whatever removed it: close button, timer, `dismiss()`, `clear()`
   * or `maxVisible`. Stays silent once this `cube-toast` is destroyed, and for a message that `sameIdMode` `replace` took out of its toast.
   */
  public readonly closed = output<ToastMessageWithId>();

  protected readonly items = signal<readonly ToastItem[]>([]);
  protected readonly hostClasses = computed(() => `cube-toast cube-toast--${this.position()}`);
  /** The position is on the stack as well: inside a modal dialog it is no descendant of the host. */
  protected readonly containerClasses = computed(() => `cube-toast__container cube-toast__container--${this.position()}`);
  /** Custom content, rendered instead of icon/summary/detail (the close button stays). */
  protected readonly contentTemplate = contentChild(ToastMessageTemplateDirective);

  private readonly _timers = new Map<number, ToastTimer>();
  /** Fallback removal timers of leaving toasts, cleared on destroy so nothing emits afterwards. */
  private readonly _leaveTimers = new Map<number, ReturnType<typeof setTimeout>>();
  private readonly _container = viewChild.required<ElementRef<HTMLElement>>("container");
  private readonly _panel = viewChild.required(OverlayPanelDirective);
  private _placed: HTMLElement | null = null;

  constructor() {
    inject(NotificationService)
      .messages$.pipe(takeUntilDestroyed())
      .subscribe((event) => this._onEvent(event));

    afterRenderEffect(() => {
      const modal = this._modals.top();

      untracked(() => this._place(modal));
    });

    inject(DestroyRef).onDestroy(() => {
      this._timers.forEach((timer) => this._stopTimer(timer));
      this._leaveTimers.forEach((handle) => clearTimeout(handle));
      this._leaveTimers.clear();
      // Inside a dialog the stack is no child of the host any more and would stay behind.
      this._placed?.remove();
    });
  }

  /** Starts the leave animation of every toast with this message `id`. Each is removed (and `closed` emits) when its animation ends. */
  public close(id: string): void {
    this.items()
      .filter((item) => item.message.id === id)
      .forEach((item) => this.closeItem(item.uid));
  }

  protected closeItem(uid: number): void {
    const item = this.items().find((candidate) => candidate.uid === uid);

    if (!item || item.leaving)
      return;

    this._clearTimer(uid);
    this.items.update((items) => items.map((candidate) => (candidate === item ? { ...candidate, leaving: true } : candidate)));
    // Fallback for engines without CSS animations (and jsdom), where animationend never fires.
    this._leaveTimers.set(
      uid,
      setTimeout(() => this._remove(uid), LEAVE_DURATION + 50),
    );
  }

  protected itemClasses(item: ToastItem): string {
    return `cube-toast__item cube-toast__item--${item.severity}${item.entered ? " cube-toast__item--entered" : ""}${item.leaving ? " cube-toast__item--leaving" : ""}`;
  }

  protected iconFor(item: ToastItem): CubeIconName {
    return item.message.icon ?? SEVERITY_ICONS[item.severity];
  }

  protected onAnimationEnd(event: AnimationEvent, item: ToastItem): void {
    if (event.target !== event.currentTarget)
      return;

    if (item.leaving) {
      this._remove(item.uid);
    } else {
      this.items.update((items) => items.map((candidate) => (candidate.uid === item.uid ? { ...candidate, entered: true } : candidate)));
    }
  }

  protected onClick(item: ToastItem): void {
    if (this.closeOnClick())
      this.closeItem(item.uid);
  }

  protected pause(item: ToastItem, reason: ToastPauseReason): void {
    const timer = this._timers.get(item.uid);

    if (!timer)
      return;

    timer.pausedBy.add(reason);

    if (timer.handle === null)
      return;

    this._stopTimer(timer);
    timer.remaining = Math.max(0, timer.remaining - (Date.now() - timer.startedAt));
  }

  protected resume(item: ToastItem, reason: ToastPauseReason): void {
    const timer = this._timers.get(item.uid);

    if (!timer)
      return;

    timer.pausedBy.delete(reason);

    if (timer.handle === null && timer.pausedBy.size === 0)
      this._startTimer(item.uid, timer);
  }

  private _onEvent(event: ToastEvent): void {
    switch (event.type) {
      case "add":
        this._add(event.message);
        break;
      case "dismiss":
        this.close(event.id);
        break;
      case "clear":
        if (event.key === undefined || event.key === this.key())
          this.items().forEach((item) => this.closeItem(item.uid));

        break;
    }
  }

  private _add(message: ToastMessageWithId): void {
    if ((message.key ?? null) !== this.key())
      return;

    if (this.preventDuplicates() && this.items().some((item) => !item.leaving && this._isSame(item.message, message)))
      return;

    const sameId = this.items().filter((item) => !item.leaving && item.message.id === message.id);

    if (message.sameIdMode === "replace" && sameId.length > 0) {
      this._replace(sameId, message);

      return;
    }

    const item = this._itemFor(++nextUid, message);
    const max = this.maxVisible();

    if (max !== null) {
      const visible = this.items().filter((candidate) => !candidate.leaving);

      visible.slice(0, Math.max(0, visible.length - max + 1)).forEach((candidate) => this.closeItem(candidate.uid));
    }

    this.items.update((items) => {
      const last = items.map((candidate) => candidate.message.id).lastIndexOf(message.id);
      const position = last === -1 ? items.length : last + 1;

      return [...items.slice(0, position), item, ...items.slice(position)];
    });

    this._startLife(item.uid, message);
  }

  private _replace([first, ...others]: readonly ToastItem[], message: ToastMessageWithId): void {
    const pausedBy = this._timers.get(first.uid)?.pausedBy;

    others.forEach((item) => this.closeItem(item.uid));
    this._clearTimer(first.uid);
    this.items.update((items) => items.map((item) => (item.uid === first.uid ? this._itemFor(first.uid, message, item.entered) : item)));
    this._startLife(first.uid, message, pausedBy);
  }

  private _itemFor(uid: number, message: ToastMessageWithId, entered = false): ToastItem {
    return {
      uid,
      message,
      severity: message.severity ?? "info",
      context: { $implicit: message, message, close: (): void => this.closeItem(uid) },
      leaving: false,
      entered,
    };
  }

  /**
   * A modal dialog makes everything outside it inert and covers it, the toasts included: they could neither be read by a
   * screen reader nor clicked. So the stack moves into the modal dialog on top, and back once that is gone.
   */
  private _place(modal: HTMLElement | null): void {
    const container = this._container().nativeElement;
    const parent = modal !== null && !modal.contains(this._host) ? modal : this._host;
    const moved = container.parentElement !== parent;

    this._placed = container;

    if (moved)
      parent.append(container);

    // A stack that stayed in place still lies below a dialog that opened after it.
    if (moved || modal !== null)
      this._panel().raise();
  }

  private _startLife(uid: number, message: ToastMessageWithId, pausedBy = new Set<ToastPauseReason>()): void {
    if (message.sticky)
      return;

    const timer: ToastTimer = { handle: null, remaining: message.life ?? this.life(), startedAt: Date.now(), pausedBy };

    this._timers.set(uid, timer);

    if (pausedBy.size === 0)
      this._startTimer(uid, timer);
  }

  private _isSame(a: ToastMessage, b: ToastMessage): boolean {
    return (a.severity ?? "info") === (b.severity ?? "info") && a.summary === b.summary && a.detail === b.detail;
  }

  private _startTimer(uid: number, timer: ToastTimer): void {
    timer.startedAt = Date.now();
    timer.handle = setTimeout(() => {
      timer.handle = null;
      this.closeItem(uid);
    }, timer.remaining);
  }

  private _stopTimer(timer: ToastTimer): void {
    if (timer.handle !== null)
      clearTimeout(timer.handle);

    timer.handle = null;
  }

  private _clearTimer(uid: number): void {
    const timer = this._timers.get(uid);

    if (timer)
      this._stopTimer(timer);

    this._timers.delete(uid);
  }

  private _remove(uid: number): void {
    const handle = this._leaveTimers.get(uid);

    if (handle !== undefined)
      clearTimeout(handle);

    this._leaveTimers.delete(uid);

    const item = this.items().find((candidate) => candidate.uid === uid);

    if (!item)
      return;

    this.items.update((items) => items.filter((candidate) => candidate !== item));
    this.closed.emit(item.message);
  }
}
