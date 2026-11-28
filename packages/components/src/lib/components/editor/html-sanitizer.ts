/**
 * Small allowlist HTML sanitizer for editor content.
 *
 * Keeps the formatting tags the editor produces, drops everything else: unknown inline tags are unwrapped (their text is
 * kept), unknown blocks leave their content behind as paragraphs, one per table row with a space between its cells,
 * dangerous containers (script, style, iframe ...) are removed together with their content, every `on*` handler is
 * stripped, `href` is limited to safe schemes and `style` is reduced to `text-align`.
 */

export const EDITOR_ALLOWED_TAGS = [
  "p",
  "div",
  "br",
  "b",
  "strong",
  "i",
  "em",
  "u",
  "s",
  "strike",
  "del",
  "sub",
  "sup",
  "span",
  "h1",
  "h2",
  "h3",
  "ol",
  "ul",
  "li",
  "a",
  "blockquote",
] as const;

export type EditorAllowedTag = (typeof EDITOR_ALLOWED_TAGS)[number];

/** Tags whose content is dropped as well; everything else that is not allowed is unwrapped. */
const EDITOR_DROPPED_TAGS = ["script", "style", "iframe", "object", "embed", "template", "noscript", "svg", "math", "link", "meta", "head", "title"] as const;

/**
 * Tags the browser lays out as blocks. Unwrapped in place, the text of one that is not allowed would run into the text around it.
 * Table cells are left out on purpose: they share the line of their row.
 */
const BLOCK_TAGS: readonly string[] = [
  "address",
  "article",
  "aside",
  "blockquote",
  "caption",
  "center",
  "dd",
  "details",
  "dialog",
  "dir",
  "div",
  "dl",
  "dt",
  "fieldset",
  "figcaption",
  "figure",
  "footer",
  "form",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "header",
  "hgroup",
  "hr",
  "legend",
  "li",
  "main",
  "menu",
  "nav",
  "ol",
  "p",
  "pre",
  "search",
  "section",
  "summary",
  "table",
  "tbody",
  "tfoot",
  "thead",
  "tr",
  "ul",
];
const CELL_TAGS: readonly string[] = ["td", "th"];
/** Blocks that hold text only: a paragraph inside one of them is invalid markup, and the parser would tear a `<p>` in a `<p>` apart. */
const TEXT_BLOCK_TAGS: readonly string[] = ["p", "h1", "h2", "h3", "h4", "h5", "h6", "pre"];

/** Attributes kept per tag. `style` is always reduced to `text-align`, `href` to safe schemes. */
export type EditorAllowedAttributes = Readonly<Partial<Record<EditorAllowedTag, readonly string[]>>>;

const BLOCK_ATTRIBUTES: readonly string[] = ["style", "align"];

export const EDITOR_ALLOWED_ATTRIBUTES: EditorAllowedAttributes = {
  a: ["href", "target", "rel", "title"],
  p: BLOCK_ATTRIBUTES,
  div: BLOCK_ATTRIBUTES,
  h1: BLOCK_ATTRIBUTES,
  h2: BLOCK_ATTRIBUTES,
  h3: BLOCK_ATTRIBUTES,
  li: BLOCK_ATTRIBUTES,
  blockquote: BLOCK_ATTRIBUTES,
};

export interface HtmlSanitizerOptions {
  /** Tags that are kept. Defaults to EDITOR_ALLOWED_TAGS. Without `p` among them, a block that is not kept is set apart by a space instead of a paragraph. */
  allowedTags?: readonly string[];
  /** Attributes kept per tag. Defaults to EDITOR_ALLOWED_ATTRIBUTES. */
  allowedAttributes?: Readonly<Partial<Record<string, readonly string[]>>>;
}

const SAFE_URL_SCHEMES: readonly string[] = ["http", "https", "mailto", "tel"];
const TEXT_ALIGN_VALUES: readonly string[] = ["left", "center", "right", "justify"];

