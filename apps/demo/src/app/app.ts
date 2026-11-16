import { DOCUMENT } from "@angular/common";
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from "@angular/core";
import { RouterLink, RouterLinkActive, RouterOutlet } from "@angular/router";
import { ButtonComponent, TextsService } from "@degcube/cube-ui";
import { appRoutes } from "./app.routes";
import { Theme } from "./app.types";
import { CodeViewComponent } from "./shared/code-view/code-view";
import { DemoSources } from "./shared/code-view/code-view.types";

const THEME_STORAGE_KEY = "cube-demo-theme";
const LANGUAGE_STORAGE_KEY = "cube-demo-language";

@Component({
  selector: "cube-root",
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ButtonComponent, CodeViewComponent],
  templateUrl: "./app.html",
  styleUrl: "./app.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  private readonly _document = inject(DOCUMENT);
  private readonly _texts = inject(TextsService);

  protected readonly groups = appRoutes.filter((route) => route.children);
  protected readonly theme = signal<Theme>(this._initialTheme());
  /** The sidebar offers the two languages that ship. The texts page shows how to add more. */
  protected readonly otherLanguage = computed<string>(() => (this._texts.language().toLowerCase().startsWith("de") ? "en" : "de"));
  /** Holds the active page only. An array, so that `@for` recreates the code view per page, which resets its tab and scroll position. */
  protected readonly pageSources = signal<DemoSources[]>([]);

  constructor() {
    const language = this._stored(LANGUAGE_STORAGE_KEY);

    if (language !== null)
      this._texts.use(language);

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
    this._store(THEME_STORAGE_KEY, next);
  }

  protected switchLanguage(): void {
    const next = this.otherLanguage();

    this._texts.use(next);
    this._store(LANGUAGE_STORAGE_KEY, next);
  }

  private _initialTheme(): Theme {
    const stored = this._stored(THEME_STORAGE_KEY);

    if (stored === "dark" || stored === "light")
      return stored;

    const prefersLight = typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: light)").matches;

    return prefersLight ? "light" : "dark";
  }

  private _stored(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private _store(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // Storage can be unavailable (privacy mode, disabled cookies); the choice then only lasts for this visit.
    }
  }
}
