import { NgTemplateOutlet } from "@angular/common";
import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  ViewEncapsulation,
  afterRenderEffect,
  computed,
  contentChild,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from "@angular/core";
import { DialogPosition, DialogRole, DialogTemplateContext } from "../../interfaces/dialog";
import { ModalStack } from "../../services/modal-stack.service";
import { TextsService } from "../../services/texts.service";
import { IconComponent } from "../icon/icon.component";
import { DIALOG_FRAME_REF, DIALOG_HOST } from "./dialog-ref";
import { DialogFooterTemplateDirective, DialogHeaderTemplateDirective } from "./dialog-templates.directive";
import { DialogElement } from "./dialog.types";

/** Duration of the leave animation (keep in sync with `$leave-duration` in dialog.component.scss). */
const LEAVE_DURATION = 150;

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

let nextId = 0;

@Component({
  selector: "cube-dialog",
  imports: [NgTemplateOutlet, IconComponent],
  templateUrl: "./dialog.component.html",
  styleUrl: "./dialog.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  providers: [{ provide: DIALOG_HOST, useValue: true }],
  host: {
    "[class]": "hostClasses()",
  },
})
export class DialogComponent {
  protected readonly texts = inject(TextsService).texts;
  private readonly _frameRef = inject(DIALOG_FRAME_REF, { optional: true });
  private readonly _destroyRef = inject(DestroyRef);
  private readonly _modals = inject(ModalStack);
  private readonly _document = inject(DOCUMENT);

  /** Shows the dialog while `true`. A close from inside sets it to `false` at once, so use `[(open)]`: a one-way binding stays `true` and cannot reopen it. */
  public readonly open = model<boolean>(false);
  /** Title text, which also labels the dialog for assistive tech. A `cubeDialogHeader` template replaces it. `null` or empty shows no title. */
  public readonly header = input<string | null>(null);
  /** Opens with a backdrop, a focus trap and an inert page behind it. `false` opens without them. Read when the dialog opens. */
  public readonly modal = input<boolean>(true);
  /** Adds a close button to the top corner. Escape and backdrop clicks have their own inputs. */
  public readonly closable = input<boolean>(true);
  /** Accessible label of the button from `closable`. `null` takes the text of the current language from `TextsService`. */
  public readonly closeLabel = input<string | null>(null);
  /** Closes the dialog on Escape unless `busy` is set or a popup inside already used the key. `false` swallows the key, so nothing around the dialog closes either. */
  public readonly closeOnEscape = input<boolean>(true);
  /** Closes the dialog when a press starts and ends on the backdrop, unless `busy` is set. Without `modal` there is no backdrop. */
  public readonly closeOnBackdropClick = input<boolean>(false);
  /** Blocks Escape, backdrop clicks and the close button while true, e.g. during a save. `close()`, `open` and the template `close` still work. */
  public readonly busy = input<boolean>(false);
  /** Vertical place of the dialog: `center` in the middle of the viewport, `top` near its upper edge (`--cube-dialog-top-offset`, 10vh). */
  public readonly position = input<DialogPosition>("center");
  /** CSS width of the panel (default: `--cube-dialog-width`, 32rem). */
  public readonly width = input<string | null>(null);
  /** ARIA role of the `<dialog>`: `alertdialog` for prompts that interrupt the user, `dialog` for everything else. */
  public readonly role = input<DialogRole>("dialog");
  /** Accessible name when there is no header. */
  public readonly ariaLabel = input<string | null>(null);
  /** Id of an element that names the dialog, taking over from the header. `null` leaves the header in charge. */
  public readonly ariaLabelledBy = input<string | null>(null);
  /** Id of an element that describes the dialog, e.g. the message of a confirmation. `null` sets no description. */
  public readonly ariaDescribedBy = input<string | null>(null);
  /** Extra classes on the host, for dialogs opened from code; a template can simply use `class`. */
  public readonly hostClass = input<string | null>(null);
  /** Emits when the dialog is gone (after the leave animation). */
  public readonly closed = output<void>();

  protected readonly headerId = `cube-dialog-header-${++nextId}`;
  protected readonly templateContext: DialogTemplateContext = { close: (): void => this.close() };
  protected readonly leaving = signal<boolean>(false);
  /** Header / footer template: direct content of this dialog, or one registered by the content of a `DialogService` dialog. */
  protected readonly headerTemplate = computed(() => this._headerContent()?.template ?? this._frameRef?.headerTemplate() ?? null);
  protected readonly footerTemplate = computed(() => this._footerContent()?.template ?? this._frameRef?.footerTemplate() ?? null);
  protected readonly labelledBy = computed(() => this.ariaLabelledBy() ?? (this.header() || this.headerTemplate() ? this.headerId : null));
  /** `busy` of the input or of the `DialogRef` of a `DialogService` dialog. */
  protected readonly blocked = computed(() => this.busy() || (this._frameRef?.busy() ?? false));
  protected readonly hostClasses = computed(() => {
    const classes = ["cube-dialog", `cube-dialog--${this.position()}`];

    if (this.modal())
      classes.push("cube-dialog--modal");

    if (this.closable())
      classes.push("cube-dialog--closable");

    if (this.leaving())
      classes.push("cube-dialog--leaving");

    const hostClass = this.hostClass();

    if (hostClass)
      classes.push(hostClass);

    return classes.join(" ");
  });

  private readonly _headerContent = contentChild(DialogHeaderTemplateDirective);
  private readonly _footerContent = contentChild(DialogFooterTemplateDirective);
  private readonly _dialog = viewChild.required<ElementRef<DialogElement>>("dialog");
  private _leaveTimer: ReturnType<typeof setTimeout> | null = null;
  private _backdropPressed = false;
  private _modalElement: DialogElement | null = null;
  /** A `DialogService` frame is never meant to start closed: a close before its first render still has to end it. */
  private _shown = this._frameRef !== null;

