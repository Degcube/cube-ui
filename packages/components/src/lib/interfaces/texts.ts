import { PaginatorAriaLabels } from "../components/paginator/paginator.types";
import { TableAriaLabels } from "../components/table/table.types";

/**
 * Every text the components bring along, grouped by component. `common` holds what several components share.
 * A `{token}` in a text is replaced when the text is shown. `CUBE_TEXTS_EN` is the reference for what a text says and which tokens it holds.
 */
export interface CubeTexts {
  common: {
    clear: string;
    clearSelection: string;
    close: string;
    loading: string;
    placeholder: string;
    filterPlaceholder: string;
    emptyMessage: string;
    emptyFilterMessage: string;
    selectAll: string;
    selectedItems: string;
    remove: string;
  };
  autocomplete: {
    showSuggestions: string;
  };
  cascadeSelect: {
    level: string;
  };
  colorPicker: {
    label: string;
    panel: string;
    saturationBrightness: string;
    saturationBrightnessValue: string;
    hue: string;
    value: string;
  };
  confirm: {
    accept: string;
    reject: string;
    ok: string;
  };
  datePicker: {
    today: string;
    chooseDate: string;
    chooseTime: string;
    chooseMonth: string;
    chooseYear: string;
    previousMonth: string;
    nextMonth: string;
    previousYear: string;
    nextYear: string;
    previousDecade: string;
    nextDecade: string;
    week: string;
    weekShort: string;
    hours: string;
    minutes: string;
    seconds: string;
    increase: string;
    decrease: string;
    meridiem: string;
    toggleMeridiem: string;
  };
  editor: {
    toolbar: string;
    blockFormat: string;
    paragraph: string;
    heading: string;
    bold: string;
    italic: string;
    underline: string;
    strike: string;
    orderedList: string;
    bulletList: string;
    link: string;
    alignLeft: string;
    alignCenter: string;
    alignRight: string;
    clearFormat: string;
    insertLink: string;
    linkUrl: string;
    applyLink: string;
    apply: string;
    cancel: string;
  };
  errorHandler: {
    errorId: string;
  };
  inputOtp: {
    label: string;
    character: string;
  };
  paginator: PaginatorAriaLabels & {
    report: string;
  };
  password: {
    show: string;
    hide: string;
    prompt: string;
    weak: string;
    medium: string;
    strong: string;
  };
  rating: {
    label: string;
    clear: string;
    star: string;
    stars: string;
  };
  slider: {
    start: string;
    end: string;
  };
  splitButton: {
    showOptions: string;
    noActions: string;
  };
  table: TableAriaLabels & {
    emptyMessage: string;
    emptyFilterMessage: string;
  };
  textarea: {
    limitReached: string;
    remainingOne: string;
    remainingOther: string;
  };
  toggleButton: {
    on: string;
    off: string;
  };
  tree: {
    filter: string;
    emptyMessage: string;
  };
  treeSelect: {
    filter: string;
  };
}

/** Any part of `CubeTexts`: what is left out comes from English. */
export type CubeTextsPatch = { readonly [Group in keyof CubeTexts]?: Readonly<Partial<CubeTexts[Group]>> };

export interface CubeTextsOptions {
  /** Language to start with, as a BCP 47 tag (default `en`). A tag with a region falls back to its language, an unknown one to English. */
  language?: string;
  /** Texts by language tag: a patch for `en` or `de`, which ship with the library, or a language of your own. */
  texts?: Readonly<Record<string, CubeTextsPatch>>;
}
