import { ChangeDetectionStrategy, Component, ViewEncapsulation, computed, input, signal } from "@angular/core";
import { ButtonComponent, IconComponent, SelectButtonComponent, SelectOption } from "@cube-ui/components";
import Prism from "prismjs";
import "prismjs/components/prism-scss";
import "prismjs/components/prism-typescript";
import { DemoSources } from "./code-view.types";

const PRISM_LANGUAGE: Record<string, string> = { html: "markup", scss: "scss" };

@Component({
  selector: "cube-code-view",
  imports: [ButtonComponent, IconComponent, SelectButtonComponent],
  templateUrl: "./code-view.html",
  styleUrl: "./code-view.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  // Prism inserts its <span class="token"> elements via innerHTML, which emulated encapsulation could not style.
  encapsulation: ViewEncapsulation.None,
})
export class CodeViewComponent {
  public readonly sources = input.required<DemoSources>();

  protected readonly active = signal<string>("html");
  protected readonly copied = signal(false);
  protected readonly tabs = computed<SelectOption<string>[]>(() => [
    { label: "HTML", value: "html" },
    { label: "TS", value: "ts" },
    ...(this.sources().scss !== null ? [{ label: "SCSS", value: "scss" }] : []),
    ...this.sources().files.map(({ name }) => ({ label: name, value: name })),
  ]);
  protected readonly code = computed<string>(() => {
    const sources = this.sources();

    switch (this.active()) {
      case "html":
        return sources.html;
      case "ts":
        return sources.ts;
      case "scss":
        return sources.scss ?? "";
      default:
        return sources.files.find(({ name }) => name === this.active())?.code ?? "";
    }
  });
  /** Prism output: only <span class="token …"> elements, so it is safe to bind as HTML. */
  protected readonly highlighted = computed<string>(() => {
    const language = this._language();

    return Prism.highlight(this.code(), Prism.languages[language], language);
  });
  protected readonly languageClass = computed<string>(() => `language-${this._language()}`);

  private readonly _language = computed<string>(() => PRISM_LANGUAGE[this.active()] ?? "typescript");

  protected onTabChange(value: string | string[] | null): void {
    if (typeof value === "string")
      this.active.set(value);
  }

  protected async copy(): Promise<void> {
    await navigator.clipboard.writeText(this.code());
    this.copied.set(true);
    setTimeout(() => this.copied.set(false), 1500);
  }
}
