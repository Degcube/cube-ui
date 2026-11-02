import { DestroyRef, Directive, ElementRef, Renderer2, booleanAttribute, inject, input, output } from "@angular/core";

@Directive({
  selector: "[cubePointerDrag]",
  host: {
    "(pointerdown)": "onPointerDown($event)",
    "(lostpointercapture)": "onLostPointerCapture()",
  },
})
export class PointerDragDirective {
  private readonly _element = inject<ElementRef<Element>>(ElementRef).nativeElement;
  private readonly _renderer = inject(Renderer2);

  /** Accepts presses of the primary button. `false` leaves them to the browser, while a running drag goes on. Bound as `cubePointerDrag`, where the bare attribute means `true`. */
  public readonly enabled = input<boolean, unknown>(true, {
    alias: "cubePointerDrag",
    transform: booleanAttribute,
  });

  /** Fires with the `pointerdown` of an accepted press, after the element captured the pointer. */
  public readonly dragStart = output<PointerEvent>();
  /** Fires with every `pointermove` of a running drag, wherever the pointer is. */
  public readonly dragMove = output<PointerEvent>();
  /** Fires once when the capture ends, which covers a release, a cancelled pointer and a capture taken by another element. Not fired when the element is removed. */
  public readonly dragEnd = output<void>();
  private _stopFollowing: (() => void) | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this._stopFollowing?.());
  }

  protected onPointerDown(event: PointerEvent): void {
    if (!this.enabled() || event.button !== 0)
      return;

    event.preventDefault();
    this._element.setPointerCapture(event.pointerId);
    // Only during a drag: a template listener would start a change detection for every move across the element.
    this._stopFollowing ??= this._renderer.listen(this._element, "pointermove", (move: PointerEvent) => this._onPointerMove(move));
    this.dragStart.emit(event);
  }

  protected onLostPointerCapture(): void {
    // A touch is captured implicitly, so a refused press ends up here as well.
    if (!this._stopFollowing)
      return;

    this._stopFollowing();
    this._stopFollowing = null;
    this.dragEnd.emit();
  }

  private _onPointerMove(event: PointerEvent): void {
    event.preventDefault();
    this.dragMove.emit(event);
  }
}
