import { TreeNode } from "../../interfaces/tree-node";

export interface TreeNodeTemplateContext<T = unknown> {
  $implicit: TreeNode<T>;
  node: TreeNode<T>;
  expanded: boolean;
  selected: boolean;
  /** Zero-based depth. */
  level: number;
}
