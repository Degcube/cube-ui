import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { PointerDragDirective } from "./pointer-drag.directive";

@Component({
  imports: [PointerDragDirective],
  template: `<div
    class="surface"
    [cubePointerDrag]="enabled()"
    (dragStart)="log.push('start:' + $event.clientX)"
    (dragMove)="log.push('move:' + $event.clientX)"
    (dragEnd)="log.push('end')">
    {{ rendered() }}
  </div>`,
})
class HostComponent {
  public readonly enabled = signal<boolean>(true);
  public readonly log: string[] = [];
  public renders = 0;

  public rendered(): string {
    this.renders++;

    return "";
  }
}

@Component({
  imports: [PointerDragDirective],
  template: `<div class="surface" cubePointerDrag (dragStart)="started = true"></div>`,
})
class BareHostComponent {
  public started = false;
}

describe("PointerDragDirective", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let surface: HTMLElement;

  /** jsdom has no PointerEvent; a MouseEvent with a pointerId carries everything the directive reads. */
  const pointer = (type: string, clientX: number, button = 0): MouseEvent => {
    const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX, button });

    Object.defineProperty(event, "pointerId", { value: 7 });
    surface.dispatchEvent(event);

    return event;
  };
  const lostCapture = (): void => {
    surface.dispatchEvent(new Event("lostpointercapture"));
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
    surface = fixture.nativeElement.querySelector(".surface");
    surface.setPointerCapture = jest.fn();
  });

  describe("pointerdown", () => {
    it("primary button: cancels the default action, captures the pointer and emits (dragStart)", () => {
      const event = pointer("pointerdown", 10);

      expect(event.defaultPrevented).toBe(true);
      expect(surface.setPointerCapture).toHaveBeenCalledWith(7);
      expect(host.log).toEqual(["start:10"]);
    });

    it.each([
      ["middle", 1],
      ["right", 2],
    ])("%s button: leaves the press to the browser", (_name, button) => {
      const event = pointer("pointerdown", 10, button);

      expect(event.defaultPrevented).toBe(false);
      expect(surface.setPointerCapture).not.toHaveBeenCalled();
      expect(host.log).toEqual([]);
    });

    it("disabled: leaves the press to the browser", async () => {
      host.enabled.set(false);
      await fixture.whenStable();

      const event = pointer("pointerdown", 10);

      expect(event.defaultPrevented).toBe(false);
      expect(surface.setPointerCapture).not.toHaveBeenCalled();
      expect(host.log).toEqual([]);
    });

    it("bare attribute: accepts the press", async () => {
      const bareFixture = TestBed.createComponent(BareHostComponent);

      await bareFixture.whenStable();
      surface = bareFixture.nativeElement.querySelector(".surface");
      surface.setPointerCapture = jest.fn();

      pointer("pointerdown", 10);
      expect(bareFixture.componentInstance.started).toBe(true);
    });
  });

  describe("pointermove", () => {
    it("during a drag: cancels the default action and emits (dragMove)", () => {
      pointer("pointerdown", 10);

      const event = pointer("pointermove", 20);

      expect(event.defaultPrevented).toBe(true);
      expect(host.log).toEqual(["start:10", "move:20"]);
    });

    it("without a press: emits nothing", () => {
      const event = pointer("pointermove", 20);

      expect(event.defaultPrevented).toBe(false);
      expect(host.log).toEqual([]);
    });

    it("without a press: starts no change detection", async () => {
      const renders = host.renders;

      pointer("pointermove", 20);
      await fixture.whenStable();

      expect(host.renders).toBe(renders);
    });

    it("after a press of the right button: emits nothing", () => {
      pointer("pointerdown", 10, 2);
      pointer("pointermove", 20);
      expect(host.log).toEqual([]);
    });

    it("disabled during a drag: keeps following the pointer", async () => {
      pointer("pointerdown", 10);
      host.enabled.set(false);
      await fixture.whenStable();

      pointer("pointermove", 20);
      expect(host.log).toEqual(["start:10", "move:20"]);
    });

    it("after the end of the drag: emits nothing", () => {
      pointer("pointerdown", 10);
      lostCapture();
      pointer("pointermove", 20);
      expect(host.log).toEqual(["start:10", "end"]);
    });
  });

  describe("lostpointercapture", () => {
    it("during a drag: emits (dragEnd)", () => {
      pointer("pointerdown", 10);
      lostCapture();
      expect(host.log).toEqual(["start:10", "end"]);
    });

    it("second time: emits (dragEnd) once", () => {
      pointer("pointerdown", 10);
      lostCapture();
      lostCapture();
      expect(host.log).toEqual(["start:10", "end"]);
    });

    it("after a refused press, as an implicitly captured touch: emits nothing", () => {
      pointer("pointerdown", 10, 2);
      lostCapture();
      expect(host.log).toEqual([]);
    });
  });
});
