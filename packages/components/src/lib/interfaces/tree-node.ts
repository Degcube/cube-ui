import { CubeIconName } from "../helpers/icons";

/** A node of a tree / tree select. Nodes are identified by `key`; the components never mutate them (expansion is tracked separately). */
export interface TreeNode<T = unknown> {
  /** Unique identifier, used to match values against nodes and to track expansion state. */
  key: string;
  label: string;
  data?: T;
  /** Shown before the label. */
  icon?: CubeIconName;
  children?: TreeNode<T>[];
  /** `false` forces an expand toggle even without children (lazy loading); `true` hides it even with children. Defaults to "has no children". */
  leaf?: boolean;
  /** `false` makes the node navigable and expandable but not selectable. */
  selectable?: boolean;
  /** Initial expansion state. */
  expanded?: boolean;
  /** Shows a spinner in place of the expand toggle while the node's children are being loaded (tree only). */
  loading?: boolean;
}

export type TreeSelectionMode = "single" | "multiple" | "checkbox";

/** Selection of a tree / tree select: a single node (or null) in "single" mode, an array of nodes in "multiple" and "checkbox" mode. */
export type TreeSelection<T = unknown> = TreeNode<T> | TreeNode<T>[] | null;

/** "lenient" keeps the whole subtree of a matching node, "strict" keeps only matching nodes and their ancestors. */
export type TreeFilterMode = "lenient" | "strict";

export interface TreeItem<T = unknown> {
  node: TreeNode<T>;
  /** Position in the flat list of visible items (used for ids and keyboard navigation). */
  index: number;
  /** Zero-based depth. */
  level: number;
  parentKey: string | null;
  /** Position among its siblings (1-based) and the number of siblings, for aria-posinset / aria-setsize. */
  posInSet: number;
  setSize: number;
  expandable: boolean;
  expanded: boolean;
  selectable: boolean;
}
