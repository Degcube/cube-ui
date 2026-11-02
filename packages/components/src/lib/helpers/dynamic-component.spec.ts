import {
  ApplicationRef,
  ChangeDetectionStrategy,
  Component,
  ComponentRef,
  InjectionToken,
  Injector,
  ViewContainerRef,
  inject,
  signal,
  viewChild,
} from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { attachComponent, createDetachedComponent } from "./dynamic-component";

const GREETING = new InjectionToken<string>("GREETING");

@Component({
  selector: "cube-probe",
  template: `<p>{{ greeting }} {{ name() }}</p>
    <ng-content />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class ProbeComponent {
  public readonly greeting = inject(GREETING);

  public readonly name = signal<string>("Ann");
}

@Component({ template: `<ng-container #slot />` })
class ContainerHostComponent {
  public readonly slot = viewChild.required("slot", { read: ViewContainerRef });
}

describe("createDetachedComponent()", () => {
  let injector: Injector;
  let ref: ComponentRef<ProbeComponent>;

  const element = (): HTMLElement => ref.location.nativeElement;

  beforeEach(() => {
    injector = Injector.create({ providers: [{ provide: GREETING, useValue: "Hello" }], parent: TestBed.inject(Injector) });
  });

  afterEach(() => {
    ref.destroy();
  });

  it("by default: leaves the element unplaced and resolves through the element injector", () => {
    ref = createDetachedComponent(ProbeComponent, injector);

    expect(element().isConnected).toBe(false);
    expect(ref.instance.greeting).toBe("Hello");
  });

  it("signal change: renders through the application", async () => {
    ref = createDetachedComponent(ProbeComponent, injector);

    ref.instance.name.set("Bea");
    await TestBed.inject(ApplicationRef).whenStable();

    expect(element().textContent).toContain("Hello Bea");
  });

  it("projectable nodes: projects them", () => {
    ref = createDetachedComponent(ProbeComponent, injector, [[document.createTextNode("projected")]]);

    expect(element().textContent).toContain("projected");
  });
});

describe("attachComponent()", () => {
  let injector: Injector;

  beforeEach(() => {
    injector = Injector.create({ providers: [{ provide: GREETING, useValue: "Hello" }], parent: TestBed.inject(Injector) });
  });

  it("no view container: appends the element to the body", () => {
    const attached = attachComponent(ProbeComponent, { injector });
    const element: HTMLElement = attached.ref.location.nativeElement;

    expect(element.parentElement).toBe(document.body);

    attached.destroy();
  });

  it("destroy without a view container: removes the element and destroys the component", () => {
    const attached = attachComponent(ProbeComponent, { injector });
    const element: HTMLElement = attached.ref.location.nativeElement;
    const destroyed = jest.fn();

    attached.ref.onDestroy(destroyed);
    attached.destroy();

    expect(element.isConnected).toBe(false);
    expect(destroyed).toHaveBeenCalledTimes(1);
  });

  describe("view container", () => {
    it("given: places the component in it instead of the body with the projected nodes", async () => {
      const fixture = TestBed.createComponent(ContainerHostComponent);

      await fixture.whenStable();

      const attached = attachComponent(ProbeComponent, {
        injector,
        viewContainerRef: fixture.componentInstance.slot(),
        projectableNodes: [[document.createTextNode("projected")]],
      });
      const element: HTMLElement = attached.ref.location.nativeElement;

      expect(element.parentElement).toBe(fixture.nativeElement);
      expect(element.textContent).toContain("projected");
    });

    it("destroy: removes the component from the container", async () => {
      const fixture = TestBed.createComponent(ContainerHostComponent);

      await fixture.whenStable();

      const slot = fixture.componentInstance.slot();
      const attached = attachComponent(ProbeComponent, { injector, viewContainerRef: slot });

      attached.destroy();

      expect(slot.length).toBe(0);
      expect(fixture.nativeElement.querySelector("cube-probe")).toBeNull();
    });
  });
});
