import { JsonPipe } from "@angular/common";
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from "@angular/forms";
import { AutoCompleteComponent, AutoCompleteOptionTemplateDirective, AutoCompleteValue, ButtonComponent, SelectOption } from "@cube-ui/components";
import { COUNTRIES, Country } from "../../shared/demo-data";
import { formValueSignal } from "../../shared/form-demo";

@Component({
  selector: "cube-autocomplete-page",
  imports: [JsonPipe, ReactiveFormsModule, ButtonComponent, AutoCompleteComponent, AutoCompleteOptionTemplateDirective],
  templateUrl: "./autocomplete.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AutoCompletePage {
  private readonly _destroyRef = inject(DestroyRef);

  private _pending: ReturnType<typeof setTimeout> | null = null;

  protected readonly suggestions = signal<SelectOption<Country>[]>([]);
  protected readonly loading = signal<boolean>(false);
  protected readonly lastQuery = signal<string>("");
  protected readonly lastSelection = signal<AutoCompleteValue<Country>>(null);
  protected readonly opened = signal<boolean>(false);

  protected readonly nameSuggestions = signal<SelectOption<string>[]>([]);

  protected readonly form = new FormGroup({
    country: new FormControl<Country | null>({ code: "DE", name: "Germany" }, { validators: [Validators.required] }),
    visited: new FormControl<Country[]>([], { nonNullable: true }),
    nickname: new FormControl<string | null>(null),
  });

  protected readonly formValue = formValueSignal(this.form);

  constructor() {
    this._destroyRef.onDestroy(() => {
      if (this._pending)
        clearTimeout(this._pending);
    });
  }

  protected readonly compareCountry = (a: Country, b: Country): boolean => a.code === b.code;
  protected readonly displayCountry = (country: Country): string => country.name;

  /** Simulates a server round trip: 600 ms later the matching countries arrive. */
  protected searchCountries(query: string): void {
    this.lastQuery.set(query);

    if (this._pending)
      clearTimeout(this._pending);

    this.loading.set(true);
    this._pending = setTimeout(() => {
      this._pending = null;
      const needle = query.trim().toLowerCase();

      this.suggestions.set(
        COUNTRIES.filter((country) => !needle || country.name.toLowerCase().includes(needle)).map((country) => ({
          label: country.name,
          value: country,
          disabled: country.code === "CN",
        })),
      );

      this.loading.set(false);
    }, 600);
  }

  /** Synchronous suggestions: the typed text itself plus a few variations, so the string model can hold free text. */
  protected searchNicknames(query: string): void {
    const name = query.trim();

    this.nameSuggestions.set(name ? [name, `${name}_eu`, `${name}_na`, `xX_${name}_Xx`].map((label) => ({ label, value: label })) : []);
  }

  protected submit(): void {
    this.form.markAllAsTouched();
  }

  protected reset(): void {
    this.form.reset();
  }
}
