/* eslint-disable @typescript-eslint/no-unused-vars -- template context guards only use their parameters as types */
import { Directive, TemplateRef, inject, input } from "@angular/core";
import { TreeNode } from "../../interfaces/tree-node";
import { TreeNodeTemplateContext } from "./tree.types";

@Directive({ selector: "ng-template[cubeTreeNode]" })
export class TreeNodeTemplateDirective<T = unknown> {
  public readonly template = inject<TemplateRef<TreeNodeTemplateContext<T>>>(TemplateRef);

  /**
   * Type carrier, never read at runtime: bind the same `nodes` as on the tree so the context is typed.
   * The context holds the `TreeNode<T>` as `$implicit` and `node`, `expanded`, `selected` and its zero-based `level`.
   */
  public readonly nodes = input<readonly TreeNode<T>[] | undefined>(undefined, { alias: "cubeTreeNodeOf" });

  public static ngTemplateContextGuard<T>(_directive: TreeNodeTemplateDirective<T>, _context: unknown): _context is TreeNodeTemplateContext<T> {
    return true;
  }
}
