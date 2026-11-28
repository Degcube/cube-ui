import { Injectable, Signal, signal } from "@angular/core";

@Injectable({ providedIn: "root" })
export class LocaleService {
  private readonly _locale = signal<string | null>(null);

  /**
   * BCP 47 tag the components format dates and numbers with, such as `de-CH`. `null`, the start value, leaves it to the browser.
   * It is apart from the language of the texts on purpose: an English interface can still show `31.12.2026`.
   */
  public readonly locale: Signal<string | null> = this._locale.asReadonly();

  /** Sets the locale for every component without a `locale` of its own. `null` goes back to the locale of the browser. */
  public use(locale: string | null): void {
    this._locale.set(locale);
  }
}
