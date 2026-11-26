import { CubeTexts, CubeTextsPatch } from "../interfaces/texts";
import { withoutUndefined } from "./without-undefined";

export const CUBE_TEXTS_EN: CubeTexts = {
  common: {
    clear: "Clear",
    clearSelection: "Clear selection",
    close: "Close",
    loading: "Loading",
    placeholder: "Select…",
    filterPlaceholder: "Search…",
    emptyMessage: "No options",
    emptyFilterMessage: "No results found",
    selectAll: "Select all",
    selectedItems: "{count} selected",
    remove: "Remove {label}",
  },
  autocomplete: {
    showSuggestions: "Show suggestions",
  },
  cascadeSelect: {
    level: "Level {level}",
  },
  colorPicker: {
    label: "Colour",
    panel: "Colour picker",
    saturationBrightness: "Saturation and brightness",
    saturationBrightnessValue: "Saturation {saturation}%, brightness {brightness}%",
    hue: "Hue",
    value: "Colour value",
  },
  confirm: {
    accept: "Yes",
    reject: "No",
    ok: "OK",
  },
  datePicker: {
    today: "Today",
    chooseDate: "Choose date",
    chooseTime: "Choose time",
    chooseMonth: "Choose month",
    chooseYear: "Choose year",
    previousMonth: "Previous month",
    nextMonth: "Next month",
    previousYear: "Previous year",
    nextYear: "Next year",
    previousDecade: "Previous decade",
    nextDecade: "Next decade",
    week: "Week",
    weekShort: "Wk",
    hours: "hours",
    minutes: "minutes",
    seconds: "seconds",
    increase: "Increase {unit}",
    decrease: "Decrease {unit}",
    meridiem: "AM/PM",
    toggleMeridiem: "Toggle AM/PM",
  },
  editor: {
    toolbar: "Formatting",
    blockFormat: "Block format",
    paragraph: "Paragraph",
    heading: "Heading {level}",
    bold: "Bold",
    italic: "Italic",
    underline: "Underline",
    strike: "Strikethrough",
    orderedList: "Numbered list",
    bulletList: "Bullet list",
    link: "Link",
    alignLeft: "Align left",
    alignCenter: "Align center",
    alignRight: "Align right",
    clearFormat: "Clear formatting",
    insertLink: "Insert link",
    linkUrl: "Link URL",
    applyLink: "Apply link",
    apply: "Apply",
    cancel: "Cancel",
  },
  errorHandler: {
    errorId: "Error ID: {id}",
  },
  inputOtp: {
    label: "One-time code",
    character: "Character {index} of {count}",
  },
  paginator: {
    navigation: "Pagination",
    first: "First page",
    previous: "Previous page",
    next: "Next page",
    last: "Last page",
    page: "Page {page}",
    rowsPerPage: "Rows per page",
    jumpToPage: "Jump to page",
    report: "{first} - {last} of {totalRecords}",
  },
  password: {
    show: "Show password",
    hide: "Hide password",
    prompt: "Enter a password",
    weak: "Weak",
    medium: "Medium",
    strong: "Strong",
  },
  rating: {
    label: "Rating",
    clear: "Clear rating",
    star: "{count} star",
    stars: "{count} stars",
  },
  slider: {
    start: "start",
    end: "end",
  },
  splitButton: {
    showOptions: "Show options",
    noActions: "No actions",
  },
  table: {
    selectAll: "Select all rows",
    selectRow: "Select row {index}",
    expandColumn: "Expand",
    expandRow: "Expand row",
    collapseRow: "Collapse row",
    filter: "Filter {column}",
    filterAll: "All",
    filterTrue: "Yes",
    filterFalse: "No",
    resizeColumn: "Resize column {column}",
    loading: "Loading",
    emptyMessage: "No records found",
    emptyFilterMessage: "No records match the filters",
  },
  textarea: {
    limitReached: "Character limit reached",
    remainingOne: "{count} character remaining",
    remainingOther: "{count} characters remaining",
  },
  toggleButton: {
    on: "Yes",
    off: "No",
  },
  tree: {
    filter: "Filter nodes",
    emptyMessage: "No nodes",
  },
  treeSelect: {
    filter: "Filter options",
  },
};

