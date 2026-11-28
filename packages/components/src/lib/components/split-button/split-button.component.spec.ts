import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { OverlayAlign } from "../../helpers/overlay";
import { MenuItem, MenuItemCommandEvent } from "../../interfaces/menu-item";
import { SplitButtonComponent } from "./split-button.component";

@Component({
  imports: [SplitButtonComponent],
  template: `<cube-split-button
    icon="check"
    [label]="label()"
    [ariaLabel]="ariaLabel()"
    [model]="model()"
    [disabled]="disabled()"
    [readonly]="readonly()"
    [menuOnly]="menuOnly()"
    [outlined]="outlined()"
    [rounded]="rounded()"
    [loading]="loading()"
    [menuAlign]="menuAlign()"
    (action)="actions = actions + 1"
    (openedChange)="openedChanges.push($event)" />`,
})
class HostComponent {
  public readonly label = signal("Save");
  public readonly ariaLabel = signal("");
  public readonly disabled = signal(false);
  public readonly readonly = signal(false);
  public readonly menuOnly = signal(false);
  public readonly outlined = signal(false);
  public readonly rounded = signal(false);
  public readonly loading = signal(false);
  public readonly menuAlign = signal<OverlayAlign>("start");
  public readonly commands: MenuItemCommandEvent[] = [];
  public readonly openedChanges: boolean[] = [];
  public actions = 0;
  public readonly model = signal<MenuItem[]>([
    { label: "Update", icon: "pencil", command: (event): void => void this.commands.push(event) },
    { label: "Delete", icon: "trash", disabled: true, command: (event): void => void this.commands.push(event) },
    { label: "Hidden", visible: false },
    { separator: true },
    {
      label: "Export",
      items: [
        { label: "As PDF", command: (event): void => void this.commands.push(event) },
        { label: "As CSV", command: (event): void => void this.commands.push(event) },
      ],
    },
    { label: "Docs", url: "https://example.com", target: "_blank" },
    { label: "Home", routerLink: "/" },
  ]);
}

