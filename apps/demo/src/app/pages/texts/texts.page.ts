import { ChangeDetectionStrategy, Component, computed, inject, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import {
  ButtonComponent,
  CubeTextsPatch,
  DatePickerComponent,
  InputNumberComponent,
  InputTextComponent,
  LocaleService,
  MultiSelectComponent,
  PaginatorComponent,
  PasswordComponent,
  RatingComponent,
  SelectButtonComponent,
  SelectComponent,
  SelectOption,
  TextsService,
  ToggleButtonComponent,
} from "@degcube/cube-ui";
import { ROLES } from "../../shared/demo-data";

const LANGUAGE_NAMES: Readonly<Record<string, string>> = { en: "English", de: "Deutsch", fr: "Français" };
/** Stands for `null` in the select button, which takes no option without a value. */
const BROWSER = "browser";

/** Only a part of the texts: what a language leaves out stays English, here most of the date picker. */
const FRENCH: CubeTextsPatch = {
  common: {
    clear: "Effacer",
    clearSelection: "Effacer la sélection",
    placeholder: "Choisir…",
    filterPlaceholder: "Rechercher…",
    emptyMessage: "Aucune option",
    emptyFilterMessage: "Aucun résultat",
    selectAll: "Tout sélectionner",
  },
  datePicker: { today: "Aujourd'hui" },
  paginator: {
    navigation: "Pagination",
    first: "Première page",
    previous: "Page précédente",
    next: "Page suivante",
    last: "Dernière page",
    page: "Page {page}",
    rowsPerPage: "Lignes par page",
    report: "{first} - {last} sur {totalRecords}",
  },
  password: {
    show: "Afficher le mot de passe",
    hide: "Masquer le mot de passe",
    prompt: "Saisir un mot de passe",
    weak: "Faible",
    medium: "Moyen",
    strong: "Fort",
  },
  rating: { label: "Note", clear: "Effacer la note", star: "{count} étoile", stars: "{count} étoiles" },
  toggleButton: { on: "Oui", off: "Non" },
};

@Component({
  selector: "cube-texts-page",
  imports: [
    FormsModule,
    ButtonComponent,
    DatePickerComponent,
    InputNumberComponent,
    InputTextComponent,
    MultiSelectComponent,
    PaginatorComponent,
    PasswordComponent,
    RatingComponent,
    SelectButtonComponent,
    SelectComponent,
    ToggleButtonComponent,
  ],
  templateUrl: "./texts.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TextsPage {
  protected readonly texts = inject(TextsService);
  protected readonly locale = inject(LocaleService);

  protected readonly roles = ROLES;
  protected readonly browser = BROWSER;
  protected readonly locales: SelectOption<string>[] = [
    { label: "Browser", value: BROWSER },
    { label: "en-US", value: "en-US" },
    { label: "de-DE", value: "de-DE" },
    { label: "de-CH", value: "de-CH" },
    { label: "fr-FR", value: "fr-FR" },
  ];
  protected readonly languages = computed<SelectOption<string>[]>(() =>
    this.texts.languages().map((language) => ({ label: LANGUAGE_NAMES[language] ?? language, value: language })),
  );
  protected readonly hasFrench = computed<boolean>(() => this.texts.languages().includes("fr"));
  protected readonly placeholder = signal<string>("");

  protected use(language: string | string[] | null): void {
    if (typeof language === "string")
      this.texts.use(language);
  }

  protected useLocale(locale: string | string[] | null): void {
    if (typeof locale === "string")
      this.locale.use(locale === BROWSER ? null : locale);
  }

  protected renamePlaceholder(): void {
    const text = this.placeholder().trim();

    if (text)
      this.texts.register(this.texts.language(), { common: { placeholder: text } });
  }

  protected addFrench(): void {
    this.texts.register("fr", FRENCH);
    this.texts.use("fr");
  }
}
