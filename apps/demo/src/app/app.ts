import { DOCUMENT } from "@angular/common";
import { ChangeDetectionStrategy, Component, effect, inject, signal } from "@angular/core";
import { RouterLink, RouterLinkActive, RouterOutlet } from "@angular/router";
import { ButtonComponent } from "@cube-ui/components";
import { appRoutes } from "./app.routes";
import { Theme } from "./app.types";
import { CodeViewComponent } from "./shared/code-view/code-view";
import { DemoSources } from "./shared/code-view/code-view.types";

const THEME_STORAGE_KEY = "cube-demo-theme";

@Component({
  selector: "cube-root",
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ButtonComponent, CodeViewComponent],
  templateUrl: "./app.html",
  styleUrl: "./app.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  private readonly _document = inject(DOCUMENT);

  protected readonly groups = appRoutes.filter((route) => route.children);
  protected readonly theme = signal<Theme>(this._initialTheme());
  /** Holds the active page only. An array, so that `@for` recreates the code view per page, which resets its tab and scroll position. */
  protected readonly pageSources = signal<DemoSources[]>([]);

  constructor() {
    // The library theme is switched by a data attribute; see packages/components/styles/theme.scss.
    effect(() => {
      const theme = this.theme();

      this._document.documentElement.dataset["cubeTheme"] = theme;
      this._document.documentElement.style.colorScheme = theme;
    });
  }

  protected onPageActivated(outlet: RouterOutlet): void {
    this.pageSources.set([outlet.activatedRouteData["sources"] as DemoSources]);
  }

  protected toggleTheme(): void {
    const next: Theme = this.theme() === "dark" ? "light" : "dark";

    this.theme.set(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Storage can be unavailable (privacy mode, disabled cookies); the choice then only lasts for this visit.
    }
  }

  private _initialTheme(): Theme {
    try {
      const stored = localStorage.getItem(THEME_STORAGE_KEY);

      if (stored === "dark" || stored === "light")
        return stored;
    } catch {
      // ignore, fall through to the OS preference
    }
    const prefersLight = typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: light)").matches;

    return prefersLight ? "light" : "dark";
  }
}