/**
 * True for relative URLs and for absolute URLs using http(s), mailto or tel.
 * Browsers drop tabs and line breaks anywhere in a URL and control characters in front of it, so `java\tscript:` runs as `javascript:`.
 */
export function isSafeUrl(url: string): boolean {
  const normalized = url.replace(/[\t\n\r]/g, "").replace(/^[\p{Cc}\s]+/u, "");
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(normalized);

  return scheme === null || SAFE_URL_SCHEMES.includes(scheme[1].toLowerCase());
}

/** Reduces an inline style declaration to its `text-align` value, or null when there is none worth keeping. */
function sanitizeStyle(style: string): string | null {
  const match = /(?:^|;)\s*text-align\s*:\s*([a-z]+)\s*(?:;|$)/i.exec(style);

  if (!match)
    return null;

  const value = match[1].toLowerCase();

  return TEXT_ALIGN_VALUES.includes(value) ? `text-align: ${value};` : null;
}

function sanitizeAttribute(name: string, value: string): string | null {
  switch (name) {
    case "href":
      return isSafeUrl(value) ? value : null;
    case "style":
      return sanitizeStyle(value);
    case "align":
      return TEXT_ALIGN_VALUES.includes(value.toLowerCase()) ? value.toLowerCase() : null;
    case "target":
      return value === "_blank" || value === "_self" ? value : null;
    default:
      return value;
  }
}

/**
 * A form exposes its controls as properties named after them, and those win over the properties of the DOM: with
 * `<input name="tagName">` inside, `form.tagName` is that input. Running the getter of the prototype on the node cannot be redirected that way.
 */
function read<T>(prototype: object, name: string, node: Node): T {
  return Reflect.get(prototype, name, node) as T;
}

interface Flow {
  readonly parent: Node;
  /** False below a text block and when `p` is not allowed: an unknown block is then set apart by a space, like a table cell. */
  readonly paragraphs: boolean;
  /** Set by the first unknown block: from there on, text and inline elements are collected in paragraphs of their own. */
  wrap: boolean;
  paragraph: HTMLElement | null;
  /** True once the current line holds content. */
  filled: boolean;
  /** A cell boundary lies before the next content, which is written after a single space unless it starts the line. */
  gap: boolean;
  /** Text at the end of the current line, where the whitespace in front of a boundary is cut off. */
  lastText: Text | null;
}

function createFlow(parent: Node, paragraphs: boolean): Flow {
  return { parent, paragraphs, wrap: false, paragraph: null, filled: false, gap: false, lastText: null };
}

function trimLastText(flow: Flow): void {
  const text = flow.lastText;

  flow.lastText = null;

  if (!text)
    return;

  text.data = text.data.trimEnd();

  if (text.data === "")
    text.remove();
}

function endLine(flow: Flow): void {
  if (flow.wrap)
    trimLastText(flow);

  flow.paragraph = null;
  flow.lastText = null;
  flow.filled = false;
  flow.gap = false;
}

function markGap(flow: Flow): void {
  trimLastText(flow);
  flow.gap = true;
}

function appendInline(node: Node, flow: Flow, doc: Document): void {
  let target = flow.parent;

  if (flow.wrap) {
    flow.paragraph ??= flow.parent.appendChild(doc.createElement("p"));
    target = flow.paragraph;
  }

  if (flow.gap && flow.filled)
    target.appendChild(doc.createTextNode(" "));

  target.appendChild(node);
  flow.filled = true;
  flow.gap = false;
  flow.lastText = null;
}

function appendText(value: string, flow: Flow, doc: Document): void {
  // Markup is indented between its blocks and cells: that whitespace must neither open a paragraph nor double the space of a gap.
  const text = flow.gap || (flow.wrap && !flow.paragraph) ? value.trimStart() : value;

  if (text === "")
    return;

  const node = doc.createTextNode(text);

  appendInline(node, flow, doc);
  flow.lastText = node;
}

