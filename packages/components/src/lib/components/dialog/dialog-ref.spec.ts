import { TestBed } from "@angular/core/testing";
import { DialogRef, injectDialogRef } from "./dialog-ref";

describe("DialogRef", () => {
  let requestClose: jest.Mock;
  let ref: DialogRef<string, { id: number }>;

  beforeEach(() => {
    requestClose = jest.fn();
    ref = new DialogRef<string, { id: number }>({ id: 3 }, requestClose);
  });

  describe("constructor", () => {
    it("by default: exposes the data and starts open", () => {
      expect(ref.data).toEqual({ id: 3 });
      expect(ref.closing()).toBe(false);
      expect(ref.busy()).toBe(false);
    });
  });

  describe("close()", () => {
    it("first call: marks the dialog closing and asks for the close without resolving yet", async () => {
      const settled = jest.fn();

      void ref.closed.then(settled);

      ref.close("saved");
      await Promise.resolve();

      expect(ref.closing()).toBe(true);
      expect(requestClose).toHaveBeenCalledTimes(1);
      expect(settled).not.toHaveBeenCalled();
    });

    it("second call: keeps the first result without asking again", async () => {
      ref.close("first");
      ref.close("second");
      ref.settle();

      await expect(ref.closed).resolves.toBe("first");
      expect(requestClose).toHaveBeenCalledTimes(1);
    });
  });

  describe("settle()", () => {
    it("after a close: resolves closed with the result", async () => {
      ref.close("saved");
      ref.settle();

      await expect(ref.closed).resolves.toBe("saved");
    });

    it("dismissed without a close: resolves closed with undefined and marks the dialog closing", async () => {
      ref.settle();

      await expect(ref.closed).resolves.toBeUndefined();
      expect(ref.closing()).toBe(true);
      expect(requestClose).not.toHaveBeenCalled();
    });
  });
});

describe("injectDialogRef()", () => {
  it("handle in the injector: returns it", () => {
    const ref = new DialogRef<void>(undefined, jest.fn());

    TestBed.configureTestingModule({ providers: [{ provide: DialogRef, useValue: ref }] });

    expect(TestBed.runInInjectionContext(() => injectDialogRef())).toBe(ref);
  });
});
