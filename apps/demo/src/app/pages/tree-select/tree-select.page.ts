import { JsonPipe } from "@angular/common";
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from "@angular/forms";
import { ButtonComponent, TreeNode, TreeSelectComponent, TreeSelection } from "@cube-ui/components";
import { FILE_TREE, LAZY_FILE_TREE } from "../../shared/demo-data";
import { formValueSignal } from "../../shared/form-demo";
import { toPathNodes } from "./tree-select.helpers";

@Component({
  selector: "cube-tree-select-page",
  imports: [JsonPipe, ReactiveFormsModule, ButtonComponent, TreeSelectComponent],
  templateUrl: "./tree-select.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TreeSelectPage {
  protected readonly lastEvent = signal<string>("none");

  protected readonly files = toPathNodes(FILE_TREE);

  /** Lazy tree: children are fetched when a `leaf: false` node is expanded. The options array is replaced, never mutated. */
  protected readonly lazyFiles = signal<TreeNode<string>[]>(toPathNodes(LAZY_FILE_TREE));

  protected readonly form = new FormGroup({
    file: new FormControl<TreeSelection<string>>(null, { validators: [Validators.required] }),
    folders: new FormControl<TreeSelection<string>>([this.files[1]]),
    permissions: new FormControl<TreeSelection<string>>([]),
  });

  protected readonly formValue = formValueSignal(this.form);

  private readonly _timers = new Set<ReturnType<typeof setTimeout>>();

  constructor() {
    inject(DestroyRef).onDestroy(() => this._timers.forEach((timer) => clearTimeout(timer)));
  }

  protected submit(): void {
    this.form.markAllAsTouched();
  }

  protected reset(): void {
    this.form.reset({ folders: [this.files[1]], permissions: [] });
  }

  protected log(event: string, node: TreeNode<string>): void {
    this.lastEvent.set(`${event}: ${node.label}`);
  }

  /** Simulates a request for the children of a lazy node and swaps in a node that has them (the node stays expanded). */
  protected loadChildren(node: TreeNode<string>): void {
    if (node.leaf !== false || node.children)
      return;

    const timer = setTimeout(() => {
      this._timers.delete(timer);
      const children: TreeNode<string>[] = [1, 2, 3].map((index) => ({
        key: `${node.key}-${index}`,
        label: `${node.label} ${index}`,
        data: `${node.data ?? ""}/${index}`,
        icon: "file",
      }));

      this.lazyFiles.update((nodes) => nodes.map((candidate) => (candidate.key === node.key ? { ...candidate, children } : candidate)));
    }, 1200);

    this._timers.add(timer);
  }
}
