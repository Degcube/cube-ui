import { TemplateRef } from "@angular/core";
import { TestBed } from "@angular/core/testing";
import { DialogTemplateContext } from "../../interfaces/dialog";
import { DIALOG_HOST, DialogRef } from "./dialog-ref";
import { registerWithFrame } from "./dialog.helpers";

describe("registerWithFrame()", () => {
  const template = {} as TemplateRef<DialogTemplateContext>;

  let ref: DialogRef;

  beforeEach(() => {
    ref = new DialogRef(undefined, jest.fn());
  });

  it("header inside a dialog of the service: hands the template to the frame", () => {
    TestBed.configureTestingModule({ providers: [{ provide: DialogRef, useValue: ref }] });

    TestBed.runInInjectionContext(() => registerWithFrame("headerTemplate", template));

    expect(ref.headerTemplate()).toBe(template);
    expect(ref.footerTemplate()).toBeNull();
  });

  it("footer inside a dialog of the service: hands the template to the frame", () => {
    TestBed.configureTestingModule({ providers: [{ provide: DialogRef, useValue: ref }] });

    TestBed.runInInjectionContext(() => registerWithFrame("footerTemplate", template));

    expect(ref.footerTemplate()).toBe(template);
    expect(ref.headerTemplate()).toBeNull();
  });

  it("direct content of a cube-dialog: leaves the handle alone", () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: DialogRef, useValue: ref },
        { provide: DIALOG_HOST, useValue: true },
      ],
    });

    TestBed.runInInjectionContext(() => registerWithFrame("headerTemplate", template));

    expect(ref.headerTemplate()).toBeNull();
  });

  it("no dialog around it: does nothing", () => {
    expect(() => TestBed.runInInjectionContext(() => registerWithFrame("headerTemplate", template))).not.toThrow();
  });
});
