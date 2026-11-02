import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FormControl, ReactiveFormsModule, Validators } from "@angular/forms";
import { RatingComponent } from "./rating.component";

@Component({
  imports: [RatingComponent, ReactiveFormsModule],
  template: `<cube-rating [stars]="stars()" [clearable]="clearable()" [readonly]="readonly()" clearAriaLabel="Reset stars" [formControl]="control" />`,
})
class HostComponent {
  public readonly control = new FormControl<number | null>(null, { validators: [Validators.required] });
  public readonly stars = signal<number>(4);
  public readonly clearable = signal<boolean>(true);
  public readonly readonly = signal<boolean>(false);
}

describe("RatingComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;

  const stars = (): HTMLButtonElement[] => Array.from(fixture.nativeElement.querySelectorAll(".cube-rating__star"));
  const onStars = (): number => fixture.nativeElement.querySelectorAll(".cube-rating__star--on").length;
  const clearButton = (): HTMLButtonElement | null => fixture.nativeElement.querySelector(".cube-rating__clear");
  const keydown = (key: string): void => {
    stars()[0].dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
  });

  describe("[stars]", () => {
    it("by default: renders the stars as a radio group", () => {
      expect(fixture.nativeElement.querySelector(".cube-rating__group").getAttribute("role")).toBe("radiogroup");
      expect(stars().length).toBe(4);
      expect(stars().map((star) => star.getAttribute("aria-label"))).toEqual(["1 star", "2 stars", "3 stars", "4 stars"]);
      expect(stars().every((star) => star.getAttribute("role") === "radio")).toBe(true);
      expect(stars().map((star) => star.getAttribute("tabindex"))).toEqual(["0", "-1", "-1", "-1"]);
    });
  });

  describe("[clearable]", () => {
    it("true: renders the labelled clear button outside of the radio group", () => {
      const button = clearButton()!;

      expect(button.closest(".cube-rating__group")).toBeNull();
      expect(button.closest("cube-rating")).not.toBeNull();
      expect(button.getAttribute("aria-label")).toBe("Reset stars");
    });

    it("false: hides the clear button", async () => {
      host.clearable.set(false);
      await fixture.whenStable();
      expect(clearButton()).toBeNull();
    });
  });

  describe("form control", () => {
    it("value set from outside: fills the stars up to the value with that star as the only tab stop", async () => {
      expect(onStars()).toBe(0);

      host.control.setValue(3);
      await fixture.whenStable();

      expect(onStars()).toBe(3);
      expect(stars()[2].getAttribute("aria-checked")).toBe("true");
      expect(stars().map((star) => star.getAttribute("tabindex"))).toEqual(["-1", "-1", "0", "-1"]);
    });

    it("value beyond the last star: treats it as the last star", async () => {
      // A value beyond the last star still leaves exactly one tab stop.
      host.control.setValue(9);
      await fixture.whenStable();
      expect(onStars()).toBe(4);
      expect(stars().map((star) => star.getAttribute("tabindex"))).toEqual(["-1", "-1", "-1", "0"]);
    });

    it("fractional value: keeps the star below it as the only tab stop", async () => {
      host.control.setValue(2.5);
      await fixture.whenStable();
      expect(stars().map((star) => star.getAttribute("tabindex"))).toEqual(["-1", "0", "-1", "-1"]);
    });

    it("touched and invalid: marks the host invalid", async () => {
      const hostElement: HTMLElement = fixture.nativeElement.querySelector("cube-rating");

      expect(hostElement.classList).not.toContain("cube-rating--invalid");
      expect(stars()[0].hasAttribute("aria-invalid")).toBe(false);

      stars()[0].focus();
      stars()[0].dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: null }));
      await fixture.whenStable();

      expect(host.control.touched).toBe(true);
      expect(hostElement.classList).toContain("cube-rating--invalid");
      expect(stars()[0].getAttribute("aria-invalid")).toBe("true");
    });

    it("disabled: disables every star", async () => {
      host.control.disable();
      await fixture.whenStable();
      expect(stars().every((star) => star.disabled)).toBe(true);
    });

    it("disabled: ignores the keyboard", async () => {
      host.control.disable();
      await fixture.whenStable();
      keydown("ArrowRight");
      expect(host.control.value).toBeNull();
    });
  });

  describe("click", () => {
    it("on a star: selects its value as a dirty change", async () => {
      stars()[1].click();
      await fixture.whenStable();
      expect(host.control.value).toBe(2);
      expect(host.control.dirty).toBe(true);
    });

    it("on the clear button: clears the value", async () => {
      stars()[1].click();
      await fixture.whenStable();

      clearButton()?.click();
      await fixture.whenStable();
      expect(host.control.value).toBeNull();
      expect(onStars()).toBe(0);
    });
  });

  describe("pointer hover", () => {
    beforeEach(async () => {
      host.control.setValue(1);
      await fixture.whenStable();

      stars()[3].dispatchEvent(new Event("pointerenter", { bubbles: true }));
      await fixture.whenStable();
    });

    it("on a star: previews it without changing the value", () => {
      expect(onStars()).toBe(4);
      expect(host.control.value).toBe(1);
    });

    it("leaving the group: restores the stars of the value", async () => {
      fixture.nativeElement.querySelector(".cube-rating__group").dispatchEvent(new Event("pointerleave"));
      await fixture.whenStable();
      expect(onStars()).toBe(1);
    });
  });

  describe("keydown", () => {
    it("arrow keys, Home and End: move the selection up to the limits", () => {
      keydown("ArrowRight");
      expect(host.control.value).toBe(1);
      keydown("ArrowRight");
      keydown("ArrowUp");
      expect(host.control.value).toBe(3);

      keydown("ArrowLeft");
      expect(host.control.value).toBe(2);
      keydown("End");
      expect(host.control.value).toBe(4);
      keydown("ArrowRight");
      expect(host.control.value).toBe(4);
      keydown("Home");
      expect(host.control.value).toBe(1);
      keydown("ArrowDown");
      expect(host.control.value).toBe(1);
    });

    it("End with a fractional star count: selects the last whole star and focuses it", async () => {
      host.stars.set(4.5);
      await fixture.whenStable();

      keydown("End");
      expect(host.control.value).toBe(4);
      expect(document.activeElement).toBe(stars()[3]);
    });

    it("arrow key: moves focus to the selected star", async () => {
      keydown("ArrowRight");
      keydown("ArrowRight");
      keydown("ArrowUp");
      await fixture.whenStable();
      expect(document.activeElement).toBe(stars()[2]);
    });

    it("Backspace: clears the value", async () => {
      host.control.setValue(1);
      await fixture.whenStable();

      keydown("Backspace");
      expect(host.control.value).toBeNull();
    });

    it("Delete on a rating that is not clearable: keeps the value", async () => {
      host.control.setValue(2);
      host.clearable.set(false);
      await fixture.whenStable();
      keydown("Delete");
      expect(host.control.value).toBe(2);
    });
  });

  describe("[readonly]", () => {
    beforeEach(async () => {
      host.readonly.set(true);
      await fixture.whenStable();
    });

    it("set: exposes aria-readonly", () => {
      expect(fixture.nativeElement.querySelector(".cube-rating__group").getAttribute("aria-readonly")).toBe("true");
    });

    it("set: ignores click and keyboard", () => {
      stars()[2].click();
      keydown("ArrowRight");
      expect(host.control.value).toBeNull();
    });
  });
});
