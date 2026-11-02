import { ComponentFixture, TestBed } from "@angular/core/testing";
import { Router, TitleStrategy, provideRouter } from "@angular/router";
import { App } from "./app";
import { appRoutes } from "./app.routes";
import { DemoTitleStrategy } from "./shared/demo-title-strategy";

const SIDEBAR_PAGES = appRoutes.flatMap((route) => route.children ?? []);

describe("App", () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter(appRoutes), { provide: TitleStrategy, useClass: DemoTitleStrategy }],
    }).compileComponents();
  });

  describe("sidebar", () => {
    let compiled: HTMLElement;

    beforeEach(async () => {
      const fixture = TestBed.createComponent(App);

      await fixture.whenStable();
      compiled = fixture.nativeElement as HTMLElement;
    });

    it("by default: renders a labelled navigation with flat links to every demo page, grouped by the routes, and a skip link", () => {
      const links = Array.from(compiled.querySelectorAll("a.nav__link")).map((a) => a.textContent?.trim());
      const groups = Array.from(compiled.querySelectorAll(".nav__group")).map((group) => group.textContent?.trim());
      const hrefs = Array.from(compiled.querySelectorAll("a.nav__link")).map((link) => link.getAttribute("href"));

      expect(links).toHaveLength(SIDEBAR_PAGES.length);

      for (const page of SIDEBAR_PAGES)
        expect(links).toContain(page.title);

      expect(compiled.querySelector("nav")?.getAttribute("aria-label")).toBe("Components");
      expect(compiled.querySelector("a.skip-link")?.getAttribute("href")).toBe("#main");
      expect(groups).toEqual(["Getting started", "Form", "Button", "Data", "Overlay", "Messages", "State", "Misc"]);
      expect(hrefs).toContain("/knob");
    });
  });

  describe("navigateByUrl()", () => {
    it("any page: adds the app name to the page title", async () => {
      await TestBed.inject(Router).navigateByUrl("/rating");
      expect(document.title).toBe("Rating · Cube UI");
    });
  });

  describe("code view", () => {
    let fixture: ComponentFixture<App>;
    let router: Router;
    let compiled: HTMLElement;

    const shownCode = () => compiled.querySelector("cube-code-view pre")?.textContent;

    beforeEach(async () => {
      fixture = TestBed.createComponent(App);
      router = TestBed.inject(Router);
      compiled = fixture.nativeElement as HTMLElement;

      await router.navigateByUrl("/rating");
      await fixture.whenStable();
    });

    it("by default: shows the code of the active page in one code view", () => {
      expect(compiled.querySelectorAll("cube-code-view")).toHaveLength(1);
      expect(shownCode()).toContain("<h1>Rating</h1>");
    });

    it("second tab: shows the class of the active page", async () => {
      compiled.querySelectorAll<HTMLButtonElement>("cube-code-view .cube-select-button__option")[1].click();
      await fixture.whenStable();
      expect(shownCode()).toContain("export class RatingPage");
    });

    it("next page after a tab switch: starts fresh in one code view", async () => {
      compiled.querySelectorAll<HTMLButtonElement>("cube-code-view .cube-select-button__option")[1].click();
      await fixture.whenStable();

      await router.navigateByUrl("/knob");
      await fixture.whenStable();
      expect(compiled.querySelectorAll("cube-code-view")).toHaveLength(1);
      expect(shownCode()).toContain("<h1>Knob</h1>");
    });
  });

  describe("theme", () => {
    it("click on the theme button: switches the attribute on the document and remembers the choice", async () => {
      const fixture = TestBed.createComponent(App);

      await fixture.whenStable();
      expect(document.documentElement.dataset["cubeTheme"]).toBe("dark");

      (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>("button[cubeButton]")?.click();
      await fixture.whenStable();
      expect(document.documentElement.dataset["cubeTheme"]).toBe("light");
      expect(localStorage.getItem("cube-demo-theme")).toBe("light");
    });

    it("stored theme: restores it", async () => {
      localStorage.setItem("cube-demo-theme", "light");
      const fixture = TestBed.createComponent(App);

      await fixture.whenStable();
      expect(document.documentElement.dataset["cubeTheme"]).toBe("light");
    });
  });
});
