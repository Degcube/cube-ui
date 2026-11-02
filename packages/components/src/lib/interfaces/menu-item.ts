import { CubeIconName } from "../helpers/icons";

export interface MenuItemCommandEvent {
  originalEvent: Event;
  item: MenuItem;
}

/** Entry of any menu-like component (split button, menu, context menu, tiered menu ...). */
export interface MenuItem {
  label?: string;
  icon?: CubeIconName;
  disabled?: boolean;
  /** Hidden entries are skipped entirely (useful for permission-based menus). */
  visible?: boolean;
  /** Renders a divider instead of an item. */
  separator?: boolean;
  command?: (event: MenuItemCommandEvent) => void;
  /** Plain link; rendered as <a href>. */
  url?: string;
  /** Angular router link; rendered as <a routerLink>. */
  routerLink?: string | readonly string[];
  target?: string;
  items?: MenuItem[];
  data?: unknown;
}