export const CUBE_TEXTS_DE: CubeTexts = {
  common: {
    clear: "Leeren",
    clearSelection: "Auswahl aufheben",
    close: "Schließen",
    loading: "Lädt",
    placeholder: "Auswählen…",
    filterPlaceholder: "Suchen…",
    emptyMessage: "Keine Einträge",
    emptyFilterMessage: "Keine Treffer",
    selectAll: "Alle auswählen",
    selectedItems: "{count} ausgewählt",
    remove: "{label} entfernen",
  },
  autocomplete: {
    showSuggestions: "Vorschläge anzeigen",
  },
  cascadeSelect: {
    level: "Ebene {level}",
  },
  colorPicker: {
    label: "Farbe",
    panel: "Farbauswahl",
    saturationBrightness: "Sättigung und Helligkeit",
    saturationBrightnessValue: "Sättigung {saturation} %, Helligkeit {brightness} %",
    hue: "Farbton",
    value: "Farbwert",
  },
  confirm: {
    accept: "Ja",
    reject: "Nein",
    ok: "OK",
  },
  datePicker: {
    today: "Heute",
    chooseDate: "Datum wählen",
    chooseTime: "Uhrzeit wählen",
    chooseMonth: "Monat wählen",
    chooseYear: "Jahr wählen",
    previousMonth: "Vorheriger Monat",
    nextMonth: "Nächster Monat",
    previousYear: "Vorheriges Jahr",
    nextYear: "Nächstes Jahr",
    previousDecade: "Vorheriges Jahrzehnt",
    nextDecade: "Nächstes Jahrzehnt",
    week: "Kalenderwoche",
    weekShort: "KW",
    hours: "Stunden",
    minutes: "Minuten",
    seconds: "Sekunden",
    increase: "{unit} erhöhen",
    decrease: "{unit} verringern",
    meridiem: "AM/PM",
    toggleMeridiem: "AM/PM umschalten",
  },
  editor: {
    toolbar: "Formatierung",
    blockFormat: "Absatzformat",
    paragraph: "Absatz",
    heading: "Überschrift {level}",
    bold: "Fett",
    italic: "Kursiv",
    underline: "Unterstrichen",
    strike: "Durchgestrichen",
    orderedList: "Nummerierte Liste",
    bulletList: "Aufzählung",
    link: "Link",
    alignLeft: "Linksbündig",
    alignCenter: "Zentriert",
    alignRight: "Rechtsbündig",
    clearFormat: "Formatierung entfernen",
    insertLink: "Link einfügen",
    linkUrl: "Link-Adresse",
    applyLink: "Link übernehmen",
    apply: "Übernehmen",
    cancel: "Abbrechen",
  },
  errorHandler: {
    errorId: "Fehler-ID: {id}",
  },
  inputOtp: {
    label: "Einmalcode",
    character: "Zeichen {index} von {count}",
  },
  paginator: {
    navigation: "Seitennavigation",
    first: "Erste Seite",
    previous: "Vorherige Seite",
    next: "Nächste Seite",
    last: "Letzte Seite",
    page: "Seite {page}",
    rowsPerPage: "Zeilen pro Seite",
    jumpToPage: "Gehe zu Seite",
    report: "{first} - {last} von {totalRecords}",
  },
  password: {
    show: "Passwort anzeigen",
    hide: "Passwort verbergen",
    prompt: "Passwort eingeben",
    weak: "Schwach",
    medium: "Mittel",
    strong: "Stark",
  },
  rating: {
    label: "Bewertung",
    clear: "Bewertung entfernen",
    star: "{count} Stern",
    stars: "{count} Sterne",
  },
  slider: {
    start: "Anfang",
    end: "Ende",
  },
  splitButton: {
    showOptions: "Optionen anzeigen",
    noActions: "Keine Aktionen",
  },
  table: {
    selectAll: "Alle Zeilen auswählen",
    selectRow: "Zeile {index} auswählen",
    expandColumn: "Aufklappen",
    expandRow: "Zeile aufklappen",
    collapseRow: "Zeile zuklappen",
    filter: "{column} filtern",
    filterAll: "Alle",
    filterTrue: "Ja",
    filterFalse: "Nein",
    resizeColumn: "Breite der Spalte {column} ändern",
    loading: "Lädt",
    emptyMessage: "Keine Einträge",
    emptyFilterMessage: "Keine Einträge für diese Filter",
  },
  textarea: {
    limitReached: "Zeichenlimit erreicht",
    remainingOne: "Noch {count} Zeichen",
    remainingOther: "Noch {count} Zeichen",
  },
  toggleButton: {
    on: "Ja",
    off: "Nein",
  },
  tree: {
    filter: "Knoten filtern",
    emptyMessage: "Keine Knoten",
  },
  treeSelect: {
    filter: "Einträge filtern",
  },
};

/** A token without a value stays as it is, so a typo in a translation shows up on the page instead of vanishing. */
export function formatText(text: string, values: Readonly<Record<string, string | number>>): string {
  return text.replace(/\{(\w+)\}/g, (token: string, key: string) => (Object.hasOwn(values, key) ? String(values[key]) : token));
}

/** Groups are one level deep, so a patch replaces single texts and leaves the rest of its group alone. Groups it does not know are ignored. */
export function mergeTexts(base: CubeTexts, ...patches: readonly CubeTextsPatch[]): CubeTexts {
  const merged: CubeTexts = { ...base };
  const groups = Object.keys(base) as (keyof CubeTexts)[];

  for (const patch of patches) {
    for (const group of groups)
      patchGroup(merged, patch, group);
  }

  return merged;
}

function patchGroup<Group extends keyof CubeTexts>(target: CubeTexts, patch: CubeTextsPatch, group: Group): void {
  const texts: CubeTextsPatch[Group] = patch[group];

  if (texts)
    target[group] = { ...target[group], ...withoutUndefined(texts) };
}

/** The known tags that apply to `tag`, the general one first: `de-CH` reads `de` and then `de-CH`. Empty when neither is known. */
export function languageChain(tag: string, known: readonly string[]): string[] {
  const wanted = tag.toLowerCase();
  const base = wanted.split("-", 1)[0];

  return known.filter((language) => [base, wanted].includes(language.toLowerCase())).sort((a, b) => a.length - b.length);
}
