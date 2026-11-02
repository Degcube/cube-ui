/** Model of the listbox: a single value or null in single mode. In `multiple` mode an array, or null until the form writes one or the user changes the selection. */
export type ListboxValue<T> = T | T[] | null;
