import { ApplicationRef, ChangeDetectionStrategy, Component, InjectionToken, Injector, ViewContainerRef, inject, input, viewChild } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { DialogContentTemplateDirective, DialogFooterTemplateDirective } from "../components/dialog/dialog-templates.directive";
import { DialogRef, injectDialogRef } from "../components/dialog/dialog-ref";
import { DialogService } from "./dialog.service";

interface EditData {
  name: string;
}

const GREETING = new InjectionToken<string>("greeting");

@Component({
  imports: [DialogFooterTemplateDirective],
  template: `
    <p class="data">{{ dialog.data.name }} / {{ greeting }}</p>
    <ng-template cubeDialogFooter>
      <button class="save" type="button" (click)="dialog.close(dialog.data.name.toUpperCase())">Save</button>
    </ng-template>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class EditComponent {
  public readonly dialog = injectDialogRef<string, EditData>();
  public readonly greeting = inject(GREETING, { optional: true }) ?? "none";
}

@Component({
  template: `<p class="plain">{{ label() }}</p>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class PlainComponent {
  public readonly label = input<string>("default");
}

@Component({
  template: "",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class ClosesItselfComponent {
  constructor() {
    injectDialogRef().close();
  }
}

@Component({
  imports: [DialogContentTemplateDirective],
  template: `
    <ng-template cubeDialogContent let-dialog let-close="close">
      <span class="tpl">{{ dialog.data }}</span>
      <button class="tpl-close" type="button" (click)="close(42)">pick</button>
    </ng-template>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class HostComponent {
  public readonly dialogs = inject(DialogService);
  public readonly viewContainerRef = inject(ViewContainerRef);

  public readonly content = viewChild.required(DialogContentTemplateDirective<number, string>);
}

describe("DialogService", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;

  const dialogs = (): HTMLElement[] => Array.from(document.querySelectorAll<HTMLElement>(".cube-dialog"));
  const dialog = (): HTMLElement => {
    const all = dialogs();

    expect(all.length).toBeGreaterThan(0);

    return all[all.length - 1];
  };
  const settle = async (ms = 250): Promise<void> => {
    await jest.advanceTimersByTimeAsync(ms);
    await jest.advanceTimersByTimeAsync(20);
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
    jest.useFakeTimers();
  });

  afterEach(async () => {
    host.dialogs.closeAll();
    await settle();
    jest.useRealTimers();
    expect(dialogs()).toHaveLength(0);
  });

  describe("open()", () => {
    it("component: renders it with its data in a dialog in the body", async () => {
      void host.dialogs.open<string, EditData>(EditComponent, { header: "Edit", data: { name: "ada" } });

      await settle(0);

      expect(dialog().parentElement).toBe(document.body);
      expect(dialog().querySelector(".cube-dialog__title")?.textContent).toBe("Edit");
      expect(dialog().querySelector(".cube-dialog__body .data")?.textContent).toBe("ada / none");
      expect(dialog().querySelector(".cube-dialog__dialog")?.hasAttribute("open")).toBe(true);
      expect(dialog().querySelector(".cube-dialog__close")).not.toBeNull();
      expect(dialog().querySelector(".cube-dialog__footer .save")).not.toBeNull();
    });

    it("template: renders it with the dialog data", async () => {
      void host.dialogs.open<number, string>(host.content().template, { data: "payload" });

      await settle(0);
      expect(dialog().querySelector(".tpl")?.textContent).toBe("payload");
    });

    it("inputs: sets them on a dialog-agnostic component", async () => {
      void host.dialogs.open(PlainComponent, { inputs: { label: "hello" } });

      await settle(0);

      expect(dialog().querySelector(".plain")?.textContent).toBe("hello");
    });

    it("closable false: renders no close button", async () => {
      void host.dialogs.open(PlainComponent, { closable: false });

      await settle(0);

      expect(dialog().querySelector(".cube-dialog__close")).toBeNull();
    });

    it("position and hostClass: sets the classes of the dialog", async () => {
      void host.dialogs.open(PlainComponent, { position: "top", hostClass: "one two" });

      await settle(0);

      expect(dialog().classList.contains("cube-dialog--top")).toBe(true);
      expect(dialog().classList.contains("one")).toBe(true);
      expect(dialog().classList.contains("two")).toBe(true);
    });

    it("width: sets the dialog width", async () => {
      void host.dialogs.open(PlainComponent, { width: "40rem" });

      await settle(0);

      const element = dialog().querySelector<HTMLElement>(".cube-dialog__dialog")!;

      expect(element.style.getPropertyValue("--cube-dialog-width")).toBe("40rem");
    });

    it("role and ARIA options: sets them on the dialog element", async () => {
      void host.dialogs.open(PlainComponent, {
        role: "alertdialog",
        ariaLabel: "Plain",
        ariaLabelledBy: "title-id",
        ariaDescribedBy: "text-id",
      });

      await settle(0);

      const element = dialog().querySelector<HTMLElement>(".cube-dialog__dialog")!;

      expect(element.getAttribute("role")).toBe("alertdialog");
      expect(element.getAttribute("aria-label")).toBe("Plain");
      expect(element.getAttribute("aria-labelledby")).toBe("title-id");
      expect(element.getAttribute("aria-describedby")).toBe("text-id");
    });

    it("injector: resolves content dependencies through it", async () => {
      const injector = Injector.create({ providers: [{ provide: GREETING, useValue: "hi" }], parent: TestBed.inject(Injector) });

      void host.dialogs.open<string, EditData>(EditComponent, { data: { name: "n" }, injector });
      await settle(0);

      expect(dialog().querySelector(".data")?.textContent).toBe("n / hi");
    });

    it("viewContainerRef: creates the dialog there", async () => {
      void host.dialogs.open<string, EditData>(EditComponent, { data: { name: "n" }, viewContainerRef: host.viewContainerRef });
      await settle(0);

      const element: HTMLElement = fixture.nativeElement;

      expect(element.nextElementSibling?.classList.contains("cube-dialog")).toBe(true);
    });
  });

  describe("ref.closed", () => {
    it("component closes with a result: resolves with it", async () => {
      const ref = host.dialogs.open<string, EditData>(EditComponent, { header: "Edit", data: { name: "ada" } });

      await settle(0);

      dialog().querySelector<HTMLButtonElement>(".cube-dialog__footer .save")!.click();
      await settle();
      await expect(ref.closed).resolves.toBe("ADA");
      expect(dialogs()).toHaveLength(0);
    });

    it("template closes with a result: resolves with it", async () => {
      const ref = host.dialogs.open<number, string>(host.content().template, { data: "payload" });

      await settle(0);

      dialog().querySelector<HTMLButtonElement>(".tpl-close")!.click();
      await settle();
      await expect(ref.closed).resolves.toBe(42);
    });

    it("Escape: resolves with undefined", async () => {
      const first = host.dialogs.open<string, EditData>(EditComponent, { data: { name: "a" } });

      await settle(0);
      dialog()
        .querySelector(".cube-dialog__dialog")!
        .dispatchEvent(new Event("cancel", { cancelable: true }));

      await settle();
      await expect(first.closed).resolves.toBeUndefined();
    });

    it("close button: resolves with undefined", async () => {
      const second = host.dialogs.open<string, EditData>(EditComponent, { data: { name: "b" } });

      await settle(0);
      dialog().querySelector<HTMLButtonElement>(".cube-dialog__close")!.click();
      await settle();
      await expect(second.closed).resolves.toBeUndefined();
    });
  });

  describe("ref.close()", () => {
    it("before the first render: settles without leftovers", async () => {
      const appRef = TestBed.inject(ApplicationRef);
      const views = appRef.viewCount;
      const ref = host.dialogs.open<string, EditData>(EditComponent, { data: { name: "x" } });

      ref.close("early");
      await settle();
      await expect(ref.closed).resolves.toBe("early");

      expect(dialogs()).toHaveLength(0);
      expect(appRef.viewCount).toBe(views);
    });

    it("from the constructor of the content: settles without leftovers", async () => {
      const appRef = TestBed.inject(ApplicationRef);
      const views = appRef.viewCount;
      const fromContent = host.dialogs.open(ClosesItselfComponent);

      await settle();
      await expect(fromContent.closed).resolves.toBeUndefined();

      expect(dialogs()).toHaveLength(0);
      expect(appRef.viewCount).toBe(views);
    });

    it("after the engine closed the element but before its close event: settles", async () => {
      const ref = host.dialogs.open<string, EditData>(EditComponent, { data: { name: "x" } });

      await settle(0);
      dialog().querySelector(".cube-dialog__dialog")!.removeAttribute("open");

      ref.close("saved");
      await settle();

      await expect(ref.closed).resolves.toBe("saved");
      expect(dialogs()).toHaveLength(0);
    });

    it("called again: keeps the first result", async () => {
      const closedByCaller = host.dialogs.open<string, EditData>(EditComponent, { data: { name: "x" } });

      await settle(0);
      closedByCaller.close("first");
      closedByCaller.close("second");
      host.dialogs.closeAll();
      await settle();
      await expect(closedByCaller.closed).resolves.toBe("first");
    });

    it("after a dismissal started: keeps the dismiss result", async () => {
      const dismissed = host.dialogs.open<string, EditData>(EditComponent, { data: { name: "y" } });

      await settle(0);
      dialog().querySelector<HTMLButtonElement>(".cube-dialog__close")!.click();
      expect(dismissed.closing()).toBe(true);
      dismissed.close("too late");
      await settle();
      await expect(dismissed.closed).resolves.toBeUndefined();
    });
  });

  describe("ref.busy", () => {
    let ref: DialogRef<string, EditData>;

    beforeEach(async () => {
      ref = host.dialogs.open<string, EditData>(EditComponent, { data: { name: "x" } });

      await settle(0);

      ref.busy.set(true);
      await settle(0);
    });

    // closeAll() in the outer afterEach leaves a busy dialog open.
    afterEach(() => {
      ref.close();
    });

    it("true: disables the close button", () => {
      expect(dialog().querySelector<HTMLButtonElement>(".cube-dialog__close")?.disabled).toBe(true);
    });

    it("true: ignores Escape", async () => {
      const element = dialog().querySelector<HTMLElement>(".cube-dialog__dialog")!;

      element.dispatchEvent(new Event("cancel", { cancelable: true }));
      element.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      await settle();
      expect(dialogs()).toHaveLength(1);
      expect(ref.closing()).toBe(false);
    });

    it("true: still closes through ref.close()", async () => {
      ref.close("saved");
      await settle();
      await expect(ref.closed).resolves.toBe("saved");
    });
  });

  describe("closeAll()", () => {
    it("open dialog: resolves closed with undefined", async () => {
      const third = host.dialogs.open<string, EditData>(EditComponent, { data: { name: "c" } });

      await settle(0);
      host.dialogs.closeAll();
      await settle();
      await expect(third.closed).resolves.toBeUndefined();
    });
  });
});
