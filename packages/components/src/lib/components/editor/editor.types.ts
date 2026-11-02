import { CubeIconName } from "../../helpers/icons";

/** Toolbar entries. `separator` renders a divider, `heading` the block format select, everything else a toggle button. */
export type EditorToolbarItem =
  | "bold"
  | "italic"
  | "underline"
  | "strike"
  | "heading"
  | "orderedList"
  | "bulletList"
  | "link"
  | "alignLeft"
  | "alignCenter"
  | "alignRight"
  | "clearFormat"
  | "separator";

export type EditorToolbarButton = Exclude<EditorToolbarItem, "separator" | "heading">;

export type EditorBlockFormat = "p" | "h1" | "h2" | "h3";

/** Emitted on every content change. */
export interface EditorTextChangeEvent {
  /** Sanitized HTML. */
  htmlValue: string;
  /** Plain text without markup. */
  textValue: string;
}

/** Emitted when the selection inside the editing area changes. */
export interface EditorSelectionChangeEvent {
  /** Current selection range inside the editor; `null` once the selection left the editor. */
  range: Range | null;
  /** Selected plain text ("" for a collapsed selection). */
  text: string;
}

export interface EditorTool {
  icon: CubeIconName;
  label: string;
}

/** Native editing commands. Kept as a closed union so the execCommand wrapper can be swapped for another engine later. */
export type EditorCommand =
  | "bold"
  | "italic"
  | "underline"
  | "strikeThrough"
  | "insertOrderedList"
  | "insertUnorderedList"
  | "justifyLeft"
  | "justifyCenter"
  | "justifyRight"
  | "removeFormat"
  | "unlink"
  | "createLink"
  | "insertHTML"
  | "formatBlock"
  | "styleWithCSS"
  | "defaultParagraphSeparator";
