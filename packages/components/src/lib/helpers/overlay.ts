import { DestroyRef, ElementRef, Injector, Signal, afterNextRender, signal } from "@angular/core";
import { withoutUndefined } from "./without-undefined";

/** Below this height the panel overflows instead of shrinking further. */
const MIN_PANEL_HEIGHT = 120;
const VIEWPORT_MARGIN = 8;
const PANEL_GAP = 4;

export type OverlayAlign = "start" | "end";

export interface OverlayOptions {
  /** Element that contains both the anchor and the panel; interactions inside it never close the overlay. */
  host: HTMLElement;
  destroyRef: DestroyRef;
  /** Panel height assumed when deciding whether to flip above the anchor (until the panel is measured). Default 240. */
  estimatedHeight?: number;
  /** Match the panel's min-width to the anchor width. Default true. */
  matchWidth?: boolean;
  /** Called after the overlay closed for any reason (outside click, scroll, resize, close()). */
  onClose?: () => void;
}

type OverlaySettings = Required<Pick<OverlayOptions, "estimatedHeight" | "matchWidth">> & { align: OverlayAlign };

export class OverlayController {
  public readonly open = signal<boolean>(false);
  public readonly panelStyle = signal<Record<string, string>>({});

  private readonly _host: HTMLElement;
  private readonly _onClose?: () => void;
  private _settings: OverlaySettings;
  private _anchor: HTMLElement | null = null;
  private _panel: HTMLElement | null = null;
  private _detachGlobalListeners: (() => void) | null = null;

  constructor(options: OverlayOptions) {
    const { host, destroyRef, onClose, ...settings } = options;

    this._host = host;
    this._onClose = onClose;
    this._settings = { estimatedHeight: 240, matchWidth: true, align: "start", ...withoutUndefined(settings) };
    destroyRef.onDestroy(() => this._detachGlobalListeners?.());
  }

  public configure(settings: Partial<OverlaySettings>): void {
    this._settings = { ...this._settings, ...withoutUndefined(settings) };

    if (this.open() && this._anchor)
      this._position(this._anchor);
  }

  public show(anchor: HTMLElement): void {
    if (this.open())
      return;

    this._anchor = anchor;
    this._position(anchor);
    this.open.set(true);
    this._attachGlobalListeners(anchor);
  }

  public close(): void {
    if (!this.open())
      return;

    this.open.set(false);
    this._anchor = null;
    this._panel = null;
    this._detachGlobalListeners?.();
    this._detachGlobalListeners = null;
    this._onClose?.();
  }

  /**
   * Re-positions against the rendered panel: its real width keeps it inside the viewport horizontally and its real height
   * replaces `estimatedHeight` for the flip decision. Call it once the panel exists, which `showAndMeasure()` does for a panel that is about to open.
   */
  public update(panel?: HTMLElement): void {
    if (panel)
      this._panel = panel;

    if (this.open() && this._anchor)
      this._position(this._anchor);
  }

  /**
   * Shows the panel if it is closed. Once it rendered, measures it through `update()` and runs `onRendered`, the place to move focus into it.
   * Zoneless, the panel only exists after the next change detection pass, so `panel` (usually a `viewChild`) is read then and `injector` provides that render.
   */
  public showAndMeasure(anchor: HTMLElement, panel: Signal<ElementRef<HTMLElement> | undefined>, injector: Injector, onRendered?: () => void): void {
    this.show(anchor);
    afterNextRender(
      () => {
        this.update(panel()?.nativeElement);
        onRendered?.();
      },
      { injector },
    );
  }

  private _position(anchor: HTMLElement): void {
    const { estimatedHeight, matchWidth, align } = this._settings;
    const rect = anchor.getBoundingClientRect();
    const panelWidth = this._panel?.offsetWidth ?? 0;
    const panelHeight = this._panel?.scrollHeight ?? estimatedHeight;
    const spaceBelow = window.innerHeight - rect.bottom - PANEL_GAP;
    const spaceAbove = rect.top - PANEL_GAP;
    const openAbove = spaceBelow < Math.min(panelHeight, estimatedHeight) && spaceAbove > spaceBelow;
    const available = Math.max(openAbove ? spaceAbove : spaceBelow, MIN_PANEL_HEIGHT) - VIEWPORT_MARGIN;
    // A start-aligned panel that would run off the right edge is aligned to the anchor's end instead (and vice versa).
    const overflowsRight = align === "start" && panelWidth > 0 && rect.left + panelWidth > window.innerWidth - VIEWPORT_MARGIN;
    const overflowsLeft = align === "end" && panelWidth > 0 && rect.right - panelWidth < VIEWPORT_MARGIN;
    const alignEnd = align === "end" ? !overflowsLeft : overflowsRight;

    this.panelStyle.set({
      ...(alignEnd ? { right: `${Math.max(VIEWPORT_MARGIN, window.innerWidth - rect.right)}px` } : { left: `${Math.max(VIEWPORT_MARGIN, rect.left)}px` }),
      ...(matchWidth ? { minWidth: `${rect.width}px` } : {}),
      maxWidth: `${window.innerWidth - 2 * VIEWPORT_MARGIN}px`,
      ...(openAbove ? { bottom: `${window.innerHeight - rect.top + PANEL_GAP}px` } : { top: `${rect.bottom + PANEL_GAP}px` }),
      // Never let the panel run off-screen. A custom property, because an inline max-height would beat the `panel-max-height` token of the stylesheet.
      "--cube-overlay-available-height": `${available}px`,
    });
  }

  private _attachGlobalListeners(anchor: HTMLElement): void {
    // The anchor can change size while open (chips wrapping, label changing); keep the panel attached to it.
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(() => this.update()) : null;

    // Pointer events and scrolls that originate inside the host (e.g. scrolling the option list) must not close it.
    const onOutsideInteraction = (event: Event): void => {
      const target = event.target as Node;

      if (this._host.contains(target))
        return;

      // Only a scroll of the document or of an element around the host moves the anchor. A log or a chat scrolling elsewhere does not.
      if (event.type === "scroll" && !target.contains(this._host))
        return;

      this.close();
    };
    const onResize = (): void => this.close();

    observer?.observe(anchor);

    document.addEventListener("pointerdown", onOutsideInteraction);
    document.addEventListener("scroll", onOutsideInteraction, true);
    window.addEventListener("resize", onResize);

    this._detachGlobalListeners = (): void => {
      observer?.disconnect();
      document.removeEventListener("pointerdown", onOutsideInteraction);
      document.removeEventListener("scroll", onOutsideInteraction, true);
      window.removeEventListener("resize", onResize);
    };
  }
}
