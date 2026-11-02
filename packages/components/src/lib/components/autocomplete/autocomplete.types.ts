import { SelectOption } from "../../interfaces/select-option";

/** Context of a `cubeAutoCompleteOption` template. */
export interface AutoCompleteOptionTemplateContext<T = unknown> {
  $implicit: SelectOption<T>;
  option: SelectOption<T>;
  /** Zero-based index in the rendered suggestion list. */
  index: number;
  selected: boolean;
}

/** Model of the autocomplete: a single value or null in single mode. In `multiple` mode an array, or null until the form writes one or the user changes the selection. */
export type AutoCompleteValue<T> = T | T[] | null;
