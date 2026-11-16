import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { CubeIconName } from "../../helpers/icons";
import { ButtonComponent } from "./button.component";
import { ButtonIconPosition, ButtonVariant } from "./button.types";

@Component({
  imports: [ButtonComponent],
  template: `<button
      cubeButton
      [variant]="variant()"
      [disabled]="disabled()"
      [readonly]="readonly()"
      [outlined]="outlined()"
      [rounded]="rounded()"
      [loading]="loading()"
      [icon]="icon()"
      [iconPos]="iconPos()"
      [badge]="badge()"
      (click)="clicks = clicks + 1">
      {{ label() }}
    </button>
    <a cubeButton id="link" href="#target" [loading]="loading()">Link</a>
    <button cubeButton id="helper" tabindex="-1" [disabled]="disabled()">Helper</button>`,
})
class HostComponent {
  public readonly variant = signal<ButtonVariant>("default");
  public readonly disabled = signal(false);
  public readonly readonly = signal(false);
  public readonly outlined = signal(false);
  public readonly rounded = signal(false);
  public readonly loading = signal(false);
  public readonly icon = signal<CubeIconName | null>(null);
  public readonly iconPos = signal<ButtonIconPosition>("left");
  public readonly badge = signal<string | null>(null);
  public readonly label = signal("Click");
  public clicks = 0;
}

