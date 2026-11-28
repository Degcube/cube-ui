import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FormControl, ReactiveFormsModule, Validators } from "@angular/forms";
import { By } from "@angular/platform-browser";
import { EditorComponent } from "./editor.component";
import { EditorSelectionChangeEvent, EditorTextChangeEvent, EditorToolbarItem } from "./editor.types";

@Component({
  imports: [EditorComponent, ReactiveFormsModule],
  template: `
    <cube-editor
      [label]="label()"
      [ariaLabel]="ariaLabel()"
      placeholder="Tell us something"
      [formControl]="control"
      [readonly]="readonly()"
      [disabled]="disabled()"
      [toolbar]="toolbar()"
      [height]="height()"
      (textChange)="lastChange = $event"
      (selectionChange)="selections.push($event)" />
  `,
})
class HostComponent {
  public readonly control = new FormControl<string>("", { nonNullable: true, validators: [Validators.required] });
  public readonly label = signal<string>("Bio");
  public readonly ariaLabel = signal<string>("");
  public readonly readonly = signal<boolean>(false);
  public readonly disabled = signal<boolean>(false);
  public readonly height = signal<string>("");
  public readonly toolbar = signal<EditorToolbarItem[]>(["bold", "italic", "separator", "heading", "link"]);
  public lastChange: EditorTextChangeEvent | null = null;
  public readonly selections: EditorSelectionChangeEvent[] = [];
}