describe("SplitButtonComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;

  const query = <T extends HTMLElement>(selector: string): T | null => fixture.nativeElement.querySelector(selector);
  const actionButton = (): HTMLButtonElement | null => query<HTMLButtonElement>(".cube-split-button__action");
  const menuButton = (): HTMLButtonElement => query<HTMLButtonElement>(".cube-split-button__menu-button")!;
  const panel = (): HTMLElement | null => query(".cube-split-button__panel");
  const items = (): HTMLElement[] => Array.from(fixture.nativeElement.querySelectorAll(".cube-split-button__item"));
  const labels = (): string[] => items().map((el) => el.textContent?.trim() ?? "");
  const activeLabel = (): string | undefined =>
    items()
      .find((el) => el.classList.contains("cube-split-button__item--active"))
      ?.textContent?.trim();
  const keydown = (key: string): void => {
    (panel() ?? menuButton()).dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
  };
  const open = async (): Promise<void> => {
    menuButton().click();
    await fixture.whenStable();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent], providers: [provideRouter([])] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
  });

  describe("[label]", () => {
    it("by default: renders it with the icon on a cube button in the action half", () => {
      const button = actionButton()!;

      expect(button.textContent).toContain("Save");
      expect(button.classList).toContain("cube-button");
      expect(button.classList).toContain("cube-button--default");
      expect(button.querySelector(".cube-button__icon")).not.toBeNull();
    });
  });

  describe("[ariaLabel]", () => {
    it("by default: leaves the attribute off the action button", () => {
      expect(actionButton()?.hasAttribute("aria-label")).toBe(false);
    });

    it("set with an empty label: names the action button and not the menu button", async () => {
      host.label.set("");
      host.ariaLabel.set("Save draft");
      await fixture.whenStable();

      expect(actionButton()?.getAttribute("aria-label")).toBe("Save draft");
      expect(menuButton().getAttribute("aria-label")).toBe("Show options");
    });
  });

  describe("[menuAriaLabel]", () => {
    it("by default: names the icon-only cube button that opens the menu", () => {
      expect(menuButton().classList).toContain("cube-button");
      expect(menuButton().classList).toContain("cube-button--icon-only");
      expect(menuButton().getAttribute("aria-haspopup")).toBe("menu");
      expect(menuButton().getAttribute("aria-label")).toBe("Show options");
    });
  });

  describe("[outlined]", () => {
    it("true: reaches both buttons", async () => {
      host.outlined.set(true);
      await fixture.whenStable();

      for (const button of [actionButton()!, menuButton()])
        expect(button.classList).toContain("cube-button--outlined");
    });
  });

  describe("[rounded]", () => {
    it("true: reaches both buttons", async () => {
      host.rounded.set(true);
      await fixture.whenStable();

      for (const button of [actionButton()!, menuButton()])
        expect(button.classList).toContain("cube-button--rounded");
    });
  });

  describe("[loading]", () => {
    beforeEach(async () => {
      host.loading.set(true);
      await fixture.whenStable();
    });

    it("true: blocks only the action half with a spinner", () => {
      expect(actionButton()!.getAttribute("aria-busy")).toBe("true");
      expect(actionButton()!.disabled).toBe(true);
      expect(actionButton()!.querySelector(".cube-button__loader")).not.toBeNull();
      expect(menuButton().getAttribute("aria-busy")).toBeNull();
      expect(menuButton().disabled).toBe(false);
    });

    it("click on the action half: emits nothing", () => {
      actionButton()!.click();
      expect(host.actions).toBe(0);
    });
  });

  describe("[menuAlign]", () => {
    it("end: aligns the panel to the end edge", async () => {
      host.menuAlign.set("end");
      await fixture.whenStable();
      await open();

      expect(panel()!.style.right).not.toBe("");
      expect(panel()!.style.left).toBe("");
    });

    it("changed while the menu is open: moves the panel to the new edge", async () => {
      await open();

      host.menuAlign.set("end");
      await fixture.whenStable();

      expect(panel()!.style.right).not.toBe("");
      expect(panel()!.style.left).toBe("");
    });

    it("unchanged while the menu opens: measures the host only for show() and the rendered panel", async () => {
      const measured = jest.spyOn(query("cube-split-button")!, "getBoundingClientRect");

      await open();

      expect(measured).toHaveBeenCalledTimes(2);
    });
  });

  describe("[menuOnly]", () => {
    beforeEach(async () => {
      host.menuOnly.set(true);
      await fixture.whenStable();
    });

    it("true: renders a single button with the label", () => {
      expect(actionButton()).toBeNull();
      expect(menuButton().textContent).toContain("Save");
      expect(menuButton().getAttribute("aria-label")).toBeNull();
    });

    it("true with an empty label: names the button with the menu label", async () => {
      host.label.set("");
      await fixture.whenStable();
      expect(menuButton().getAttribute("aria-label")).toBe("Show options");
    });

    it("click on the button: opens the menu without emitting an action", async () => {
      await open();
      expect(panel()).not.toBeNull();
      expect(host.actions).toBe(0);
    });
  });

  describe("[disabled]", () => {
    it("true: disables both halves", async () => {
      host.disabled.set(true);
      await fixture.whenStable();

      expect(actionButton()!.disabled).toBe(true);
      expect(menuButton().disabled).toBe(true);
      expect(fixture.nativeElement.querySelector(".cube-split-button").classList).toContain("cube-split-button--disabled");
    });

    it("click or key: does nothing", async () => {
      host.disabled.set(true);
      await fixture.whenStable();

      actionButton()!.click();
      keydown("ArrowDown");
      await fixture.whenStable();

      expect(host.actions).toBe(0);
      expect(panel()).toBeNull();
    });

    it("true while the menu is open: closes the menu and emits (openedChange) false", async () => {
      await open();

      host.disabled.set(true);
      await fixture.whenStable();

      expect(panel()).toBeNull();
      expect(host.openedChanges).toEqual([true, false]);
    });
  });

  describe("[readonly]", () => {
    it("true while the menu is open: closes the menu and emits (openedChange) false", async () => {
      await open();

      host.readonly.set(true);
      await fixture.whenStable();

      expect(panel()).toBeNull();
      expect(host.openedChanges).toEqual([true, false]);
    });
  });

  describe("[model]", () => {
    beforeEach(async () => {
      await open();
    });

    it("mixed entries: renders each by its kind with link targets and leaves hidden ones out", () => {
      const docs = items()[3] as HTMLAnchorElement;

      expect(labels()).toEqual(["Update", "Delete", "Export", "Docs", "Home"]);
      expect(query("[role='separator']")).not.toBeNull();
      expect((items()[4] as HTMLAnchorElement).getAttribute("href")).toBe("/");
      expect(items()[1].getAttribute("aria-disabled")).toBe("true");
      expect(items()[0].tagName).toBe("BUTTON");
      expect(items()[0].getAttribute("role")).toBe("menuitem");
      expect(items()[0].getAttribute("tabindex")).toBe("-1");
      expect(docs.tagName).toBe("A");
      expect(docs.getAttribute("href")).toBe("https://example.com");
      expect(docs.getAttribute("target")).toBe("_blank");
    });

    it("icons on each kind of entry: renders the icon in front of the label, with the arrow only on a parent button", async () => {
      const shape = (item: HTMLElement): (string | undefined)[] =>
        Array.from(item.children).map((child) => Array.from(child.classList).find((name) => name.startsWith("cube-split-button__")));

      host.model.set([
        { label: "Plain", icon: "pencil", items: [{ label: "Child" }] },
        { label: "Docs", icon: "pencil", url: "https://example.com", items: [{ label: "Child" }] },
        { label: "Home", icon: "pencil", routerLink: "/", items: [{ label: "Child" }] },
      ]);

      await fixture.whenStable();

      expect(shape(items()[0])).toEqual(["cube-split-button__item-icon", "cube-split-button__item-label", "cube-split-button__item-arrow"]);
      expect(shape(items()[1])).toEqual(["cube-split-button__item-icon", "cube-split-button__item-label"]);
      expect(shape(items()[2])).toEqual(["cube-split-button__item-icon", "cube-split-button__item-label"]);
    });

    it("entry with only hidden nested items: promises no submenu", async () => {
      host.model.set([{ label: "Export", items: [{ label: "As PDF", visible: false }] }]);
      await fixture.whenStable();

      expect(items()[0].getAttribute("aria-haspopup")).toBeNull();
      expect(items()[0].getAttribute("aria-expanded")).toBeNull();
      expect(items()[0].querySelector(".cube-split-button__item-arrow")).toBeNull();
    });
  });

  describe("(action)", () => {
    it("click on the action half: emits without opening the menu", async () => {
      actionButton()!.click();
      await fixture.whenStable();

      expect(host.actions).toBe(1);
      expect(panel()).toBeNull();
    });
  });

  describe("click", () => {
    beforeEach(async () => {
      await open();
    });

    it("on the menu button: opens the menu and emits (openedChange) true", () => {
      expect(panel()).not.toBeNull();
      expect(panel()!.getAttribute("role")).toBe("menu");
      expect(panel()!.getAttribute("aria-labelledby")).toBe(menuButton().id);
      expect(document.activeElement).toBe(panel());
      expect(menuButton().getAttribute("aria-expanded")).toBe("true");
      expect(fixture.nativeElement.querySelector(".cube-split-button").classList).toContain("cube-split-button--open");
      expect(host.openedChanges).toEqual([true]);
    });

    it("on the menu button while open: closes the menu and emits (openedChange) false", async () => {
      await open();

      expect(panel()).toBeNull();
      expect(host.openedChanges).toEqual([true, false]);
    });

    it("on an enabled item: runs its command with a typed event and closes the menu back onto its button", async () => {
      items()[0].click();
      await fixture.whenStable();

      expect(host.commands).toHaveLength(1);
      expect(host.commands[0].item.label).toBe("Update");
      expect(host.commands[0].originalEvent).toBeInstanceOf(MouseEvent);
      expect(panel()).toBeNull();
      expect(document.activeElement).toBe(menuButton());
    });

    it("on a disabled item: keeps the menu open without running a command", async () => {
      items()[1].click();
      await fixture.whenStable();

      expect(host.commands).toHaveLength(0);
      expect(panel()).not.toBeNull();
    });

    it("on an entry with nested items: expands them without closing the menu", async () => {
      items()[2].click();
      await fixture.whenStable();
      expect(labels()).toContain("As PDF");
      expect(panel()).not.toBeNull();
    });

    it("on an entry with nested items that the pointer just expanded by entering it: keeps them expanded", async () => {
      items()[2].dispatchEvent(new Event("pointerenter"));
      await fixture.whenStable();

      items()[2].click();
      await fixture.whenStable();

      expect(labels()).toContain("As PDF");
    });

    it("a second time on an entry with nested items: collapses them", async () => {
      items()[2].dispatchEvent(new Event("pointerenter"));
      items()[2].click();
      await fixture.whenStable();

      items()[2].click();
      await fixture.whenStable();

      expect(labels()).not.toContain("As PDF");
      expect(panel()).not.toBeNull();
    });

    it("on an entry with only hidden nested items: runs its command and closes the menu", async () => {
      host.model.set([{ label: "Export", items: [{ label: "As PDF", visible: false }], command: (event): void => void host.commands.push(event) }]);
      await fixture.whenStable();

      items()[0].click();
      await fixture.whenStable();

      expect(host.commands).toHaveLength(1);
      expect(panel()).toBeNull();
    });
  });

  describe("keydown", () => {
    it("ArrowDown while closed: opens on the first enabled entry", async () => {
      keydown("ArrowDown");
      await fixture.whenStable();

      expect(panel()).not.toBeNull();
      expect(activeLabel()).toBe("Update");
      expect(panel()!.getAttribute("aria-activedescendant")).toBe(items()[0].id);
      expect(menuButton().hasAttribute("aria-activedescendant")).toBe(false);
    });

    it("ArrowDown, End and Home while open: move the active entry past disabled ones", async () => {
      keydown("ArrowDown");
      await fixture.whenStable();

      keydown("ArrowDown");
      await fixture.whenStable();
      expect(activeLabel()).toBe("Export");

      keydown("End");
      await fixture.whenStable();
      expect(activeLabel()).toBe("Home");

      keydown("Home");
      await fixture.whenStable();
      expect(activeLabel()).toBe("Update");
    });

    it("Enter on an entry: runs its command and closes the menu", async () => {
      keydown("ArrowDown");
      await fixture.whenStable();

      keydown("Enter");
      await fixture.whenStable();
      expect(host.commands.map((event) => event.item.label)).toEqual(["Update"]);
      expect(panel()).toBeNull();
    });

    it("ArrowRight on an entry with nested items: expands them inline", async () => {
      keydown("ArrowDown");
      await fixture.whenStable();
      keydown("ArrowDown");
      await fixture.whenStable();
      expect(activeLabel()).toBe("Export");
      expect(labels()).not.toContain("As PDF");

      keydown("ArrowRight");
      await fixture.whenStable();
      expect(labels()).toEqual(["Update", "Delete", "Export", "As PDF", "As CSV", "Docs", "Home"]);
      expect(activeLabel()).toBe("As PDF");
      expect(items()[2].getAttribute("aria-expanded")).toBe("true");
      expect(items()[3].classList).toContain("cube-split-button__item--nested");
    });

    it("Space on a nested item: runs its command and closes the menu", async () => {
      keydown("ArrowDown");
      await fixture.whenStable();
      keydown("ArrowDown");
      await fixture.whenStable();
      keydown("ArrowRight");
      await fixture.whenStable();

      keydown("ArrowDown");
      await fixture.whenStable();
      keydown(" ");
      await fixture.whenStable();
      expect(host.commands.map((event) => event.item.label)).toEqual(["As CSV"]);
      expect(panel()).toBeNull();
    });

    it("ArrowLeft on a nested item: collapses back to its parent", async () => {
      await open();
      items()[2].click();
      await fixture.whenStable();

      keydown("ArrowRight");
      await fixture.whenStable();
      keydown("ArrowLeft");
      await fixture.whenStable();
      expect(activeLabel()).toBe("Export");
      expect(labels()).not.toContain("As PDF");
    });

    it("Escape: closes the menu back onto its button", async () => {
      await open();
      keydown("Escape");
      await fixture.whenStable();
      expect(panel()).toBeNull();
      expect(document.activeElement).toBe(menuButton());
    });

    it("Tab: closes the menu", async () => {
      await open();
      keydown("Tab");
      await fixture.whenStable();
      expect(panel()).toBeNull();
    });
  });

  describe("mousedown", () => {
    it("on an item: is cancelled, so the focus stays on the menu", async () => {
      await open();

      const press = new MouseEvent("mousedown", { bubbles: true, cancelable: true });

      items()[0].dispatchEvent(press);

      expect(press.defaultPrevented).toBe(true);
    });
  });

  describe("pointerdown", () => {
    it("outside the component: closes the menu and hands the focus back to its button", async () => {
      await open();
      document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
      await fixture.whenStable();
      expect(panel()).toBeNull();
      expect(host.openedChanges.at(-1)).toBe(false);
      expect(document.activeElement).toBe(menuButton());
    });
  });
});
