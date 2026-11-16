import { Injectable, Signal, computed, signal } from "@angular/core";
import { CUBE_TEXTS_DE, CUBE_TEXTS_EN, languageChain, mergeTexts } from "../helpers/texts";
import { CubeTexts, CubeTextsPatch } from "../interfaces/texts";

@Injectable({ providedIn: "root" })
export class TextsService {
  private readonly _patches = signal<Readonly<Record<string, readonly CubeTextsPatch[]>>>({ en: [CUBE_TEXTS_EN], de: [CUBE_TEXTS_DE] });
  private readonly _language = signal<string>("en");

  /** The tag last passed to `use()`, `en` until then. */
  public readonly language: Signal<string> = this._language.asReadonly();
  /** Tags that have texts: `en` and `de`, followed by those added through `register()`. */
  public readonly languages: Signal<readonly string[]> = computed(() => Object.keys(this._patches()));
  /**
   * The complete texts of the language in use. A tag with a region builds on its language (`de-CH` reads `de`, then its own texts),
   * and whatever is still missing comes from English. Every component reads this signal, so `use()` and `register()` show on the page at once.
   */
  public readonly texts: Signal<CubeTexts> = computed(() => {
    const patches = this._patches();
    const chain = languageChain(this._language(), Object.keys(patches)).filter((language) => language !== "en");

    return mergeTexts(CUBE_TEXTS_EN, ...patches["en"], ...chain.flatMap((language) => patches[language]));
  });

  /** Switches the language. A tag without texts shows English until `register()` adds them, so texts may arrive later, e.g. from a lazy chunk. */
  public use(language: string): void {
    this._language.set(language);
  }

  /** Adds texts for a language. For one that already has texts, also `en` and `de`, they replace single texts and leave the others. */
  public register(language: string, texts: CubeTextsPatch): void {
    this._patches.update((patches) => {
      const key = Object.keys(patches).find((known) => known.toLowerCase() === language.toLowerCase()) ?? language;

      return { ...patches, [key]: [...(patches[key] ?? []), texts] };
    });
  }
}