function sanitizeUnknownElement(source: Element, tag: string, flow: Flow, doc: Document, options: Required<HtmlSanitizerOptions>): void {
  const isBlock = BLOCK_TAGS.includes(tag);

  if (isBlock && flow.paragraphs) {
    flow.wrap = true;
    endLine(flow);
    sanitizeChildren(source, flow, doc, options);
    endLine(flow);

    return;
  }

  const isSetApart = isBlock || CELL_TAGS.includes(tag);

  if (isSetApart)
    markGap(flow);

  sanitizeChildren(source, flow, doc, options);

  if (isSetApart)
    markGap(flow);
}

function sanitizeElement(source: Element, flow: Flow, doc: Document, options: Required<HtmlSanitizerOptions>): void {
  const tag = read<string>(Element.prototype, "tagName", source).toLowerCase();

  if ((EDITOR_DROPPED_TAGS as readonly string[]).includes(tag))
    return;

  if (!options.allowedTags.includes(tag)) {
    sanitizeUnknownElement(source, tag, flow, doc, options);

    return;
  }

  const element = doc.createElement(tag);
  const allowed = options.allowedAttributes[tag] ?? [];

  for (const attribute of Array.from(read<NamedNodeMap>(Element.prototype, "attributes", source))) {
    const name = attribute.name.toLowerCase();

    if (name.startsWith("on") || !allowed.includes(name))
      continue;

    const value = sanitizeAttribute(name, attribute.value);

    if (value !== null)
      element.setAttribute(name, value);
  }

  if (tag === "a" && element.getAttribute("target") === "_blank") {
    element.setAttribute("rel", "noopener noreferrer");
  }

  const isBlock = BLOCK_TAGS.includes(tag);
  const isInParagraph = !isBlock && flow.wrap;

  if (isBlock) {
    endLine(flow);
    flow.parent.appendChild(element);
  } else {
    appendInline(element, flow, doc);
  }

  sanitizeChildren(source, createFlow(element, flow.paragraphs && !isInParagraph && !TEXT_BLOCK_TAGS.includes(tag)), doc, options);
}

function sanitizeChildren(source: Node, flow: Flow, doc: Document, options: Required<HtmlSanitizerOptions>): void {
  for (const child of Array.from(read<NodeListOf<ChildNode>>(Node.prototype, "childNodes", source))) {
    const type = read<number>(Node.prototype, "nodeType", child);

    if (type === Node.TEXT_NODE) {
      appendText(read<string | null>(Node.prototype, "nodeValue", child) ?? "", flow, doc);
    } else if (type === Node.ELEMENT_NODE) {
      sanitizeElement(child as Element, flow, doc, options);
    }
    // Comments, processing instructions etc. are dropped.
  }
}

/** Parsing happens in a detached document, so nothing in the input can execute. */
export function sanitizeHtml(html: string, options: HtmlSanitizerOptions = {}): string {
  if (!html)
    return "";

  const resolved: Required<HtmlSanitizerOptions> = {
    allowedTags: options.allowedTags ?? EDITOR_ALLOWED_TAGS,
    allowedAttributes: options.allowedAttributes ?? EDITOR_ALLOWED_ATTRIBUTES,
  };

  const doc = document.implementation.createHTMLDocument("");
  const input = doc.createElement("body");

  input.innerHTML = html;

  const output = doc.createElement("body");

  sanitizeChildren(input, createFlow(output, resolved.allowedTags.includes("p")), doc, resolved);

  return output.innerHTML;
}

/** Plain text of an HTML string (tags removed, entities decoded). */
export function htmlToText(html: string): string {
  if (!html)
    return "";

  const doc = document.implementation.createHTMLDocument("");
  const body = doc.createElement("body");

  body.innerHTML = html;

  return body.textContent ?? "";
}

/** True when the HTML carries no visible text (e.g. "", "<p><br></p>", "&nbsp;"). */
export function isBlankHtml(html: string): boolean {
  return (
    htmlToText(html)
      .replace(/\u00a0/g, " ")
      .trim() === ""
  );
}
