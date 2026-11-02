import { CubeIconName } from "../../helpers/icons";

/**
 * An entry of a cascade select. Options with `items` are groups that open a sub-level; only options without items
 * (leaves) can be selected, so a leaf should always carry a `value`.
 */
export interface CascadeOption<T = unknown> {
  label: string;
  value?: T;
  icon?: CubeIconName;
  disabled?: boolean;
  /** Nested options; their presence turns the option into a group. */
  items?: CascadeOption<T>[];
}

/** Context of a `cubeCascadeSelectOption` template. */
export interface CascadeSelectOptionTemplateContext<T = unknown> {
  $implicit: CascadeOption<T>;
  option: CascadeOption<T>;
  /** Zero-based nesting level of the option. */
  level: number;
  /** True for options that open a sub-level. */
  group: boolean;
  selected: boolean;
}

/** One rendered column of the panel: the options of that nesting level. */
export interface CascadeLevel<T> {
  level: number;
  options: CascadeOption<T>[];
}

/** Result of locating a value in the option tree: the options from the root to the leaf and their indices per level. */
export interface CascadePath<T> {
  options: CascadeOption<T>[];
  indices: number[];
}