  constructor() {
    // The native element only exists after the first render; runs again whenever `open` changes.
    afterRenderEffect(() => {
      const open = this.open();
      const modal = this.modal();

      untracked(() => this._sync(open, modal));
    });

    this._document.addEventListener("keydown", this._onDocumentKeydown);
    this._destroyRef.onDestroy(() => {
      this._clearLeaveTimer();
      this._document.removeEventListener("keydown", this._onDocumentKeydown);
      this._leaveModalStack();
    });
  }

  /** Starts closing (leave animation, then `closed`). Same as setting `open` to false. */
  public close(): void {
    this.open.set(false);
  }

  /**
   * Escape as seen by the engine's close watcher (`cancel`). We always take over (for the leave animation) and only
   * close if allowed. Chrome refuses to cancel this event without recent user activation and closes anyway; that case
   * ends up in `onNativeClose()`.
   */
  protected onCancel(event: Event): void {
    event.preventDefault();
    this._dismiss(this.closeOnEscape());
  }

  /** Escape as a plain key press: engines (and test drivers) that do not route it through `cancel` still close. */
  protected onEscape(event: Event): void {
    // A popup inside the dialog already used this Escape to close itself.
    if (event.defaultPrevented)
      return;

    // Also for a key that is refused: left alone it goes on to the close watcher of the engine, which closes the dialog by itself
    // on the second press, and to a dialog around this one.
    event.preventDefault();

    if (this.closeOnEscape() && !this.blocked())
      this.close();
  }

  /** The engine closed the element itself (e.g. Escape pressed twice without user activation, which cannot be cancelled). */
  protected onNativeClose(): void {
    if (!this.open())
      return;

    this._clearLeaveTimer();
    this.leaving.set(false);
    this.open.set(false);
    this._emitClosed();
  }

  protected onPointerDown(event: PointerEvent): void {
    this._backdropPressed = event.target === this._dialog().nativeElement;
  }

  /** Clicks on `::backdrop` are delivered to the dialog element itself; the panel fills it, so nothing else targets it. */
  protected onBackdropClick(event: MouseEvent): void {
    const pressedOnBackdrop = this._backdropPressed;

    this._backdropPressed = false;

    if (pressedOnBackdrop && event.target === this._dialog().nativeElement)
      this._dismiss(this.closeOnBackdropClick());
  }

  protected onAnimationEnd(event: AnimationEvent): void {
    if (this.leaving() && event.target === event.currentTarget)
      this._finishClose();
  }

  private _dismiss(allowed: boolean): void {
    if (allowed && !this.blocked())
      this.close();
  }

  private _sync(open: boolean, modal: boolean): void {
    const dialog = this._dialog().nativeElement;

    if (open) {
      // Reopened while leaving: keep it shown.
      this._clearLeaveTimer();
      this.leaving.set(false);

      if (dialog.open)
        return;

      this._show(dialog, modal);
      this._shown = true;
      this._focusInitial(dialog);
    } else if (dialog.open && !this.leaving()) {
      this.leaving.set(true);
      // Fallback for engines without CSS animations (and jsdom), where animationend never fires.
      this._leaveTimer = setTimeout(() => this._finishClose(), LEAVE_DURATION + 50);
    } else if (!dialog.open && !this.leaving()) {
      // The engine closed the element before its `close` event arrived, and that event now finds `open` false: nothing else ends this.
      this._emitClosed();
    }
  }

  private _show(dialog: DialogElement, modal: boolean): void {
    if (typeof dialog.showModal === "function" && typeof dialog.show === "function") {
      if (modal) {
        dialog.showModal();
      } else {
        dialog.show();
      }
    } else {
      dialog.setAttribute("open", "");
    }

    if (modal) {
      this._modalElement = dialog;
      this._modals.add(dialog);
    }
  }

  /** The engine focuses `autofocus` elements itself, but not every engine (jsdom, some WebViews) does: focus explicitly as well. */
  private _focusInitial(dialog: DialogElement): void {
    const panel = dialog.querySelector<HTMLElement>(".cube-dialog__panel");
    const target = dialog.querySelector<HTMLElement>("[autofocus]") ?? dialog.querySelector<HTMLElement>(FOCUSABLE) ?? panel;

    target?.focus();
  }

  private _finishClose(): void {
    this._clearLeaveTimer();

    if (!this.leaving())
      return;

    this.leaving.set(false);

    const dialog = this._dialog().nativeElement;

    if (dialog.open) {
      if (typeof dialog.close === "function") {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
      }
    }

    this._emitClosed();
  }

  private _emitClosed(): void {
    this._leaveModalStack();

    if (!this._shown)
      return;

    this._shown = false;
    this.closed.emit();
  }

  private _clearLeaveTimer(): void {
    if (this._leaveTimer !== null)
      clearTimeout(this._leaveTimer);

    this._leaveTimer = null;
  }

  private _leaveModalStack(): void {
    if (this._modalElement !== null)
      this._modals.remove(this._modalElement);

    this._modalElement = null;
  }

  /**
   * Escape with the focus outside the dialog reaches no listener of the dialog itself. That happens in a modal dialog too:
   * the focus falls back to the body when the focused button is disabled, as a save usually does. Only the dialog on top answers.
   */
  private readonly _onDocumentKeydown = (event: KeyboardEvent): void => {
    const dialog = this._modalElement;

    if (event.key !== "Escape" || dialog === null || this._modals.top() !== dialog)
      return;

    if (event.target instanceof Node && dialog.contains(event.target))
      return;

    this.onEscape(event);
  };
}
