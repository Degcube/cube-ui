import { ChangeDetectionStrategy, Component, signal } from "@angular/core";
import { MenuItem, MenuItemCommandEvent, SplitButtonComponent } from "@cube-ui/components";

@Component({
  selector: "cube-split-button-page",
  imports: [SplitButtonComponent],
  templateUrl: "./split-button.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SplitButtonPage {
  protected readonly log = signal<string[]>([]);
  protected readonly saving = signal(false);

  protected readonly items: MenuItem[] = [
    { label: "Update", icon: "pencil", command: (event): void => this.record(event) },
    { label: "Duplicate", icon: "copy", command: (event): void => this.record(event) },
    { separator: true },
    { label: "Delete", icon: "trash", command: (event): void => this.record(event) },
  ];

  protected readonly nestedItems: MenuItem[] = [
    { label: "Save", icon: "check", command: (event): void => this.record(event) },
    {
      label: "Export",
      icon: "upload",
      items: [
        { label: "As PDF", icon: "file", command: (event): void => this.record(event) },
        { label: "As CSV", icon: "file", command: (event): void => this.record(event) },
        { label: "As image", icon: "file", disabled: true },
      ],
    },
    { label: "Archive", icon: "folder", disabled: true },
    { separator: true },
    { label: "Documentation", icon: "external-link", url: "https://angular.dev", target: "_blank" },
    { label: "Button demo", icon: "home", routerLink: "/button" },
  ];

  protected save(): void {
    this.saving.set(true);
    this.record("Save (loading)");
    setTimeout(() => this.saving.set(false), 1500);
  }

  protected record(event: MenuItemCommandEvent | string): void {
    const entry = typeof event === "string" ? event : `${event.item.label} (${event.originalEvent.type})`;

    this.log.update((log) => [entry, ...log].slice(0, 6));
  }
}
