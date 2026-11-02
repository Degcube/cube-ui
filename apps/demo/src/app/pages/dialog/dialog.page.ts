import { ChangeDetectionStrategy, Component, inject, signal, viewChild } from "@angular/core";
import { FormsModule } from "@angular/forms";
import {
  ButtonComponent,
  DialogComponent,
  DialogContentTemplateDirective,
  DialogFooterTemplateDirective,
  DialogHeaderTemplateDirective,
  DialogService,
  IconComponent,
  InputTextComponent,
  SelectButtonComponent,
  SelectOption,
  TextareaComponent,
  injectDialogRef,
} from "@cube-ui/components";
import { wait } from "./dialog.helpers";
import { Profile } from "./dialog.types";

@Component({
  selector: "cube-demo-profile-dialog",
  imports: [FormsModule, ButtonComponent, InputTextComponent, TextareaComponent, DialogFooterTemplateDirective],
  template: `
    <div class="stack">
      <cube-input-text label="Name" [(ngModel)]="name" [block]="true" />
      <cube-textarea label="Bio" [(ngModel)]="bio" [block]="true" [rows]="3" />
    </div>
    <p class="hint">Escape and the × are blocked while the save runs (<code>dialog.busy</code>).</p>
    <ng-template cubeDialogFooter>
      <button cubeButton (click)="dialog.close()">Cancel</button>
      <button cubeButton variant="primary" [loading]="dialog.busy()" (click)="save()">Save</button>
    </ng-template>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfileDialogComponent {
  protected readonly dialog = injectDialogRef<Profile, Profile>();
  protected name = this.dialog.data.name;
  protected bio = this.dialog.data.bio;

  protected async save(): Promise<void> {
    this.dialog.busy.set(true);
    await wait(800);
    this.dialog.close({ name: this.name, bio: this.bio });
  }
}

@Component({
  selector: "cube-dialog-page",
  imports: [
    FormsModule,
    ButtonComponent,
    DialogComponent,
    DialogHeaderTemplateDirective,
    DialogFooterTemplateDirective,
    DialogContentTemplateDirective,
    IconComponent,
    InputTextComponent,
    SelectButtonComponent,
  ],
  templateUrl: "./dialog.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DialogPage {
  protected readonly dialogs = inject(DialogService);

  protected readonly basicOpen = signal(false);
  protected readonly formOpen = signal(false);
  protected readonly longOpen = signal(false);
  protected readonly modelessOpen = signal(false);
  protected readonly optionsOpen = signal(false);
  protected readonly saving = signal(false);
  protected readonly position = signal<"center" | "top">("center");
  protected readonly positions: SelectOption<"center" | "top">[] = [
    { label: "Center", value: "center" },
    { label: "Top", value: "top" },
  ];
  protected readonly colors: string[] = ["Teal", "Amber", "Rose", "Indigo"];
  protected readonly profile = signal<Profile>({ name: "Ada Lovelace", bio: "Wrote the first program." });
  protected readonly result = signal<string>("-");
  protected readonly paragraphs = Array.from({ length: 36 }, (_, index) => `Paragraph ${index + 1} of a long body that scrolls inside the dialog.`);
  protected draft = "";

  private readonly _colorPicker = viewChild.required(DialogContentTemplateDirective<string, string[]>);

  protected async saveForm(): Promise<void> {
    this.saving.set(true);
    await wait(800);
    this.saving.set(false);
    this.formOpen.set(false);
    this.result.set(`declarative form → "${this.draft}"`);
  }

  protected async editProfile(): Promise<void> {
    const ref = this.dialogs.open<Profile, Profile>(ProfileDialogComponent, { header: "Edit profile", data: this.profile() });
    const saved = await ref.closed;

    if (saved)
      this.profile.set(saved);

    this.result.set(saved ? `open(component) → ${saved.name}` : "open(component) → dismissed");
  }

  protected async pickColor(): Promise<void> {
    const ref = this.dialogs.open<string, string[]>(this._colorPicker().template, {
      header: "Pick a colour",
      data: this.colors,
      width: "22rem",
      position: "top",
    });
    const color = await ref.closed;

    this.result.set(`open(template) → ${color ?? "dismissed"}`);
  }

  protected async nested(): Promise<void> {
    const outer = this.dialogs.open<string, string[]>(this._colorPicker().template, { header: "Outer", data: ["Open another one"] });
    const inner = this.dialogs.open<string, string[]>(this._colorPicker().template, { header: "Inner (on top)", data: ["Close me first"], width: "18rem" });
    const [innerResult, outerResult] = await Promise.all([inner.closed, outer.closed]);

    this.result.set(`nested → inner ${innerResult ?? "dismissed"}, outer ${outerResult ?? "dismissed"}`);
  }

  protected onClosed(which: string): void {
    this.result.set(`${which} closed`);
  }
}
