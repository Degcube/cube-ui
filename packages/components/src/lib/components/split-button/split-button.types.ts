import { MenuItem } from "../../interfaces/menu-item";

/** One rendered row of the menu: a top-level entry or, while its parent is expanded, one of its nested entries. */
export interface SplitButtonMenuRow {
  item: MenuItem;
  /** DOM id, used for aria-activedescendant. */
  id: string;
  /** Index of the row's top-level entry (nested rows share their parent's index). */
  index: number;
  /** The top-level entry a nested row belongs to; null for top-level rows. */
  parent: SplitButtonMenuRow | null;
}
