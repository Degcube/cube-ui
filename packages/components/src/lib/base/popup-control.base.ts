import { Directive, ElementRef, Injector, inject, output, viewChild } from "@angular/core";
import { OverlayController } from "../helpers/overlay";
import { FormControlBase } from "./form-control.base";

@Directive()
export abstract class PopupControlBase<T> extends FormControlBase<T> {
  private readonly _injector = inject(Injector);

  /**
   * Fires with `true` when the panel opens and with `false` when it closes for any reason: Escape, Tab, an outside click, a scroll, a resize, `close()`
   * or the control getting disabled.
   */
  public readonly openedChange = output<boolean>();

  protected readonly overlay = new OverlayController({
    host: this.hostElement,
    destroyRef: this.destroyRef,
    onClose: (): void => {
      this.onPanelClosed();
      this.openedChange.emit(false);
    },
  });

  private readonly _panel = viewChild<ElementRef<HTMLElement>>("panel");

  public close(): void {
    this.overlay.close();
  }

  public toggle(): void {
    if (this.overlay.open()) {
      this.close();
    } else {
      this.show();
    }
  }

  /** Prepares the panel and opens it through `openPanel()`, unless the control is disabled. */
  public abstract show(): void;

  protected override onDisabled(): void {
    this.close();
  }

  /** Shows the panel if needed. Re-measures it and calls `onPanelRendered()` either way, for panels whose content just changed. */
  protected openPanel(anchor: HTMLElement): void {
    const opening = !this.overlay.open();

    this.overlay.showAndMeasure(anchor, this._panel, this._injector, () => this.onPanelRendered());

    if (!opening)
      return;

    this.openedChange.emit(true);

    // Safari does not focus a button on click, and the keyboard handling of the panel lives on it.
    anchor.focus({ preventScroll: true });
  }

  /** Escape closes an open panel and moves focus to `focusAfterEscape`; Tab closes it and lets focus move on. */
  protected closeOnKey(event: KeyboardEvent, focusAfterEscape?: HTMLElement): void {
    if (event.key === "Tab") {
      this.close();
    } else if (event.key === "Escape" && this.overlay.open()) {
      event.preventDefault();
      this.close();
      focusAfterEscape?.focus();
    }
  }

  /**
   * For `(mousedown)` on a panel whose keyboard handling lives on the trigger or its filter input. A press on an option would otherwise
   * move the focus to the body: that counts as leaving the control, and no key reaches the panel any more.
   */
  protected keepFocus(event: Event): void {
    if (!(event.target instanceof HTMLInputElement))
      event.preventDefault();
  }

  /** Runs after the panel rendered, once it is measured: move focus into it and scroll the active entry into view here. */
  protected abstract onPanelRendered(): void;

  /** Runs when the panel closed for any reason, before `openedChange` emits. */
  protected abstract onPanelClosed(): void;
}
