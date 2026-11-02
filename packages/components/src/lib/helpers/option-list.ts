import { SelectOption, SelectOptionGroup } from "../interfaces/select-option";

export type OptionListEntry<T> = SelectOption<T> | SelectOptionGroup<T>;

/** `index` is the position in the flat, filtered list (used for ids and aria-activedescendant). */
export interface OptionListItem<T> {
  option: SelectOption<T>;
  index: number;
}

/** `label` is null for ungrouped options. */
export interface OptionListGroupView<T> {
  label: string | null;
  items: OptionListItem<T>[];
}

export function isOptionGroup<T>(entry: OptionListEntry<T>): entry is SelectOptionGroup<T> {
  return "items" in entry;
}

export function flattenOptions<T>(entries: readonly OptionListEntry<T>[]): SelectOption<T>[] {
  return entries.flatMap((entry) => (isOptionGroup(entry) ? entry.items : [entry]));
}

/**
 * Index of the next item in `direction` from `from` that is not disabled. Returns `from` when nothing further is enabled and
 * `from` is inside the list, otherwise -1. Pass -1 / `items.length` as `from` to find the first / last enabled item.
 */
export function nextEnabledIndex<T>(items: readonly T[], from: number, direction: 1 | -1, isDisabled: (item: T) => boolean): number {
  for (let i = from + direction; i >= 0 && i < items.length; i += direction) {
    if (!isDisabled(items[i]))
      return i;
  }

  return from >= 0 && from < items.length ? from : -1;
}

function filterOptions<T>(entries: readonly OptionListEntry<T>[], query: string): OptionListEntry<T>[] {
  const needle = query.trim().toLowerCase();

  if (!needle)
    return [...entries];

  const result: OptionListEntry<T>[] = [];

  const matches = (option: SelectOption<T>): boolean => option.label.toLowerCase().includes(needle);

  for (const entry of entries) {
    if (isOptionGroup(entry)) {
      const items = entry.items.filter(matches);

      if (items.length)
        result.push({ ...entry, items });
    } else if (matches(entry)) {
      result.push(entry);
    }
  }

  return result;
}

/**
 * Filters the entries and lays them out as rendered groups with flat, continuous indices: consecutive ungrouped options
 * share one group with a null label, so templates can iterate groups and options uniformly.
 */
export function groupOptionViews<T>(entries: readonly OptionListEntry<T>[], query: string): OptionListGroupView<T>[] {
  const groups: OptionListGroupView<T>[] = [];
  let index = 0;

  for (const entry of filterOptions(entries, query)) {
    if (isOptionGroup(entry)) {
      groups.push({ label: entry.label, items: entry.items.map((option) => ({ option, index: index++ })) });
      continue;
    }

    const last = groups[groups.length - 1];
    const item: OptionListItem<T> = { option: entry, index: index++ };

    if (last && last.label === null) {
      last.items.push(item);
    } else {
      groups.push({ label: null, items: [item] });
    }
  }

  return groups;
}

export function flattenOptionViews<T>(groups: readonly OptionListGroupView<T>[]): SelectOption<T>[] {
  return groups.flatMap((group) => group.items.map((item) => item.option));
}

/** The model of a control that holds one value, an array or `null`, as an array. */
export function selectionValues<T>(value: T | T[] | null): T[] {
  if (Array.isArray(value))
    return value;

  return value === null ? [] : [value];
}

/** The options holding one of `values`. Keep the result in a `computed`, so `compare` runs per value or option change and not per rendered row. */
export function selectedOptionSet<T>(
  options: readonly SelectOption<T>[],
  values: readonly T[],
  compare: (a: T, b: T) => boolean,
): ReadonlySet<SelectOption<T>> {
  return new Set(options.filter((option) => values.some((value) => compare(option.value, value))));
}

/** State of a select-all checkbox over the enabled options, as an `aria-checked` value. */
export function selectAllState<T>(options: readonly SelectOption<T>[], isSelected: (option: SelectOption<T>) => boolean): "true" | "false" | "mixed" {
  const selectable = options.filter((option) => !option.disabled);
  const selected = selectable.filter(isSelected).length;

  if (selected === 0)
    return "false";

  return selected === selectable.length ? "true" : "mixed";
}

/**
 * Next value after a select-all toggle: `selected` without the enabled `options`, plus those options when `checked`.
 * Options that are already selected stay, the others are added in list order as long as `limit` leaves room.
 */
export function toggleAllValues<T>(
  selected: readonly T[],
  options: readonly SelectOption<T>[],
  checked: boolean,
  compare: (a: T, b: T) => boolean,
  limit: number | null = null,
): T[] {
  const enabled = options.filter((option) => !option.disabled);
  const rest = selected.filter((value) => !enabled.some((option) => compare(option.value, value)));

  if (!checked)
    return rest;

  const isSelected = (option: SelectOption<T>): boolean => selected.some((value) => compare(option.value, value));
  const room = limit === null ? enabled.length : Math.max(0, limit - rest.length - enabled.filter(isSelected).length);
  const added = enabled.filter((option) => !isSelected(option)).slice(0, room);

  return [...rest, ...enabled.filter((option) => isSelected(option) || added.includes(option)).map((option) => option.value)];
}
