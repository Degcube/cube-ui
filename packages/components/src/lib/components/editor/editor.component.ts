import { DOCUMENT } from "@angular/common";
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  ViewEncapsulation,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from "@angular/core";
import { FormControlBase } from "../../base/form-control.base";
import { IconComponent } from "../icon/icon.component";
import { escapeHtml } from "./editor.helpers";
import {
  EditorBlockFormat,
  EditorCommand,
  EditorSelectionChangeEvent,
  EditorTextChangeEvent,
  EditorTool,
  EditorToolbarButton,
  EditorToolbarItem,
} from "./editor.types";
import { isBlankHtml, isSafeUrl, sanitizeHtml } from "./html-sanitizer";

export const DEFAULT_EDITOR_TOOLBAR: readonly EditorToolbarItem[] = [
  "heading",
  "separator",
  "bold",
  "italic",
  "underline",
  "strike",
  "separator",
  "bulletList",
  "orderedList",
  "separator",
  "link",
  "separator",
  "alignLeft",
  "alignCenter",
  "alignRight",
  "separator",
  "clearFormat",
];

const TOOLS: Readonly<Record<EditorToolbarButton, EditorTool>> = {
  bold: { icon: "bold", label: "Bold" },
  italic: { icon: "italic", label: "Italic" },
  underline: { icon: "underline", label: "Underline" },
  strike: { icon: "strikethrough", label: "Strikethrough" },
  orderedList: { icon: "list-ordered", label: "Numbered list" },
  bulletList: { icon: "list", label: "Bullet list" },
  link: { icon: "link", label: "Link" },
  alignLeft: { icon: "align-left", label: "Align left" },
  alignCenter: { icon: "align-center", label: "Align center" },
  alignRight: { icon: "align-right", label: "Align right" },
  clearFormat: { icon: "remove-format", label: "Clear formatting" },
};

const TOGGLE_COMMANDS: Readonly<Record<Exclude<EditorToolbarButton, "link" | "clearFormat">, EditorCommand>> = {
  bold: "bold",
  italic: "italic",
  underline: "underline",
  strike: "strikeThrough",
  orderedList: "insertOrderedList",
  bulletList: "insertUnorderedList",
  alignLeft: "justifyLeft",
  alignCenter: "justifyCenter",
  alignRight: "justifyRight",
};

const SHORTCUTS: Readonly<Record<string, EditorToolbarButton>> = { b: "bold", i: "italic", u: "underline" };
const BLOCK_FORMATS: readonly EditorBlockFormat[] = ["p", "h1", "h2", "h3"];

let nextId = 0;

@Component({
  selector: "cube-editor",
  imports: [IconComponent],
  templateUrl: "./editor.component.html",
  styleUrl: "./editor.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: "cube-editor",
    "[class.cube-editor--disabled]": "isDisabled()",
    "[class.cube-editor--readonly]": "readonly()",
    "[class.cube-editor--invalid]": "isInvalid",
    "[class.cube-editor--block]": "block()",
    "[class.cube-editor--empty]": "isEmpty()",
    "[class.cube-editor--focused]": "focused()",
    "(focusout)": "onFocusOut($event)",
  },
})
export class EditorComponent extends FormControlBase<string> {
  private readonly _injector = inject(Injector);
  private readonly _document = inject(DOCUMENT);

  /** Text above the editing area, linked through `aria-labelledby`. Leave it empty for no label and set `ariaLabel` instead. */
  public readonly label = input<string>("");
  /** Hint in the empty, unfocused editing area, also exposed as `aria-placeholder`. */
  public readonly placeholder = input<string>("");
  /** Turns off editing and the toolbar. The content stays focusable and the form value stays as it is. */
  public readonly readonly = input<boolean>(false);
  /** Renders the host as a full-width block instead of `inline-flex`, overriding a smaller `--cube-editor-width`. */
  public readonly block = input<boolean>(false);
  /** CSS height of the editing area, e.g. "12em" or "300px". Empty grows with the content. */
  public readonly height = input<string>("");
  /**
   * Toolbar entries from left to right: format buttons, `heading` for the block format select, `separator` for a divider.
   * Ctrl or Meta with B, I or U keeps working when its button is left out.
   */
  public readonly toolbar = input<readonly EditorToolbarItem[]>(DEFAULT_EDITOR_TOOLBAR);
  /** Accessible label for the editing area, only read while `label` is empty. */
  public readonly ariaLabel = input<string>("");

