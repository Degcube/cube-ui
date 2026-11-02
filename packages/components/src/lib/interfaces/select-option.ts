import { CubeIconName } from "../helpers/icons";

export interface SelectOption<T = unknown> {
  label: string;
  value: T;
  disabled?: boolean;
  /** Shown before the label where the component supports it. */
  icon?: CubeIconName;
}

export interface SelectOptionGroup<T = unknown> {
  label: string;
  items: SelectOption<T>[];
}
