import { TestBed } from "@angular/core/testing";
import { ModalStack } from "./modal-stack.service";

describe("ModalStack", () => {
  const first = document.createElement("dialog");
  const second = document.createElement("dialog");
  let stack: ModalStack;

  beforeEach(() => {
    stack = TestBed.inject(ModalStack);
  });

  describe("top", () => {
    it("by default: is null", () => {
      expect(stack.top()).toBeNull();
    });
  });

  describe("add()", () => {
    it("second dialog: puts it on top", () => {
      stack.add(first);
      stack.add(second);

      expect(stack.top()).toBe(second);
    });

    it("dialog that is already below another: moves it to the top without keeping it twice", () => {
      stack.add(first);
      stack.add(second);

      stack.add(first);

      expect(stack.top()).toBe(first);

      stack.remove(first);

      expect(stack.top()).toBe(second);
    });
  });

  describe("remove()", () => {
    it("dialog on top: hands the top to the one below", () => {
      stack.add(first);
      stack.add(second);

      stack.remove(second);

      expect(stack.top()).toBe(first);
    });

    it("dialog below the top: keeps the top", () => {
      stack.add(first);
      stack.add(second);

      stack.remove(first);

      expect(stack.top()).toBe(second);
    });

    it("last dialog: leaves no top", () => {
      stack.add(first);

      stack.remove(first);

      expect(stack.top()).toBeNull();
    });
  });
});
