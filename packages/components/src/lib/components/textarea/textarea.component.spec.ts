import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FormControl, ReactiveFormsModule, Validators } from "@angular/forms";
import { CubeSize, CubeVariant } from "../../interfaces/cube-size";
import { TextareaComponent } from "./textarea.component";

@Component({
  imports: [TextareaComponent, ReactiveFormsModule],
  template: `<cube-textarea
    label="Bio"
    placeholder="Tell us more"
    [rows]="2"
    [maxlength]="maxlength()"
    [showCount]="showCount()"
    [autoResize]="autoResize()"
    [maxRows]="maxRows()"
    [size]="size()"
    [variant]="variant()"
    [inputId]="inputId()"
    [ariaLabel]="ariaLabel()"
    [ariaDescribedBy]="describedBy()"
    [formControl]="control" />`,
})
class HostComponent {
  public readonly control = new FormControl<string>("", { nonNullable: true, validators: [Validators.required] });
  public readonly maxlength = signal<number | null>(null);
  public readonly showCount = signal<boolean>(false);
  public readonly autoResize = signal<boolean>(false);
  public readonly maxRows = signal<number | null>(null);
  public readonly size = signal<CubeSize>("md");
  public readonly variant = signal<CubeVariant>("outlined");
  public readonly inputId = signal<string>("");
  public readonly ariaLabel = signal<string>("");
  public readonly describedBy = signal<string>("");
}

class ResizeObserverMock {
  public static instances: ResizeObserverMock[] = [];
  public observed: Element[] = [];
  public disconnected = false;

  constructor(private readonly _callback: ResizeObserverCallback) {
    ResizeObserverMock.instances.push(this);
  }

  public observe(target: Element): void {
    this.observed.push(target);
  }

  public unobserve(): void {
    // Not needed by the component; part of the ResizeObserver interface only.
  }

  public disconnect(): void {
    this.disconnected = true;
  }

  public trigger(width: number): void {
    const entry = { contentRect: { width } } as unknown as ResizeObserverEntry;

    this._callback([entry], this as unknown as ResizeObserver);
  }
}