  /** Fires with `htmlValue` (sanitized) and `textValue` (plain text) after typing, a toolbar action, a link change or a paste, not on a write from the form. */
  public readonly textChange = output<EditorTextChangeEvent>();
  /**
   * Fires with the `Range` and the selected text while the editing area has focus: when the selection moves, on focus and after edits.
   * On blur it fires once with `range: null` and empty `text`.
   */
  public readonly selectionChange = output<EditorSelectionChangeEvent>();

  protected readonly id = `cube-editor-${nextId++}`;
  protected readonly tools = TOOLS;
  protected readonly blockFormats = BLOCK_FORMATS;
  protected readonly focused = signal<boolean>(false);
  /** Placeholder visibility: no text in the model and no block structure (lists, headings ...) in the DOM. */
  protected readonly isEmpty = computed(() => isBlankHtml(this.value()) && !this._domHasStructure());
  /** True when neither the inputs nor the form control block editing. */
  protected readonly isEditable = computed(() => !this.readonly() && !this.isDisabled());
  protected readonly activeTools = signal<ReadonlySet<EditorToolbarButton>>(new Set());
  protected readonly blockFormat = signal<EditorBlockFormat>("p");
  protected readonly linkOpen = signal<boolean>(false);
  protected readonly linkUrl = signal<string>("");
  protected readonly linkInvalid = computed(() => this.linkUrl().trim() !== "" && !isSafeUrl(this.linkUrl()));

  private readonly _content = viewChild<ElementRef<HTMLDivElement>>("content");
  private readonly _domHasStructure = signal<boolean>(false);
  private readonly _linkInput = viewChild<ElementRef<HTMLInputElement>>("linkInput");
  private readonly _linkDialog = viewChild<ElementRef<HTMLElement>>("linkDialog");
  /** Last HTML this component emitted; incoming values equal to it must not touch the DOM (the caret would reset). */
  private _lastEmittedHtml: string | null = null;
  private _savedRange: Range | null = null;
  /** True while the last emitted selectionChange carried a range inside the editor. */
  private _hasSelection = false;
  private _detachLinkListeners: (() => void) | null = null;

  constructor() {
    super("");

    // Push external values into the contenteditable, but only when they actually differ from what is rendered.
    effect(() => {
      const element = this._content()?.nativeElement;
      const html = this.value();

      if (!element || html === this._lastEmittedHtml || element.innerHTML === html)
        return;

      // The signal is public, so this value did not necessarily pass writeValue.
      element.innerHTML = sanitizeHtml(html);
      this._syncStructure();
      untracked(() => this._updateToolbarState());
    });

    const onSelectionChange = (): void => this._updateToolbarState();

    this._document.addEventListener("selectionchange", onSelectionChange);
    this.destroyRef.onDestroy(() => {
      this._document.removeEventListener("selectionchange", onSelectionChange);
      this._detachLinkListeners?.();
    });
  }

  public override writeValue(value: string | null | undefined): void {
    this._lastEmittedHtml = null;
    super.writeValue(value ? sanitizeHtml(value) : "");
  }

  public focus(): void {
    this._content()?.nativeElement.focus();
  }

  protected isButton(item: EditorToolbarItem): item is EditorToolbarButton {
    return item !== "separator" && item !== "heading";
  }

  protected isActive(tool: EditorToolbarButton): boolean {
    return this.activeTools().has(tool);
  }

  protected onInput(): void {
    this._syncStructure();
    this._syncFromDom();
    this._updateToolbarState();
  }

  protected onFocus(): void {
    this.focused.set(true);
    // Chrome defaults: inline styles instead of tags and <div> line breaks. Ask for tags and <p> so the output stays sanitizable.
    this._exec("styleWithCSS", "false");
    this._exec("defaultParagraphSeparator", "p");
    this._updateToolbarState();
  }

  protected onBlur(): void {
    this.focused.set(false);
    // The selection no longer belongs to the editor: a toolbar that still shows "bold" for it would be misleading.
    this._resetToolbarState();
  }

