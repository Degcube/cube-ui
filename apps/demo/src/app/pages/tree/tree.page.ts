import { JsonPipe } from "@angular/common";
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal, viewChild } from "@angular/core";
import { ButtonComponent, TreeComponent, TreeNode, TreeNodeTemplateDirective, TreeSelection } from "@cube-ui/components";
import { FILE_TREE, FileInfo, LAZY_FILE_TREE } from "../../shared/demo-data";

@Component({
  selector: "cube-tree-page",
  imports: [JsonPipe, ButtonComponent, TreeComponent, TreeNodeTemplateDirective],
  templateUrl: "./tree.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TreePage {
  protected readonly lastEvent = signal<string>("none");
  protected readonly single = signal<TreeSelection<FileInfo>>(null);
  /** The selection type covers all modes; single mode always holds one node or null. */
  protected readonly singleInfo = computed<FileInfo | null>(() => {
    const selection = this.single();

    return selection === null || Array.isArray(selection) ? null : (selection.data ?? null);
  });
  protected readonly multiple = signal<TreeSelection<FileInfo>>([]);
  protected readonly checked = signal<TreeSelection<FileInfo>>([]);
  protected readonly loading = signal<boolean>(false);

  protected readonly files = FILE_TREE;

  /** Lazy tree: children are fetched when a `leaf: false` node is expanded. The nodes array is replaced, never mutated. */
  protected readonly lazyNodes = signal<TreeNode<FileInfo>[]>(LAZY_FILE_TREE);

  private readonly _lazyTree = viewChild.required<TreeComponent<FileInfo>>("lazyTree");
  private readonly _timers = new Set<ReturnType<typeof setTimeout>>();

  constructor() {
    inject(DestroyRef).onDestroy(() => this._timers.forEach((timer) => clearTimeout(timer)));
  }

  protected log(event: string, node: TreeNode<FileInfo>): void {
    this.lastEvent.set(`${event}: ${node.label}`);
  }

  protected expandAllLazy(): void {
    this._lazyTree().expandAll();
  }

  protected collapseAllLazy(): void {
    this._lazyTree().collapseAll();
  }

  /** Simulates a request for the children of a lazy node: mark it loading, then swap in a node that has children. */
  protected loadChildren(node: TreeNode<FileInfo>): void {
    if (node.leaf !== false || node.children)
      return;

    this._patchLazyNode(node.key, { loading: true });
    this._schedule(() => {
      const children: TreeNode<FileInfo>[] = [1, 2, 3].map((index) => ({
        key: `${node.key}-${index}`,
        label: `${node.label} ${index}`,
        data: { path: `${node.data?.path ?? ""}/${index}`, size: `${index * 300} KB` },
        icon: "file",
      }));

      this._patchLazyNode(node.key, { loading: false, children });
    }, 1200);
  }

  protected simulateReload(): void {
    this.loading.set(true);
    this._schedule(() => this.loading.set(false), 1500);
  }

  private _schedule(callback: () => void, delay: number): void {
    const timer = setTimeout(() => {
      this._timers.delete(timer);
      callback();
    }, delay);

    this._timers.add(timer);
  }

  private _patchLazyNode(key: string, patch: Partial<TreeNode<FileInfo>>): void {
    this.lazyNodes.update((nodes) => nodes.map((node) => (node.key === key ? { ...node, ...patch } : node)));
  }
}