describe("EditorComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;
  let content: HTMLDivElement;

  const hostElement = (): HTMLElement => fixture.nativeElement.querySelector("cube-editor");
  const tools = (): HTMLButtonElement[] => Array.from(fixture.nativeElement.querySelectorAll(".cube-editor__toolbar > .cube-editor__tool"));
  const toolLabels = (): (string | null)[] => tools().map((button) => button.getAttribute("aria-label"));
  const heading = (): HTMLSelectElement => fixture.nativeElement.querySelector("select.cube-editor__heading");
  const controls = (): (HTMLButtonElement | HTMLSelectElement)[] =>
    Array.from(fixture.nativeElement.querySelectorAll(".cube-editor__toolbar > .cube-editor__tool, .cube-editor__toolbar > .cube-editor__heading"));
  const tabStops = (): (string | null)[] =>
    controls()
      .filter((control) => control.getAttribute("tabindex") === "0")
      .map((control) => control.getAttribute("aria-label"));
  const focusedLabel = (): string | null => document.activeElement?.getAttribute("aria-label") ?? null;
  const press = (target: HTMLElement, key: string, init: KeyboardEventInit = {}): KeyboardEvent => {
    const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init });

    target.dispatchEvent(event);

    return event;
  };
  const type = (html: string): void => {
    content.innerHTML = html;
    content.dispatchEvent(new Event("input", { bubbles: true }));
  };
  const mockExec = (): jest.Mock<boolean, [string, boolean, string | undefined]> => {
    const exec = jest.fn<boolean, [string, boolean, string | undefined]>().mockReturnValue(true);

    (document as unknown as { execCommand: typeof exec }).execCommand = exec;

    return exec;
  };
  /** Focuses the editing area and places the selection inside it (collapsed at `offset`, or spanning `offset`..`end` of the first text node of `selector`). */
  const selectInside = async (selector: string, offset: number, end?: number): Promise<void> => {
    content.dispatchEvent(new FocusEvent("focus"));
    const textNode = content.querySelector(selector)!.firstChild!;
    const range = document.createRange();

    range.setStart(textNode, offset);

    if (end === undefined)
      range.collapse(true);
    else
      range.setEnd(textNode, end);

    const selection = document.getSelection()!;

    selection.removeAllRanges();
    selection.addRange(range);
    document.dispatchEvent(new Event("selectionchange"));
    await fixture.whenStable();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
    content = fixture.nativeElement.querySelector(".cube-editor__content");
  });

  afterEach(() => {
    Reflect.deleteProperty(document, "execCommand");
  });

  describe("[label]", () => {
    it("by default: labels the editing area", () => {
      const label: HTMLElement = fixture.nativeElement.querySelector(".cube-editor__label");

      expect(label.textContent).toContain("Bio");
      expect(content.getAttribute("aria-labelledby")).toBe(label.id);
    });
  });

  describe("[ariaLabel]", () => {
    it("no visible label: labels the editing area", async () => {
      expect(content.hasAttribute("aria-label")).toBe(false);

      host.label.set("");
      host.ariaLabel.set("Comment body");
      await fixture.whenStable();
      expect(content.getAttribute("aria-label")).toBe("Comment body");
      expect(content.hasAttribute("aria-labelledby")).toBe(false);
    });
  });

  describe("[placeholder]", () => {
    it("empty value: shows the placeholder", () => {
      expect(content.dataset["placeholder"]).toBe("Tell us something");
      expect(hostElement().classList).toContain("cube-editor--empty");
    });
  });

  describe("[height]", () => {
    it("value set: fixes the height of the editing area", async () => {
      expect(content.style.height).toBe("");

      host.height.set("12em");
      await fixture.whenStable();
      expect(content.style.height).toBe("12em");
    });
  });

  describe("[readonly]", () => {
    it("true: locks editing", async () => {
      host.readonly.set(true);
      await fixture.whenStable();

      expect(hostElement().classList).toContain("cube-editor--readonly");
      expect(content.getAttribute("contenteditable")).toBe("false");
      expect(content.getAttribute("aria-readonly")).toBe("true");
      expect(tools().every((button) => button.disabled)).toBe(true);
      expect(controls().map((control) => control.getAttribute("tabindex"))).toEqual(["-1", "-1", "-1", "-1"]);
    });

    it("false again after a control was used: gives the tab stop back to that control", async () => {
      tools()[1].focus();
      host.readonly.set(true);
      await fixture.whenStable();

      host.readonly.set(false);
      await fixture.whenStable();

      expect(tabStops()).toEqual(["Italic"]);
    });
  });

  describe("[toolbar]", () => {
    it("mixed items: renders aria-pressed buttons, separators and the heading select, with the first control as the only tab stop", () => {
      const toolbar: HTMLElement = fixture.nativeElement.querySelector(".cube-editor__toolbar");

      expect(toolbar.getAttribute("role")).toBe("toolbar");
      expect(toolLabels()).toEqual(["Bold", "Italic", "Link"]);
      expect(tools()[0].getAttribute("aria-pressed")).toBe("false");
      expect(fixture.nativeElement.querySelectorAll(".cube-editor__separator").length).toBe(1);
      expect(fixture.nativeElement.querySelector("select.cube-editor__heading")).not.toBeNull();
      expect(controls().map((control) => control.getAttribute("tabindex"))).toEqual(["0", "-1", "-1", "-1"]);
    });

    it("changed items: renders the new set, action items without a pressed state", async () => {
      host.toolbar.set(["underline", "clearFormat"]);
      await fixture.whenStable();

      expect(toolLabels()).toEqual(["Underline", "Clear formatting"]);
      expect(fixture.nativeElement.querySelector("select.cube-editor__heading")).toBeNull();
      // Clear formatting is an action, not a toggle.
      expect(tools()[1].hasAttribute("aria-pressed")).toBe(false);
    });

    it("changed items with the tab stop still among them: keeps the tab stop on that control", async () => {
      tools()[2].focus();
      await fixture.whenStable();

      host.toolbar.set(["underline", "separator", "link", "bold"]);
      await fixture.whenStable();

      expect(tabStops()).toEqual(["Link"]);
    });

    it("changed items without the control that was the tab stop: moves the tab stop to the first control", async () => {
      tools()[2].focus();
      await fixture.whenStable();

      host.toolbar.set(["separator", "underline", "clearFormat"]);
      await fixture.whenStable();

      expect(tabStops()).toEqual(["Underline"]);
    });

    it("separators only: renders a toolbar without controls", async () => {
      host.toolbar.set(["separator"]);
      await fixture.whenStable();

      expect(controls()).toEqual([]);
      expect(fixture.nativeElement.querySelectorAll(".cube-editor__separator").length).toBe(1);
    });
  });

  describe("form control", () => {
    it("by default: exposes an editable multiline textbox", () => {
      expect(content.getAttribute("role")).toBe("textbox");
      expect(content.getAttribute("aria-multiline")).toBe("true");
      expect(content.getAttribute("contenteditable")).toBe("true");
    });

    it("value set from outside: fills the editing area with it sanitized", async () => {
      host.control.setValue('<p>Hi <b>there</b></p><script>alert(1)</script><p onclick="x()">click</p>');
      await fixture.whenStable();

      expect(content.innerHTML).toBe("<p>Hi <b>there</b></p><p>click</p>");
      expect(hostElement().classList).not.toContain("cube-editor--empty");
    });

    it("value it just emitted: keeps the DOM and with it the caret", async () => {
      type("<p>typed</p>");
      const marker = document.createElement("span");

      content.appendChild(marker);
      await fixture.whenStable();

      // A rewrite would drop the unsanitized marker we appended after the input event.
      expect(content.contains(marker)).toBe(true);
    });

    it("value set from outside after typing: rewrites the DOM", async () => {
      type("<p>typed</p>");
      await fixture.whenStable();

      host.control.setValue("<p>external</p>");
      await fixture.whenStable();
      expect(content.innerHTML).toBe("<p>external</p>");
    });

    it("value set from outside while the selection is in the editing area: skips the DOM on the next blur", async () => {
      type("<p>typed</p>");
      await selectInside("p", 0);
      host.control.setValue("<p>external</p>");
      await fixture.whenStable();
      const reads = jest.spyOn(content, "innerHTML", "get");

      content.dispatchEvent(new FocusEvent("blur"));
      await fixture.whenStable();
      expect(reads).not.toHaveBeenCalled();
    });

    it("empty list set from outside: hides the placeholder", async () => {
      host.control.setValue("<ul><li><br></li></ul>");
      await fixture.whenStable();
      expect(hostElement().classList).not.toContain("cube-editor--empty");
    });

    it("reset after typing a list: shows the placeholder again", async () => {
      type("<ul><li>x</li></ul>");
      await fixture.whenStable();

      host.control.reset();
      await fixture.whenStable();
      expect(hostElement().classList).toContain("cube-editor--empty");
    });

    it("disabled: locks editing", async () => {
      host.control.disable();
      await fixture.whenStable();

      expect(hostElement().classList).toContain("cube-editor--disabled");
      expect(content.getAttribute("contenteditable")).toBe("false");
      expect(content.getAttribute("aria-disabled")).toBe("true");
      expect(tools().every((button) => button.disabled)).toBe(true);
      expect(controls().map((control) => control.getAttribute("tabindex"))).toEqual(["-1", "-1", "-1", "-1"]);
    });
  });

  describe("value", () => {
    it("unsafe markup set directly: renders it sanitized", async () => {
      const editor = fixture.debugElement.query(By.directive(EditorComponent)).componentInstance as EditorComponent;

      editor.value.set('<p>Hi</p><img src="x" onerror="alert(1)">');
      await fixture.whenStable();
      expect(content.innerHTML).toBe("<p>Hi</p>");
    });

    it("unsafe markup set directly while the selection is in the editing area: keeps the rendered nodes on the next blur", async () => {
      const editor = fixture.debugElement.query(By.directive(EditorComponent)).componentInstance as EditorComponent;

      type("<p>typed</p>");
      await selectInside("p", 0);
      editor.value.set('<p onclick="x()">external</p>');
      await fixture.whenStable();
      const rendered = content.firstChild;

      content.dispatchEvent(new FocusEvent("blur"));
      await fixture.whenStable();
      expect(content.firstChild).toBe(rendered);
    });
  });

  describe("input", () => {
    it("unsafe markup: writes sanitized HTML to the dirty control and emits (textChange) with the plain text", () => {
      type('<p>Hello <i onclick="x()">world</i></p><img src="x" onerror="alert(1)">');

      expect(host.control.value).toBe("<p>Hello <i>world</i></p>");
      expect(host.control.dirty).toBe(true);
      expect(host.lastChange).toEqual({ htmlValue: "<p>Hello <i>world</i></p>", textValue: "Hello world" });
    });

    it("markup the engine inserted by itself, as a drop does: sanitizes the editing area too and keeps the caret behind it", () => {
      content.innerHTML = '<p>Hi <img src="x.png"><span style="color: red">there</span> you</p>';

      const range = document.createRange();

      range.setStartAfter(content.querySelector("span")!);
      range.collapse(true);
      document.getSelection()!.removeAllRanges();
      document.getSelection()!.addRange(range);

      content.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertFromDrop" }));

      const caret = document.getSelection()!;

      expect(content.innerHTML).toBe("<p>Hi <span>there</span> you</p>");
      expect(host.control.value).toBe("<p>Hi <span>there</span> you</p>");
      expect(caret.isCollapsed).toBe(true);
      expect(caret.anchorNode?.nodeValue).toBe(" you");
      expect(caret.anchorOffset).toBe(0);
    });

    it("markup the engine inserted, with the caret in a part that is dropped: moves the caret to the end", () => {
      content.innerHTML = "<p>Hi</p><template>gone</template>";

      const range = document.createRange();

      range.setStart(content.querySelector("template")!, 0);
      range.collapse(true);
      document.getSelection()!.removeAllRanges();
      document.getSelection()!.addRange(range);

      content.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertFromPaste" }));

      const caret = document.getSelection()!;

      expect(content.innerHTML).toBe("<p>Hi</p>");
      expect(caret.isCollapsed).toBe(true);
      expect(caret.anchorNode).toBe(content);
      expect(caret.anchorOffset).toBe(1);
    });

    it("markup the engine inserted while the selection is elsewhere: sanitizes the editing area without touching the selection", () => {
      content.innerHTML = '<p>Hi <img src="x.png"></p>';
      document.getSelection()!.removeAllRanges();

      content.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertFromDrop" }));

      expect(content.innerHTML).toBe("<p>Hi </p>");
      expect(document.getSelection()!.rangeCount).toBe(0);
    });

    it("clean markup the engine inserted: keeps the rendered nodes", () => {
      content.innerHTML = "<p>Hi <b>there</b></p>";

      const paragraph = content.firstChild;

      content.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertFromPaste" }));

      expect(content.firstChild).toBe(paragraph);
    });

    it("unsafe markup that was typed: leaves the editing area to the next write of the value", () => {
      content.innerHTML = '<p>Hi <img src="x.png"></p>';

      content.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "insertText" }));

      expect(content.querySelector("img")).not.toBeNull();
      expect(host.control.value).toBe("<p>Hi </p>");
    });

    it("blank markup: counts as an empty value", () => {
      type("<p>x</p>");
      expect(host.control.valid).toBe(true);

      type("<p><br></p>");
      expect(host.control.value).toBe("");
      expect(host.control.valid).toBe(false);
      expect(hostElement().classList).toContain("cube-editor--empty");
    });

    it("empty bullet list: hides the placeholder", async () => {
      expect(hostElement().classList).toContain("cube-editor--empty");

      // An empty bullet list has no text, but it is visible content: no placeholder on top of it.
      type("<ul><li><br></li></ul>");
      content.dispatchEvent(new FocusEvent("blur"));
      await fixture.whenStable();
      expect(hostElement().classList).not.toContain("cube-editor--empty");
    });

    it("blank markup after a list: shows the placeholder again", async () => {
      type("<ul><li><br></li></ul>");
      content.dispatchEvent(new FocusEvent("blur"));
      await fixture.whenStable();

      type("<p><br></p>");
      await fixture.whenStable();
      expect(hostElement().classList).toContain("cube-editor--empty");
    });

    it("unsafe URL in the link popover: refuses to apply it", async () => {
      tools()[2].click();
      await fixture.whenStable();

      const input: HTMLInputElement = fixture.nativeElement.querySelector(".cube-editor__link-input");

      input.value = "javascript:alert(1)";
      input.dispatchEvent(new Event("input"));
      await fixture.whenStable();

      expect(input.getAttribute("aria-invalid")).toBe("true");
      const apply: HTMLButtonElement = fixture.nativeElement.querySelector(".cube-editor__link .cube-editor__tool");

      expect(apply.disabled).toBe(true);
    });
  });

  describe("click", () => {
    it("on a toolbar button: runs its native command and makes the button the tab stop", async () => {
      const exec = mockExec();

      tools()[1].click();
      await fixture.whenStable();

      expect(exec).toHaveBeenCalledWith("italic", false, undefined);
      expect(tabStops()).toEqual(["Italic"]);
    });

    it("on the link tool, then [disabled] set: closes the popover", async () => {
      tools()[2].click();
      await fixture.whenStable();

      host.disabled.set(true);
      await fixture.whenStable();

      expect(fixture.nativeElement.querySelector(".cube-editor__link-input")).toBeNull();
    });

    it("on the link tool: opens the inline popover", async () => {
      tools()[2].click();
      await fixture.whenStable();

      const input: HTMLInputElement = fixture.nativeElement.querySelector(".cube-editor__link-input");

      expect(input).not.toBeNull();
    });

    it("on the link tool with the caret in a link: pre-fills its URL", async () => {
      host.control.setValue('<p><a href="https://old.example">old</a></p>');
      await fixture.whenStable();
      await selectInside("a", 1);

      tools()[2].click();
      await fixture.whenStable();
      const input: HTMLInputElement = fixture.nativeElement.querySelector(".cube-editor__link-input");

      expect(input.value).toBe("https://old.example");
    });

    it("on the apply button with a cleared URL: removes the link", async () => {
      const exec = mockExec();

      host.control.setValue('<p><a href="https://old.example">old</a></p>');
      await fixture.whenStable();
      await selectInside("a", 1);

      tools()[2].click();
      await fixture.whenStable();
      const input: HTMLInputElement = fixture.nativeElement.querySelector(".cube-editor__link-input");

      input.value = "";
      input.dispatchEvent(new Event("input"));
      fixture.nativeElement.querySelector(".cube-editor__link .cube-editor__tool").click();
      await fixture.whenStable();

      expect(exec).toHaveBeenCalledWith("unlink", false, undefined);
      // The native command only unlinks what is selected, and the caret alone selects nothing.
      expect(document.getSelection()?.toString()).toBe("old");
    });
  });

  describe("change", () => {
    it("on the heading select: formats the block", () => {
      const exec = mockExec();
      const select: HTMLSelectElement = fixture.nativeElement.querySelector("select.cube-editor__heading");

      select.value = "h2";
      select.dispatchEvent(new Event("change"));
      expect(exec).toHaveBeenCalledWith("formatBlock", false, "<h2>");
    });
  });

  describe("keydown", () => {
    it("shortcut: runs the native command", () => {
      const exec = mockExec();

      content.dispatchEvent(new KeyboardEvent("keydown", { key: "i", ctrlKey: true, bubbles: true, cancelable: true }));
      expect(exec).toHaveBeenCalledWith("italic", false, undefined);
    });

    it("Enter in the link popover without a selection: commits the URL as a new link", async () => {
      const exec = mockExec();

      tools()[2].click();
      await fixture.whenStable();

      const input: HTMLInputElement = fixture.nativeElement.querySelector(".cube-editor__link-input");

      input.value = "https://cube.example";
      input.dispatchEvent(new Event("input"));
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
      await fixture.whenStable();

      expect(exec).toHaveBeenCalledWith("insertHTML", false, '<a href="https://cube.example">https://cube.example</a>');
      expect(fixture.nativeElement.querySelector(".cube-editor__link")).toBeNull();
    });

    it("Enter in the link popover with the caret in a link: changes that link instead of inserting one inside it", async () => {
      const exec = mockExec();

      host.control.setValue('<p><a href="https://old.example">old</a></p>');
      await fixture.whenStable();
      await selectInside("a", 1);

      tools()[2].click();
      await fixture.whenStable();
      const input: HTMLInputElement = fixture.nativeElement.querySelector(".cube-editor__link-input");

      input.value = "https://new.example";
      input.dispatchEvent(new Event("input"));
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
      await fixture.whenStable();

      expect(exec).toHaveBeenCalledWith("createLink", false, "https://new.example");
      expect(exec).not.toHaveBeenCalledWith("insertHTML", false, expect.anything());
      expect(document.getSelection()?.toString()).toBe("old");
    });

    it("Enter in the link popover with a selection: wraps the restored selection in a link", async () => {
      const exec = mockExec();

      host.control.setValue("<p>Visit the docs</p>");
      await fixture.whenStable();
      await selectInside("p", 10, 14);

      tools()[2].click();
      await fixture.whenStable();
      const input: HTMLInputElement = fixture.nativeElement.querySelector(".cube-editor__link-input");

      input.value = "https://docs.example";
      input.dispatchEvent(new Event("input"));
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
      await fixture.whenStable();

      expect(exec).toHaveBeenCalledWith("createLink", false, "https://docs.example");
      expect(document.getSelection()?.toString()).toBe("docs");
      expect(fixture.nativeElement.querySelector(".cube-editor__link")).toBeNull();
    });

    it("Enter on a URL with markup in the link popover: escapes it", async () => {
      const exec = mockExec();

      tools()[2].click();
      await fixture.whenStable();

      const input: HTMLInputElement = fixture.nativeElement.querySelector(".cube-editor__link-input");

      input.value = 'https://cube.example/"><img src=x onerror=alert(1)>';
      input.dispatchEvent(new Event("input"));
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
      await fixture.whenStable();

      const escaped = "https://cube.example/&quot;&gt;&lt;img src=x onerror=alert(1)&gt;";

      expect(exec).toHaveBeenCalledWith("insertHTML", false, `<a href="${escaped}">${escaped}</a>`);
    });

    it("Enter on an unsafe URL in the link popover: keeps it open without inserting anything", async () => {
      const exec = mockExec();

      tools()[2].click();
      await fixture.whenStable();

      const input: HTMLInputElement = fixture.nativeElement.querySelector(".cube-editor__link-input");

      input.value = "javascript:alert(1)";
      input.dispatchEvent(new Event("input"));
      await fixture.whenStable();

      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
      await fixture.whenStable();

      expect(exec).not.toHaveBeenCalledWith("insertHTML", false, expect.anything());
      expect(exec).not.toHaveBeenCalledWith("createLink", false, expect.anything());
      expect(fixture.nativeElement.querySelector(".cube-editor__link")).not.toBeNull();
    });
  });

  describe("toolbar keydown", () => {
    it("ArrowRight on a button: moves the focus to the next control and makes it the only tab stop", async () => {
      tools()[0].focus();

      const event = press(tools()[0], "ArrowRight");

      await fixture.whenStable();

      expect(event.defaultPrevented).toBe(true);
      expect(focusedLabel()).toBe("Italic");
      expect(tabStops()).toEqual(["Italic"]);
    });

    it("ArrowRight on the button in front of a separator: moves the focus to the control behind it", () => {
      tools()[1].focus();
      press(tools()[1], "ArrowRight");

      expect(document.activeElement).toBe(heading());
    });

    it("ArrowRight on the last control: wraps around to the first", () => {
      tools()[2].focus();
      press(tools()[2], "ArrowRight");

      expect(focusedLabel()).toBe("Bold");
    });

    it("ArrowLeft on a button: moves the focus to the previous control and makes it the only tab stop", async () => {
      tools()[2].focus();

      const event = press(tools()[2], "ArrowLeft");

      await fixture.whenStable();

      expect(event.defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(heading());
      expect(tabStops()).toEqual(["Block format"]);
    });

    it("ArrowLeft on the first control: wraps around to the last", () => {
      tools()[0].focus();
      press(tools()[0], "ArrowLeft");

      expect(focusedLabel()).toBe("Link");
    });

    it("Home on a control in the middle: moves the focus to the first control", () => {
      tools()[1].focus();

      const event = press(tools()[1], "Home");

      expect(event.defaultPrevented).toBe(true);
      expect(focusedLabel()).toBe("Bold");
    });

    it("End on a control in the middle: moves the focus to the last control", () => {
      tools()[1].focus();

      const event = press(tools()[1], "End");

      expect(event.defaultPrevented).toBe(true);
      expect(focusedLabel()).toBe("Link");
    });

    it.each([
      ["ArrowLeft", "Italic"],
      ["ArrowRight", "Link"],
      ["Home", "Bold"],
      ["End", "Link"],
    ])("%s on the select: moves the focus to %s and keeps the key from changing the value", (key, label) => {
      heading().focus();

      const event = press(heading(), key);

      expect(event.defaultPrevented).toBe(true);
      expect(focusedLabel()).toBe(label);
    });

    it.each(["ArrowUp", "ArrowDown"])("%s on the select: leaves the key to the select", (key) => {
      heading().focus();

      const event = press(heading(), key);

      expect(event.defaultPrevented).toBe(false);
      expect(document.activeElement).toBe(heading());
    });

    it("ArrowRight on the button in front of a disabled control: skips the disabled one", () => {
      tools()[1].disabled = true;
      tools()[0].focus();
      press(tools()[0], "ArrowRight");

      expect(document.activeElement).toBe(heading());
    });

    it.each(["altKey", "ctrlKey", "metaKey", "shiftKey"])("ArrowRight with %s: leaves the key to the browser", (modifier) => {
      tools()[0].focus();

      const event = press(tools()[0], "ArrowRight", { [modifier]: true });

      expect(event.defaultPrevented).toBe(false);
      expect(focusedLabel()).toBe("Bold");
    });

    it("Enter on a button: leaves the key to the button", () => {
      tools()[0].focus();

      const event = press(tools()[0], "Enter");

      expect(event.defaultPrevented).toBe(false);
      expect(focusedLabel()).toBe("Bold");
    });

    it("ArrowLeft in the link popover: leaves the key to the URL input", async () => {
      tools()[2].click();
      await fixture.whenStable();

      const input: HTMLInputElement = fixture.nativeElement.querySelector(".cube-editor__link-input");

      input.focus();

      const event = press(input, "ArrowLeft");

      expect(event.defaultPrevented).toBe(false);
      expect(document.activeElement).toBe(input);
    });
  });

  describe("mousedown", () => {
    it("on a toolbar button: is cancelled, so the button takes neither the focus nor the selection of the editing area", () => {
      const event = new MouseEvent("mousedown", { bubbles: true, cancelable: true });

      tools()[1].dispatchEvent(event);

      expect(event.defaultPrevented).toBe(true);
    });
  });

  describe("paste", () => {
    it("HTML: inserts it sanitized", () => {
      const exec = mockExec();
      const paste = new Event("paste", { bubbles: true, cancelable: true });

      Object.defineProperty(paste, "clipboardData", {
        value: { getData: (mimeType: string): string => (mimeType === "text/html" ? '<p onclick="x()">Hi <script>alert(1)</script><b>there</b></p>' : "") },
      });

      content.dispatchEvent(paste);

      expect(paste.defaultPrevented).toBe(true);
      expect(exec).toHaveBeenCalledWith("insertHTML", false, "<p>Hi <b>there</b></p>");
    });

    it("plain text: leaves it to the browser", () => {
      const exec = mockExec();
      const paste = new Event("paste", { bubbles: true, cancelable: true });

      Object.defineProperty(paste, "clipboardData", { value: { getData: (): string => "" } });

      content.dispatchEvent(paste);

      expect(paste.defaultPrevented).toBe(false);
      expect(exec).not.toHaveBeenCalled();
    });
  });

  describe("selectionchange", () => {
    it("inside bold text: highlights the bold tool only and emits (selectionChange) with its text and range", async () => {
      host.control.setValue("<p><b>bold text</b></p>");
      await fixture.whenStable();

      await selectInside("b", 1, 5);

      expect(tools()[0].getAttribute("aria-pressed")).toBe("true");
      expect(tools()[0].classList).toContain("cube-editor__tool--active");
      expect(tools()[1].getAttribute("aria-pressed")).toBe("false");
      expect(host.selections.at(-1)?.text).toBe("old ");
      expect(host.selections.at(-1)?.range?.collapsed).toBe(false);
    });
  });

  describe("focus", () => {
    it("on a toolbar control: makes it the only tab stop", async () => {
      heading().focus();
      await fixture.whenStable();

      expect(tabStops()).toEqual(["Block format"]);
    });

    it("by default: marks the host focused", async () => {
      expect(hostElement().classList).not.toContain("cube-editor--focused");

      content.dispatchEvent(new FocusEvent("focus"));
      await fixture.whenStable();
      expect(hostElement().classList).toContain("cube-editor--focused");
    });
  });

  describe("blur", () => {
    it("by default: removes the focused state", async () => {
      content.dispatchEvent(new FocusEvent("focus"));
      await fixture.whenStable();

      content.dispatchEvent(new FocusEvent("blur"));
      await fixture.whenStable();
      expect(hostElement().classList).not.toContain("cube-editor--focused");
    });

    it("with an active format: resets the toolbar state and emits an empty (selectionChange)", async () => {
      host.control.setValue("<h2><b>bold heading</b></h2>");
      await fixture.whenStable();
      await selectInside("b", 1);
      const select: HTMLSelectElement = fixture.nativeElement.querySelector("select.cube-editor__heading");

      expect(tools()[0].getAttribute("aria-pressed")).toBe("true");
      expect(select.value).toBe("h2");

      content.dispatchEvent(new FocusEvent("blur"));
      await fixture.whenStable();

      expect(tools()[0].getAttribute("aria-pressed")).toBe("false");
      expect(select.value).toBe("p");
      expect(host.selections.at(-1)).toEqual({ range: null, text: "" });
    });
  });

  describe("focusout", () => {
    it("leaving the component: marks the required control touched and invalid", async () => {
      expect(hostElement().classList).not.toContain("cube-editor--invalid");

      content.dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: null }));
      await fixture.whenStable();

      expect(host.control.touched).toBe(true);
      expect(hostElement().classList).toContain("cube-editor--invalid");
      expect(content.getAttribute("aria-invalid")).toBe("true");
    });

    it("moving inside the link popover: keeps it open", async () => {
      tools()[2].click();
      await fixture.whenStable();
      const input: HTMLInputElement = fixture.nativeElement.querySelector(".cube-editor__link-input");
      const apply: HTMLButtonElement = fixture.nativeElement.querySelector(".cube-editor__link .cube-editor__tool");

      input.dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: apply }));
      await fixture.whenStable();
      expect(fixture.nativeElement.querySelector(".cube-editor__link")).not.toBeNull();
    });

    it("leaving the link popover: closes it", async () => {
      tools()[2].click();
      await fixture.whenStable();
      const apply: HTMLButtonElement = fixture.nativeElement.querySelector(".cube-editor__link .cube-editor__tool");

      apply.dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: document.body }));
      await fixture.whenStable();
      expect(fixture.nativeElement.querySelector(".cube-editor__link")).toBeNull();
    });
  });

  describe("pointerdown", () => {
    beforeEach(async () => {
      tools()[2].click();
      await fixture.whenStable();
    });

    it("inside the component: keeps the link popover open", async () => {
      expect(fixture.nativeElement.querySelector(".cube-editor__link")).not.toBeNull();

      // Presses inside the component (e.g. re-selecting text) keep it open.
      content.dispatchEvent(new Event("pointerdown", { bubbles: true }));
      await fixture.whenStable();
      expect(fixture.nativeElement.querySelector(".cube-editor__link")).not.toBeNull();
    });

    it("outside the component: closes the link popover", async () => {
      document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
      await fixture.whenStable();
      expect(fixture.nativeElement.querySelector(".cube-editor__link")).toBeNull();
    });
  });
});
