import { TreeNode } from "@cube-ui/components";
import { FileInfo } from "../../shared/demo-data";

/** The shared tree carries `FileInfo` payloads; this page keeps plain paths as node data and starts with "Schedule" expanded instead. */
export function toPathNodes(nodes: TreeNode<FileInfo>[]): TreeNode<string>[] {
  return nodes.map((node) => ({
    key: node.key,
    label: node.label,
    data: node.data?.path,
    icon: node.icon,
    ...(node.key === "schedule" ? { expanded: true } : {}),
    ...(node.children ? { children: toPathNodes(node.children) } : {}),
    ...(node.leaf === undefined ? {} : { leaf: node.leaf }),
    ...(node.selectable === undefined ? {} : { selectable: node.selectable }),
  }));
}