describe("ButtonComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let button: HTMLButtonElement;

  const icons = (): HTMLElement[] => Array.from(button.querySelectorAll("cube-icon"));

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
    button = fixture.nativeElement.querySelector("button");
  });

  describe("[variant]", () => {
    it("by default: renders a medium default button", () => {
      expect(button.classList).toContain("cube-button");
      expect(button.classList).toContain("cube-button--default");
      expect(button.classList).toContain("cube-button--md");
    });

    it("changed: replaces the variant class", async () => {
      for (const variant of ["primary", "secondary", "success", "warning", "info", "danger", "ghost", "text", "link"] as const) {
        host.variant.set(variant);
        await fixture.whenStable();
        expect(button.classList).toContain(`cube-button--${variant}`);
      }

      expect(button.classList).not.toContain("cube-button--default");
    });
  });

  describe("[type]", () => {
    it("by default: is button", () => {
      expect(button.getAttribute("type")).toBe("button");
    });
  });

  describe("[outlined]", () => {
    it("set: adds the outlined class", async () => {
      expect(button.classList).not.toContain("cube-button--outlined");

      host.outlined.set(true);
      await fixture.whenStable();

      expect(button.classList).toContain("cube-button--outlined");
    });
  });

  describe("[rounded]", () => {
    it("set: adds the rounded class", async () => {
      expect(button.classList).not.toContain("cube-button--rounded");

      host.rounded.set(true);
      await fixture.whenStable();

      expect(button.classList).toContain("cube-button--rounded");
    });
  });

  describe("[icon]", () => {
    it("set: renders the icon before the label", async () => {
      expect(icons()).toHaveLength(0);

      host.icon.set("plus");
      await fixture.whenStable();
      expect(icons()).toHaveLength(1);
      expect(button.firstElementChild?.tagName.toLowerCase()).toBe("cube-icon");
      expect(button.classList).not.toContain("cube-button--icon-only");
    });

    it("no label text: marks the button icon-only until a label appears", async () => {
      host.icon.set("settings");
      host.label.set("");
      await fixture.whenStable();

      expect(button.classList).toContain("cube-button--icon-only");

      host.label.set("Settings");
      await fixture.whenStable();
      expect(button.classList).not.toContain("cube-button--icon-only");
    });
  });

  describe("[iconPos]", () => {
    it("right: renders the icon after the label", async () => {
      host.icon.set("plus");
      host.iconPos.set("right");
      await fixture.whenStable();
      expect(icons()).toHaveLength(1);
      expect(button.lastElementChild?.tagName.toLowerCase()).toBe("cube-icon");
    });
  });

  describe("[loading]", () => {
    beforeEach(async () => {
      host.icon.set("plus");
      host.loading.set(true);
      await fixture.whenStable();
    });

    it("set: shows the busy state with a spinner instead of the icon", () => {
      expect(icons()).toHaveLength(1);
      expect(icons()[0].classList).toContain("cube-button__loader");
      expect(icons()[0].classList).toContain("cube-icon--spin");
      expect(button.classList).toContain("cube-button--loading");
      expect(button.getAttribute("aria-busy")).toBe("true");
    });

    it("set: disables the button", () => {
      expect(button.disabled).toBe(true);

      button.click();
      expect(host.clicks).toBe(0);
    });

    it("set on a link: marks it disabled for assistive technology and cancels a middle click", () => {
      const link: HTMLAnchorElement = fixture.nativeElement.querySelector("#link");
      const middleClick = new MouseEvent("auxclick", { bubbles: true, cancelable: true, button: 1 });

      link.dispatchEvent(middleClick);

      expect(link.getAttribute("aria-disabled")).toBe("true");
      expect(link.getAttribute("aria-busy")).toBe("true");
      expect(middleClick.defaultPrevented).toBe(true);
    });

    it("cleared: restores the button", async () => {
      host.loading.set(false);
      await fixture.whenStable();
      expect(button.getAttribute("aria-busy")).toBeNull();
      expect(button.disabled).toBe(false);
      button.click();
      expect(host.clicks).toBe(1);
    });
  });

  describe("[badge]", () => {
    it("set: renders the badge after the label", async () => {
      expect(button.querySelector(".cube-button__badge")).toBeNull();

      host.badge.set("3");
      await fixture.whenStable();

      const badge = button.querySelector(".cube-button__badge");

      expect(badge?.textContent).toBe("3");
      expect(button.lastElementChild).toBe(badge);
    });
  });

  describe("[readonly]", () => {
    it("set: exposes aria-disabled", async () => {
      host.readonly.set(true);
      await fixture.whenStable();
      expect(button.getAttribute("aria-disabled")).toBe("true");
    });
  });

  describe("[tabindex]", () => {
    it("written on the element: stays", () => {
      expect(fixture.nativeElement.querySelector("#helper").getAttribute("tabindex")).toBe("-1");
      expect(button.hasAttribute("tabindex")).toBe(false);
    });

    it("written on the element, disabled and enabled again: comes back", async () => {
      host.disabled.set(true);
      await fixture.whenStable();
      host.disabled.set(false);
      await fixture.whenStable();

      expect(fixture.nativeElement.querySelector("#helper").getAttribute("tabindex")).toBe("-1");
      expect(button.hasAttribute("tabindex")).toBe(false);
    });
  });

  describe("[disabled]", () => {
    it("set: takes the button out of the tab order", async () => {
      host.disabled.set(true);
      await fixture.whenStable();

      expect(button.disabled).toBe(true);
      expect(button.getAttribute("aria-disabled")).toBe("true");
      expect(button.getAttribute("tabindex")).toBe("-1");
    });
  });

  describe("click", () => {
    it("by default: runs the click handler", () => {
      button.click();
      expect(host.clicks).toBe(1);
    });

    it("readonly: stops the click handler on the same element", async () => {
      host.readonly.set(true);
      await fixture.whenStable();

      button.click();
      expect(host.clicks).toBe(0);
    });

    it("readonly lifted: runs the click handler again", async () => {
      host.readonly.set(true);
      await fixture.whenStable();

      button.click();

      host.readonly.set(false);
      await fixture.whenStable();
      button.click();
      expect(host.clicks).toBe(1);
    });

    it("disabled: cancels the event before the click handler runs", async () => {
      button.click();

      host.disabled.set(true);
      await fixture.whenStable();

      // click() returns early on a disabled element, so only a dispatched event reaches the capture listener.
      const event = new MouseEvent("click", { bubbles: true, cancelable: true });

      button.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(true);
      expect(host.clicks).toBe(1);
    });
  });
});
