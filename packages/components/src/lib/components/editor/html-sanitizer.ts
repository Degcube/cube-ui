/**
 * Small allowlist HTML sanitizer for editor content.
 *
 * Keeps the formatting tags the editor produces, drops everything else: unknown tags are unwrapped (their text is
 * kept), dangerous containers (script, style, iframe ...) are removed together with their content, every `on*`
 * handler is stripped, `href` is limited to safe schemes and `style` is reduced to `text-align`.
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
  /** Tags that are kept. Defaults to EDITOR_ALLOWED_TAGS. */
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

function sanitizeElement(source: Element, target: Node, doc: Document, options: Required<HtmlSanitizerOptions>): void {
  const tag = read<string>(Element.prototype, "tagName", source).toLowerCase();

  if ((EDITOR_DROPPED_TAGS as readonly string[]).includes(tag))
    return;

  if (!options.allowedTags.includes(tag)) {
    // Unknown tag: keep the children, lose the wrapper.
    sanitizeChildren(source, target, doc, options);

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

  target.appendChild(element);
  sanitizeChildren(source, element, doc, options);
}

function sanitizeChildren(source: Node, target: Node, doc: Document, options: Required<HtmlSanitizerOptions>): void {
  for (const child of Array.from(read<NodeListOf<ChildNode>>(Node.prototype, "childNodes", source))) {
    const type = read<number>(Node.prototype, "nodeType", child);

    if (type === Node.TEXT_NODE) {
      target.appendChild(doc.createTextNode(child.nodeValue ?? ""));
    } else if (type === Node.ELEMENT_NODE) {
      sanitizeElement(child as Element, target, doc, options);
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

  sanitizeChildren(input, output, doc, resolved);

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
