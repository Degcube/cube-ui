import { ChangeDetectionStrategy, Component, signal } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from "@angular/forms";
import { ButtonComponent, EditorComponent, EditorSelectionChangeEvent, EditorTextChangeEvent, EditorToolbarItem } from "@cube-ui/components";
import { formValueSignal } from "../../shared/form-demo";

@Component({
  selector: "cube-editor-page",
  imports: [ReactiveFormsModule, ButtonComponent, EditorComponent],
  templateUrl: "./editor.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EditorPage {
  protected readonly minimalToolbar: EditorToolbarItem[] = ["bold", "italic", "underline", "separator", "bulletList", "orderedList", "separator", "link"];

  protected readonly lastChange = signal<EditorTextChangeEvent | null>(null);
  protected readonly lastSelection = signal<EditorSelectionChangeEvent | null>(null);

  protected readonly readonlyControl = new FormControl<string>(
    "<h2>Patch notes</h2><p>This content is <b>read-only</b>. The toolbar is disabled and the text cannot be edited.</p><ul><li>Fixed a thing</li><li>Broke another</li></ul>",
    { nonNullable: true },
  );

  protected readonly form = new FormGroup({
    bio: new FormControl<string>("<p>Hi, I am a <b>rich text</b> value coming from the form.</p>", {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(2000)],
    }),
  });

  protected readonly formValue = formValueSignal(this.form);

  protected submit(): void {
    this.form.markAllAsTouched();
  }

  protected reset(): void {
    this.form.reset();
  }
}