describe("TextareaComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let field: HTMLTextAreaElement;

  beforeEach(async () => {
    ResizeObserverMock.instances = [];
    Object.defineProperty(globalThis, "ResizeObserver", { value: ResizeObserverMock, configurable: true, writable: true });
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
    field = fixture.nativeElement.querySelector("textarea");
  });

  afterEach(() => {
    Reflect.deleteProperty(globalThis, "ResizeObserver");
  });

  describe("form control", () => {
    it("by default: links the label to the native textarea", () => {
      const label: HTMLLabelElement = fixture.nativeElement.querySelector("label");

      expect(label.textContent).toContain("Bio");
      expect(label.getAttribute("for")).toBe(field.id);
      expect(field.placeholder).toBe("Tell us more");
      expect(field.rows).toBe(2);
    });

    it("value set from outside: shows it in the textarea of a filled host", async () => {
      const hostElement: HTMLElement = fixture.nativeElement.querySelector("cube-textarea");

      expect(hostElement.classList).not.toContain("cube-textarea--filled");

      host.control.setValue("Hello\nWorld");
      await fixture.whenStable();

      expect(field.value).toBe("Hello\nWorld");
      expect(hostElement.classList).toContain("cube-textarea--filled");
    });

    it("touched and invalid: marks the host invalid", async () => {
      const hostElement: HTMLElement = fixture.nativeElement.querySelector("cube-textarea");

      expect(hostElement.classList).not.toContain("cube-textarea--invalid");

      field.dispatchEvent(new Event("blur"));
      await fixture.whenStable();

      expect(host.control.touched).toBe(true);
      expect(hostElement.classList).toContain("cube-textarea--invalid");
      expect(field.getAttribute("aria-invalid")).toBe("true");
    });

    it("disabled: disables the textarea", async () => {
      host.control.disable();
      await fixture.whenStable();

      expect(field.disabled).toBe(true);
      expect(fixture.nativeElement.querySelector("cube-textarea").classList).toContain("cube-textarea--disabled");
    });
  });

  describe("[size]", () => {
    it("lg: sets the size modifier", async () => {
      const hostElement: HTMLElement = fixture.nativeElement.querySelector("cube-textarea");

      host.size.set("lg");
      await fixture.whenStable();

      expect(hostElement.classList).toContain("cube-textarea--lg");
    });
  });

  describe("[variant]", () => {
    it("filled: sets the variant modifier", async () => {
      const hostElement: HTMLElement = fixture.nativeElement.querySelector("cube-textarea");

      host.variant.set("filled");
      await fixture.whenStable();

      expect(hostElement.classList).toContain("cube-textarea--variant-filled");
    });
  });

  describe("[inputId]", () => {
    it("by default: generates an id", () => {
      expect(field.id).toMatch(/^cube-textarea-\d+$/);
    });

    it("set: uses it for the textarea and its label", async () => {
      host.inputId.set("bio-field");
      await fixture.whenStable();

      expect(field.id).toBe("bio-field");
      expect(fixture.nativeElement.querySelector("label").getAttribute("for")).toBe("bio-field");
    });
  });

  describe("[ariaDescribedBy]", () => {
    it("set with the counter shown: lists the counter first, then the given ids", async () => {
      host.maxlength.set(100);
      host.showCount.set(true);
      host.describedBy.set("bio-help");
      await fixture.whenStable();

      expect(field.getAttribute("aria-describedby")).toBe(`${field.id}-count bio-help`);
    });

    it("set without a counter: lists the given ids", async () => {
      host.describedBy.set("bio-help");
      await fixture.whenStable();

      expect(field.getAttribute("aria-describedby")).toBe("bio-help");
    });
  });

  describe("[ariaLabel]", () => {
    it("set: names the textarea", async () => {
      host.ariaLabel.set("Biography");
      await fixture.whenStable();

      expect(field.getAttribute("aria-label")).toBe("Biography");
    });
  });

  describe("[maxlength]", () => {
    it("set: forwards the limit to the textarea", async () => {
      host.maxlength.set(20);
      await fixture.whenStable();

      expect(field.getAttribute("maxlength")).toBe("20");
    });
  });

  describe("[showCount]", () => {
    beforeEach(() => {
      host.showCount.set(true);
      host.maxlength.set(20);
    });

    it("with a maxlength: describes the textarea with a silent counter", async () => {
      host.control.setValue("abc");
      await fixture.whenStable();

      const count: HTMLElement = fixture.nativeElement.querySelector(".cube-textarea__count");

      expect(count.textContent?.replace(/\s+/g, " ").trim()).toBe("3 / 20");
      expect(count.hasAttribute("aria-live")).toBe(false);
      expect(field.getAttribute("aria-describedby")).toBe(count.id);
    });

    it("below 90% of the maxlength: announces nothing", async () => {
      host.control.setValue("0123456789abcdefg");
      await fixture.whenStable();

      const status: HTMLElement = fixture.nativeElement.querySelector(".cube-textarea__limit-status");

      expect(status.getAttribute("role")).toBe("status");
      expect(status.textContent).toBe("");
    });

    it("from 90% of the maxlength: announces the remaining characters", async () => {
      host.control.setValue("0123456789abcdefgh");
      await fixture.whenStable();

      const status: HTMLElement = fixture.nativeElement.querySelector(".cube-textarea__limit-status");

      expect(status.textContent).toBe("2 characters remaining");
    });

    it("at the maxlength: announces the limit", async () => {
      host.control.setValue("0123456789abcdefghij");
      await fixture.whenStable();

      const status: HTMLElement = fixture.nativeElement.querySelector(".cube-textarea__limit-status");

      expect(status.textContent).toBe("Character limit reached");
    });
  });

  describe("[autoResize]", () => {
    beforeEach(async () => {
      Object.defineProperty(field, "scrollHeight", { value: 90, configurable: true });

      host.autoResize.set(true);
      host.control.setValue("one\ntwo\nthree");
      await fixture.whenStable();
    });

    it("true: sets an explicit height", () => {
      expect(fixture.nativeElement.querySelector("cube-textarea").classList).toContain("cube-textarea--auto-resize");
      expect(field.style.height).toBe("90px");
      expect(field.style.overflowY).toBe("hidden");
    });

    it("border-box field with borders: adds them to the height, so nothing is left to scroll", async () => {
      field.style.boxSizing = "border-box";
      field.style.borderTopWidth = "1px";
      field.style.borderBottomWidth = "1px";

      host.control.setValue("one\ntwo\nthree\nfour");
      await fixture.whenStable();

      expect(field.style.height).toBe("92px");
    });

    it("turned off: clears the explicit height", async () => {
      host.autoResize.set(false);
      await fixture.whenStable();

      expect(field.style.height).toBe("");
      expect(field.style.overflowY).toBe("");
    });

    it("turned off: stops observing the width", async () => {
      const observer = ResizeObserverMock.instances.find((instance) => instance.observed.includes(field));

      host.autoResize.set(false);
      await fixture.whenStable();

      expect(observer?.disconnected).toBe(true);
    });
  });

  describe("[maxRows]", () => {
    beforeEach(() => {
      // jsdom does not lay out, so provide a scroll height and a line height to measure against.
      Object.defineProperty(field, "scrollHeight", { value: 200, configurable: true });
      field.style.lineHeight = "20px";
    });

    it("content beyond the cap: caps the height with a scrollbar", async () => {
      field.style.boxSizing = "content-box";

      host.autoResize.set(true);
      host.maxRows.set(3);
      host.control.setValue("a\nb\nc\nd\ne\nf\ng\nh\ni\nj");
      await fixture.whenStable();

      expect(field.style.height).toBe("60px");
      expect(field.style.overflowY).toBe("auto");
    });

    it("removed: lifts the cap", async () => {
      field.style.boxSizing = "content-box";

      host.autoResize.set(true);
      host.maxRows.set(3);
      host.control.setValue("a\nb\nc\nd\ne\nf\ng\nh\ni\nj");
      await fixture.whenStable();

      host.maxRows.set(null);
      await fixture.whenStable();
      expect(field.style.height).toBe("200px");
      expect(field.style.overflowY).toBe("hidden");
    });

    it("border-box sizing: adds padding and border to the cap", async () => {
      field.style.boxSizing = "border-box";
      field.style.paddingTop = "4px";
      field.style.paddingBottom = "6px";
      field.style.borderTopWidth = "1px";
      field.style.borderBottomWidth = "2px";

      host.autoResize.set(true);
      host.maxRows.set(3);
      await fixture.whenStable();

      expect(field.style.height).toBe("73px");
      expect(field.style.overflowY).toBe("auto");
    });
  });

  describe("input", () => {
    it("typed text: updates the control as dirty", () => {
      field.value = "typed";
      field.dispatchEvent(new Event("input"));

      expect(host.control.value).toBe("typed");
      expect(host.control.dirty).toBe(true);
    });

    it("typed text without autoResize: keeps the height the user dragged", async () => {
      field.style.height = "200px";

      field.value = "typed";
      field.dispatchEvent(new Event("input"));
      await fixture.whenStable();

      expect(field.style.height).toBe("200px");
    });
  });

  describe("field resize", () => {
    it("without autoResize: does not observe the width", () => {
      expect(ResizeObserverMock.instances).toHaveLength(0);
    });

    it("new width: re-measures the height", async () => {
      host.autoResize.set(true);
      await fixture.whenStable();
      const observer = ResizeObserverMock.instances.find((instance) => instance.observed.includes(field));

      Object.defineProperty(field, "scrollHeight", { value: 123, configurable: true });
      observer!.trigger(300);
      expect(field.style.height).toBe("123px");

      Object.defineProperty(field, "scrollHeight", { value: 456, configurable: true });
      observer!.trigger(150);
      expect(field.style.height).toBe("456px");
    });

    it("same width again: keeps the height", async () => {
      host.autoResize.set(true);
      await fixture.whenStable();
      const observer = ResizeObserverMock.instances.find((instance) => instance.observed.includes(field));

      Object.defineProperty(field, "scrollHeight", { value: 123, configurable: true });
      observer!.trigger(300);

      // The same width again is ignored.
      Object.defineProperty(field, "scrollHeight", { value: 456, configurable: true });
      observer!.trigger(300);
      expect(field.style.height).toBe("123px");
    });
  });

  describe("destroy", () => {
    it("with autoResize: disconnects the resize observer", async () => {
      host.autoResize.set(true);
      await fixture.whenStable();
      const observer = ResizeObserverMock.instances.find((instance) => instance.observed.includes(field));

      fixture.destroy();
      expect(observer!.disconnected).toBe(true);
    });
  });
});
