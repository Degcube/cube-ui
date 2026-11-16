import { Directive, ElementRef, OnDestroy, afterRenderEffect, booleanAttribute, inject, input } from "@angular/core";
import { PopoverElement } from "./overlay-panel.types";

@Directive({
  selector: "[cubeOverlayPanel]",
  host: {
    "[attr.popover]": "enabled() ? 'manual' : null",
    "[class.cube-overlay-panel]": "enabled()",
  },
})
export class OverlayPanelDirective implements OnDestroy {
  private readonly _element = inject<ElementRef<PopoverElement>>(ElementRef).nativeElement;

  /**
   * Lifts the element into the top layer as a manual popover. `false` leaves it in normal flow, as in an inline panel, and it can change at runtime.
   * Bound as `cubeOverlayPanel`, where the bare attribute means `true`.
   */
  public readonly enabled = input<boolean, unknown>(true, {
    alias: "cubeOverlayPanel",
    transform: booleanAttribute,
  });

  constructor() {
    // The element is attached to the document once the view has rendered; showPopover() throws before that.
    // Runs again whenever `enabled` changes, so an inline panel that becomes a popup is lifted into the top layer too.
    afterRenderEffect(() => {
      if (this.enabled()) {
        this._show();
      } else {
        this._hide();
      }
    });
  }

  public ngOnDestroy(): void {
    this._hide();
  }

  /**
   * Shows the popover anew, which puts it on top of everything that entered the top layer since, such as a modal dialog.
   * Also needed after the element moved in the document, because that closes a popover.
   */
  public raise(): void {
    if (!this.enabled())
      return;

    this._hide();
    this._show();
  }

  private _show(): void {
    // Without the Popover API the panel stays where its `position: fixed` puts it.
    if (typeof this._element.showPopover !== "function" || !this._element.isConnected || this._isOpen())
      return;

    this._element.showPopover();
  }

  private _hide(): void {
    if (this._isOpen())
      this._element.hidePopover?.();
  }

  private _isOpen(): boolean {
    return typeof this._element.showPopover === "function" && this._element.isConnected && this._element.matches(":popover-open");
  }
}