  protected onFocusOut(event: FocusEvent): void {
    if (this.markTouchedOnLeave(event))
      this.closeLink();
  }

  /** Closes the link popover when focus moves out of it (Tab past its last button, click elsewhere). */
  protected onLinkFocusOut(event: FocusEvent): void {
    const dialog = this._linkDialog()?.nativeElement;

    if (dialog && event.relatedTarget instanceof Node && dialog.contains(event.relatedTarget))
      return;

    this.closeLink();
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (!this.isEditable() || !(event.ctrlKey || event.metaKey) || event.altKey)
      return;

    const tool = SHORTCUTS[event.key.toLowerCase()];

    if (!tool)
      return;

    event.preventDefault();
    this.runTool(tool);
  }

  protected onPaste(event: ClipboardEvent): void {
    if (!this.isEditable())
      return;

    const html = event.clipboardData?.getData("text/html");

    if (!html)
      return;

    // Rich clipboard content goes through the sanitizer instead of landing verbatim in the DOM.
    event.preventDefault();
    this._exec("insertHTML", sanitizeHtml(html));
    this.onInput();
  }

  /** Runs a toolbar button: toggles a format, opens the link popover or clears formatting. */
  protected runTool(tool: EditorToolbarButton): void {
    if (!this.isEditable())
      return;

    if (tool === "link") {
      this.toggleLink();

      return;
    }

    this.focus();

    if (tool === "clearFormat") {
      this._exec("removeFormat");
      this._exec("unlink");
      this._exec("formatBlock", "<p>");
    } else {
      this._exec(TOGGLE_COMMANDS[tool]);
    }

    this.onInput();
  }

  protected onBlockFormatChange(event: Event): void {
    const format = (event.target as HTMLSelectElement).value;

    if (!this.isEditable() || !this._isBlockFormat(format))
      return;

    this.focus();
    this._exec("formatBlock", `<${format}>`);
    this.blockFormat.set(format);
    this.onInput();
  }

  protected toggleLink(): void {
    if (this.linkOpen()) {
      this.closeLink();

      return;
    }

    if (!this.isEditable())
      return;

    const selection = this._document.getSelection();
    const range = selection && selection.rangeCount > 0 ? selection.getRangeAt(0) : null;

    this._savedRange = range && this._containsNode(range.commonAncestorContainer) ? range.cloneRange() : null;
    this.linkUrl.set(this._closestAnchor()?.getAttribute("href") ?? "");
    this.linkOpen.set(true);
    this._attachLinkListeners();
    // The popover is rendered by the next change detection pass (zoneless), so the input only exists after that render.
    afterNextRender(() => this._linkInput()?.nativeElement.select(), { injector: this._injector });
  }

  protected override onDisabled(): void {
    this.closeLink();
  }

  protected closeLink(): void {
    if (!this.linkOpen())
      return;

    this.linkOpen.set(false);
    this._savedRange = null;
    this._detachLinkListeners?.();
    this._detachLinkListeners = null;
  }

  protected onLinkInput(event: Event): void {
    this.linkUrl.set((event.target as HTMLInputElement).value);
  }

  protected onLinkKeydown(event: KeyboardEvent): void {
    if (event.key === "Enter") {
      event.preventDefault();
      this.applyLink();
    } else if (event.key === "Escape") {
      event.preventDefault();
      this.closeLink();
      this.focus();
    }
  }

  /** Applies the popover URL to the saved selection; an empty URL removes the link. */
  protected applyLink(): void {
    const url = this.linkUrl().trim();

    if (this.linkInvalid())
      return;

    const range = this._savedRange;

    this.closeLink();
    this.focus();
    const selection = this._document.getSelection();

    if (selection && range) {
      selection.removeAllRanges();
      selection.addRange(range);
    }

    if (!url) {
      this._exec("unlink");
    } else if (!range || range.collapsed) {
      this._exec("insertHTML", `<a href="${escapeHtml(url)}">${escapeHtml(url)}</a>`);
    } else {
      this._exec("createLink", url);
    }

    this.onInput();
  }

  /** Single entry point for the native editing engine, so it can be replaced without touching the toolbar logic. */
  private _exec(command: EditorCommand, value?: string): void {
    const doc = this._document;

    if (typeof doc.execCommand !== "function")
      return;

    try {
      doc.execCommand(command, false, value);
    } catch {
      // Some engines throw for unsupported commands; the content simply stays as it is.
    }
  }

