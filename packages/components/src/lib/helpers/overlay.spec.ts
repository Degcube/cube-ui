import { ApplicationRef, DestroyRef, ElementRef, EnvironmentInjector, createEnvironmentInjector, signal } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { OverlayController, OverlayOptions } from "./overlay";

class ResizeObserverMock implements ResizeObserver {
  public static last: ResizeObserverMock | null = null;

  public readonly observe = jest.fn();
  public readonly unobserve = jest.fn();
  public readonly disconnect = jest.fn();

  constructor(private readonly _callback: ResizeObserverCallback) {
    ResizeObserverMock.last = this;
  }

  public fire(): void {
    this._callback([], this);
  }
}

// jsdom reports a 1024 x 768 window.
const BELOW = { left: 100, right: 300, top: 100, bottom: 130, width: 200 };
const NEAR_THE_BOTTOM = { ...BELOW, top: 700, bottom: 730 };

describe("OverlayController", () => {
  let host: HTMLElement;
  let inside: HTMLElement;
  let outside: HTMLElement;
  let anchor: HTMLElement;
  let injector: EnvironmentInjector;
  let onClose: jest.Mock;

  const place = (element: HTMLElement, rect: Partial<DOMRect>): void => {
    jest.spyOn(element, "getBoundingClientRect").mockReturnValue(rect as DOMRect);
  };
  const create = (options: Partial<OverlayOptions> = {}): OverlayController =>
    new OverlayController({ host, destroyRef: injector.get(DestroyRef), onClose, ...options });
  const opened = (options: Partial<OverlayOptions> = {}): OverlayController => {
    const overlay = create(options);

    overlay.show(anchor);

    return overlay;
  };
  const panel = (offsetWidth: number, scrollHeight: number): HTMLElement => {
    const element = document.createElement("div");

    Object.defineProperty(element, "offsetWidth", { value: offsetWidth });
    Object.defineProperty(element, "scrollHeight", { value: scrollHeight });

    return element;
  };

  beforeEach(() => {
    host = document.createElement("div");
    inside = document.createElement("div");
    outside = document.createElement("div");
    anchor = document.createElement("button");
    host.append(anchor, inside);
    document.body.append(host, outside);
    injector = createEnvironmentInjector([], TestBed.inject(EnvironmentInjector));
    onClose = jest.fn();
    place(anchor, BELOW);
  });

  afterEach(() => {
    if (!injector.destroyed)
      injector.destroy();

    host.remove();
    outside.remove();
    Reflect.deleteProperty(globalThis, "ResizeObserver");
    ResizeObserverMock.last = null;
  });

  describe("constructor", () => {
    it("matchWidth false: leaves the width to the panel", () => {
      expect(opened({ matchWidth: false }).panelStyle()["minWidth"]).toBeUndefined();
    });

    it("small estimatedHeight: stays below the anchor where the default flips", () => {
      place(anchor, NEAR_THE_BOTTOM);

      expect(opened({ estimatedHeight: 30 }).panelStyle()["top"]).toBe("734px");
    });

    it("undefined option: keeps the default", () => {
      place(anchor, NEAR_THE_BOTTOM);

      expect(opened({ estimatedHeight: undefined }).panelStyle()["top"]).toBeUndefined();
    });
  });

  describe("show()", () => {
    it("room below the anchor: opens below it with the anchor width", () => {
      const overlay = opened();

      expect(overlay.open()).toBe(true);
      expect(overlay.panelStyle()).toEqual({ left: "100px", minWidth: "200px", maxWidth: "1008px", top: "134px", "--cube-overlay-available-height": "626px" });
    });

    it("no room below the anchor: flips above it", () => {
      place(anchor, NEAR_THE_BOTTOM);

      expect(opened().panelStyle()).toEqual({
        left: "100px",
        minWidth: "200px",
        maxWidth: "1008px",
        bottom: "72px",
        "--cube-overlay-available-height": "688px",
      });
    });

    it("no room on either side: keeps a usable height", () => {
      place(anchor, { ...BELOW, top: 40, bottom: 720 });

      expect(opened().panelStyle()["--cube-overlay-available-height"]).toBe("112px");
    });

    it("anchor past the left edge: stays inside the viewport", () => {
      place(anchor, { ...BELOW, left: -50 });

      expect(opened().panelStyle()["left"]).toBe("8px");
    });

    it("exactly the estimated room below the anchor: stays below it", () => {
      place(anchor, { ...BELOW, top: 494, bottom: 524 });

      expect(opened().panelStyle()["top"]).toBe("528px");
    });

    it("same room on both sides of the anchor: stays below it", () => {
      place(anchor, { ...BELOW, top: 100, bottom: 668 });

      expect(opened().panelStyle()["top"]).toBe("672px");
    });

    it("unmeasured panel at the right edge: stays aligned to the start of the anchor", () => {
      place(anchor, { ...BELOW, left: 1020, right: 1100 });

      expect(opened().panelStyle()["left"]).toBe("1020px");
    });

    it("unmeasured end aligned panel at the left edge: stays aligned to the end of the anchor", () => {
      place(anchor, { ...BELOW, left: -50, right: 5 });
      const overlay = create();

      overlay.configure({ align: "end" });
      overlay.show(anchor);

      expect(overlay.panelStyle()["right"]).toBe("1019px");
    });

    it("already open: keeps the first anchor", () => {
      const overlay = opened();
      const other = document.createElement("button");

      place(other, { ...BELOW, left: 500 });
      overlay.show(other);

      expect(overlay.panelStyle()["left"]).toBe("100px");
    });
  });

  describe("configure()", () => {
    it("align end while open: moves the panel to the end of the anchor", () => {
      const overlay = opened();

      overlay.configure({ align: "end" });

      expect(overlay.panelStyle()["right"]).toBe("724px");
      expect(overlay.panelStyle()["left"]).toBeUndefined();
    });

    it("align end while closed: applies from the next show on", () => {
      const overlay = create();

      overlay.configure({ align: "end" });

      expect(overlay.panelStyle()).toEqual({});

      overlay.show(anchor);

      expect(overlay.panelStyle()["right"]).toBe("724px");
    });

    it("undefined setting: keeps the current one", () => {
      const overlay = opened({ matchWidth: false });

      overlay.configure({ matchWidth: undefined });

      expect(overlay.panelStyle()["minWidth"]).toBeUndefined();
    });
  });

  describe("update()", () => {
    it("panel running off the right edge: aligns it to the end of the anchor", () => {
      place(anchor, { ...BELOW, left: 900, right: 1000 });
      const overlay = opened();

      overlay.update(panel(120, 100));

      expect(overlay.panelStyle()["right"]).toBe("24px");
      expect(overlay.panelStyle()["left"]).toBeUndefined();
    });

    it("panel ending exactly at the viewport margin: stays aligned to the start of the anchor", () => {
      place(anchor, { ...BELOW, left: 900, right: 1000 });
      const overlay = opened();

      overlay.update(panel(116, 100));

      expect(overlay.panelStyle()["left"]).toBe("900px");
    });

    it("end aligned panel running off the left edge: aligns it to the start of the anchor", () => {
      place(anchor, { ...BELOW, left: 10, right: 100 });
      const overlay = opened();

      overlay.configure({ align: "end" });
      overlay.update(panel(300, 100));

      expect(overlay.panelStyle()["left"]).toBe("10px");
      expect(overlay.panelStyle()["right"]).toBeUndefined();
    });

    it("end aligned panel starting exactly at the viewport margin: stays aligned to the end of the anchor", () => {
      place(anchor, { ...BELOW, left: 10, right: 100 });
      const overlay = opened();

      overlay.configure({ align: "end" });
      overlay.update(panel(92, 100));

      expect(overlay.panelStyle()["right"]).toBe("924px");
    });

    it("panel shorter than the estimate: stays below the anchor", () => {
      place(anchor, NEAR_THE_BOTTOM);
      const overlay = opened();

      overlay.update(panel(100, 30));

      expect(overlay.panelStyle()["top"]).toBe("734px");
      expect(overlay.panelStyle()["bottom"]).toBeUndefined();
    });

    it("without a panel: re-measures against the anchor", () => {
      const overlay = opened();

      place(anchor, { ...BELOW, left: 200 });
      overlay.update();

      expect(overlay.panelStyle()["left"]).toBe("200px");
    });

    it("closed: changes nothing", () => {
      const overlay = create();

      overlay.update(panel(300, 100));

      expect(overlay.panelStyle()).toEqual({});
    });
  });

  describe("showAndMeasure()", () => {
    const render = (): void => TestBed.inject(ApplicationRef).tick();

    beforeEach(() => place(anchor, { ...BELOW, left: 900, right: 1000 }));

    it("closed: shows at once and measures the panel after the render", () => {
      const overlay = create();

      overlay.showAndMeasure(anchor, signal(new ElementRef(panel(120, 100))), injector);

      expect(overlay.open()).toBe(true);
      expect(overlay.panelStyle()["left"]).toBe("900px");

      render();

      expect(overlay.panelStyle()["right"]).toBe("24px");
    });

    it("already open: keeps the first anchor and measures again", () => {
      const overlay = opened();
      const other = document.createElement("button");

      place(other, { ...BELOW, left: 500, right: 600 });
      overlay.showAndMeasure(other, signal(new ElementRef(panel(120, 100))), injector);
      render();

      expect(overlay.panelStyle()["right"]).toBe("24px");
    });

    it("with onRendered: runs it once the panel is measured", () => {
      const overlay = create();
      const styles: Record<string, string>[] = [];

      overlay.showAndMeasure(anchor, signal(new ElementRef(panel(120, 100))), injector, () => styles.push(overlay.panelStyle()));

      expect(styles).toEqual([]);

      render();

      expect(styles).toEqual([overlay.panelStyle()]);
      expect(styles[0]["right"]).toBe("24px");
    });

    it("panel not rendered: keeps the estimate and still runs onRendered", () => {
      const overlay = create();
      const onRendered = jest.fn();

      overlay.showAndMeasure(anchor, signal(undefined), injector, onRendered);
      render();

      expect(overlay.panelStyle()["left"]).toBe("900px");
      expect(onRendered).toHaveBeenCalledTimes(1);
    });
  });

  describe("close()", () => {
    it("open: closes and reports it once", () => {
      const overlay = opened();

      overlay.close();
      overlay.close();

      expect(overlay.open()).toBe(false);
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("closed: reports nothing", () => {
      create().close();

      expect(onClose).not.toHaveBeenCalled();
    });

    it("measured panel: forgets it for the next show", () => {
      place(anchor, { ...BELOW, left: 900, right: 1000 });
      const overlay = opened();

      overlay.update(panel(300, 100));
      overlay.close();
      overlay.show(anchor);

      expect(overlay.panelStyle()["left"]).toBe("900px");
    });
  });

  describe("pointerdown", () => {
    it("outside the host: closes", () => {
      const overlay = opened();

      outside.dispatchEvent(new Event("pointerdown", { bubbles: true }));

      expect(overlay.open()).toBe(false);
      expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("inside the host: stays open", () => {
      const overlay = opened();

      inside.dispatchEvent(new Event("pointerdown", { bubbles: true }));

      expect(overlay.open()).toBe(true);
    });
  });

  describe("scroll", () => {
    it("of the document: closes", () => {
      const overlay = opened();

      document.dispatchEvent(new Event("scroll"));

      expect(overlay.open()).toBe(false);
    });

    it("of an element around the host: closes, although scroll events do not bubble", () => {
      const overlay = opened();

      document.body.dispatchEvent(new Event("scroll"));

      expect(overlay.open()).toBe(false);
    });

    it("of an element beside the host, which cannot move the anchor: stays open", () => {
      const overlay = opened();

      outside.dispatchEvent(new Event("scroll"));

      expect(overlay.open()).toBe(true);
    });

    it("inside the host: stays open", () => {
      const overlay = opened();

      inside.dispatchEvent(new Event("scroll"));

      expect(overlay.open()).toBe(true);
    });
  });

  describe("window resize", () => {
    it("open: closes", () => {
      const overlay = opened();

      window.dispatchEvent(new Event("resize"));

      expect(overlay.open()).toBe(false);
    });
  });

  describe("anchor resize", () => {
    beforeEach(() => {
      Object.defineProperty(globalThis, "ResizeObserver", { value: ResizeObserverMock, configurable: true, writable: true });
    });

    it("open: observes the anchor and moves the panel along", () => {
      const overlay = opened();
      const observer = ResizeObserverMock.last as ResizeObserverMock;

      expect(observer.observe).toHaveBeenCalledWith(anchor);

      place(anchor, { ...BELOW, bottom: 180 });
      observer.fire();

      expect(overlay.panelStyle()["top"]).toBe("184px");
    });

    it("close: stops observing", () => {
      const overlay = opened();

      overlay.close();

      expect(ResizeObserverMock.last?.disconnect).toHaveBeenCalledTimes(1);
    });
  });

  describe("destroy", () => {
    it("open: stops listening without closing", () => {
      const overlay = opened();

      injector.destroy();
      outside.dispatchEvent(new Event("pointerdown", { bubbles: true }));
      window.dispatchEvent(new Event("resize"));

      expect(overlay.open()).toBe(true);
      expect(onClose).not.toHaveBeenCalled();
    });
  });
});