  private _syncStructure(): void {
    this._domHasStructure.set(!!this._content()?.nativeElement.querySelector("li, h1, h2, h3, blockquote, pre, img, hr"));
  }

  /** Reads the contenteditable, sanitizes it and propagates it to the form. */
  private _syncFromDom(): void {
    const element = this._content()?.nativeElement;

    if (!element)
      return;

    const raw = element.innerHTML;
    const html = isBlankHtml(raw) ? "" : sanitizeHtml(raw);

    this._lastEmittedHtml = html;
    this.updateValue(html);
    this.textChange.emit({ htmlValue: html, textValue: element.textContent ?? "" });
  }

  /** A pointer press outside the component dismisses the link popover (presses inside keep the editing selection intact). */
  private _attachLinkListeners(): void {
    if (this._detachLinkListeners)
      return;

    const onPointerDown = (event: Event): void => {
      if (!(event.target instanceof Node) || !this.hostElement.contains(event.target))
        this.closeLink();
    };

    this._document.addEventListener("pointerdown", onPointerDown);
    this._detachLinkListeners = (): void => this._document.removeEventListener("pointerdown", onPointerDown);
  }

  /** Clears the toolbar highlights and reports the end of the selection. */
  private _resetToolbarState(): void {
    if (this.activeTools().size > 0)
      this.activeTools.set(new Set());

    this.blockFormat.set("p");

    if (this._hasSelection) {
      this._hasSelection = false;
      this.selectionChange.emit({ range: null, text: "" });
    }
  }

  /** Derives active formats from the selection's ancestors, complemented by queryCommandState where available. */
  private _updateToolbarState(): void {
    const selection = this._document.getSelection();
    const root = this._content()?.nativeElement;
    const anchor = selection?.anchorNode ?? null;

    if (!selection || !root || !anchor || !root.contains(anchor) || !this.focused())
      return;

    this._hasSelection = true;
    this.selectionChange.emit({ range: selection.getRangeAt(0), text: selection.toString() });

    const active = new Set<EditorToolbarButton>();
    let block: EditorBlockFormat = "p";
    let align: string | null = null;

    for (let node: Node | null = anchor; node && node !== root; node = node.parentNode) {
      if (!(node instanceof Element))
        continue;

      const tag = node.tagName.toLowerCase();

      switch (tag) {
        case "b":
        case "strong":
          active.add("bold");
          break;
        case "i":
        case "em":
          active.add("italic");
          break;
        case "u":
          active.add("underline");
          break;
        case "s":
        case "strike":
        case "del":
          active.add("strike");
          break;
        case "ol":
          active.add("orderedList");
          break;
        case "ul":
          active.add("bulletList");
          break;
        case "a":
          active.add("link");
          break;
        default:
          if (this._isBlockFormat(tag))
            block = tag;
      }

      if (align === null && node instanceof HTMLElement) {
        align = node.style.textAlign || node.getAttribute("align") || null;
      }
    }

    if (typeof this._document.queryCommandState === "function") {
      for (const tool of ["bold", "italic", "underline", "strike"] as const) {
        try {
          if (this._document.queryCommandState(TOGGLE_COMMANDS[tool]))
            active.add(tool);
        } catch {
          // Some engines throw for unsupported commands; the ancestor scan above already covers them.
        }
      }
    }

    if (align === "center")
      active.add("alignCenter");
    else if (align === "right")
      active.add("alignRight");
    else if (align === "left")
      active.add("alignLeft");

    this.activeTools.set(active);
    this.blockFormat.set(block);
  }

  private _closestAnchor(): HTMLAnchorElement | null {
    const anchor = this._document.getSelection()?.anchorNode ?? null;

    if (!anchor || !this._containsNode(anchor))
      return null;

    const element = anchor instanceof Element ? anchor : anchor.parentElement;

    return element?.closest("a") ?? null;
  }

  private _containsNode(node: Node | null): boolean {
    const root = this._content()?.nativeElement;

    return !!root && !!node && root.contains(node);
  }

  private _isBlockFormat(value: string): value is EditorBlockFormat {
    return (BLOCK_FORMATS as readonly string[]).includes(value);
  }
}
