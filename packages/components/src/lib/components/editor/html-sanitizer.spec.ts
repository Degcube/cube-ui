import { htmlToText, isBlankHtml, isSafeUrl, sanitizeHtml } from "./html-sanitizer";

/** Written out instead of imported from the sanitizer, so taking a tag off its list fails here. */
const DROPPED_TAGS: readonly string[] = [
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "template",
  "noscript",
  "svg",
  "math",
  "link",
  "meta",
  "head",
  "title",
];
/** Void elements cannot hold content and the parser ignores `head` inside a body, so the text after them stays. */
const TAGS_WITHOUT_CONTENT: readonly string[] = ["embed", "link", "meta", "head"];

describe("sanitizeHtml()", () => {
  it("allowed formatting tags: keeps them", () => {
    const html = "<p>Hello <b>bold</b> <i>italic</i> <u>under</u> <strike>gone</strike></p><h2>Title</h2><ul><li>one</li></ul>";

    expect(sanitizeHtml(html)).toBe(html);
  });

  it("script, style or iframe: removes the element with its content", () => {
    expect(sanitizeHtml("<p>safe</p><script>alert(1)</script><style>p{color:red}</style>")).toBe("<p>safe</p>");
    expect(sanitizeHtml('<iframe src="https://evil.example"></iframe>text')).toBe("text");
  });

  it.each(DROPPED_TAGS)("<%s>: drops the element", (tag) => {
    const expected = TAGS_WITHOUT_CONTENT.includes(tag) ? "<p>safe</p>payload" : "<p>safe</p>";

    expect(sanitizeHtml(`<p>safe</p><${tag} data-x="1">payload</${tag}>`)).toBe(expected);
  });

  it("form whose controls are named like DOM properties: unwraps it like any other unknown tag", () => {
    const html = '<form><input name="tagName"><input name="attributes"><input name="childNodes"><input name="nodeType"><b>kept</b></form>after';

    expect(sanitizeHtml(html)).toBe("<b>kept</b>after");
  });

  it("on* handlers and unknown attributes: strips them", () => {
    expect(sanitizeHtml('<p onclick="alert(1)" class="x" id="y" data-foo="bar">text</p>')).toBe("<p>text</p>");
    expect(sanitizeHtml('<b onmouseover="alert(1)">bold</b>')).toBe("<b>bold</b>");
  });

  it("unknown tags: unwraps them, keeping their text", () => {
    expect(sanitizeHtml("<section><font color='red'>text</font></section>")).toBe("text");
    expect(sanitizeHtml("<table><tr><td>cell</td></tr></table>")).toBe("cell");
  });

  it("safe link target: keeps it", () => {
    expect(sanitizeHtml('<a href="https://example.com" title="t">link</a>')).toBe('<a href="https://example.com" title="t">link</a>');
    expect(sanitizeHtml('<a href="mailto:a@b.c">mail</a>')).toBe('<a href="mailto:a@b.c">mail</a>');
    expect(sanitizeHtml('<a href="/relative">rel</a>')).toBe('<a href="/relative">rel</a>');
  });

  it("unsafe link target: removes the href", () => {
    expect(sanitizeHtml('<a href="javascript:alert(1)">link</a>')).toBe("<a>link</a>");
    expect(sanitizeHtml('<a href="  JavaScript:alert(1)">link</a>')).toBe("<a>link</a>");
  });

  it("_blank link: forces rel=noopener", () => {
    expect(sanitizeHtml('<a href="https://x.y" target="_blank">x</a>')).toBe('<a href="https://x.y" target="_blank" rel="noopener noreferrer">x</a>');
  });

  it("unsupported target: removes it", () => {
    expect(sanitizeHtml('<a href="https://x.y" target="top">x</a>')).toBe('<a href="https://x.y">x</a>');
  });

  it("style on a block tag: reduces it to text-align", () => {
    expect(sanitizeHtml('<p style="color: red; text-align: center; font-size: 40px">x</p>')).toBe('<p style="text-align: center;">x</p>');
    expect(sanitizeHtml('<p style="color: red">x</p>')).toBe("<p>x</p>");
  });

  it("style on an inline tag: removes it", () => {
    expect(sanitizeHtml('<b style="text-align: center">x</b>')).toBe("<b>x</b>");
  });

  it("align attribute: keeps valid values in lower case", () => {
    expect(sanitizeHtml('<div align="RIGHT">x</div>')).toBe('<div align="right">x</div>');
    expect(sanitizeHtml('<div align="bogus">x</div>')).toBe("<div>x</div>");
  });

  it("HTML comment: drops it", () => {
    expect(sanitizeHtml("<!-- hidden --><p>x</p>")).toBe("<p>x</p>");
  });

  it("empty input: returns an empty string", () => {
    expect(sanitizeHtml("")).toBe("");
  });

  it("custom allowedTags: unwraps every other tag", () => {
    expect(sanitizeHtml("<p><b>x</b></p>", { allowedTags: ["p"] })).toBe("<p>x</p>");
  });

  it("custom allowedAttributes: keeps the listed attributes", () => {
    expect(sanitizeHtml('<p id="a">x</p>', { allowedTags: ["p"], allowedAttributes: { p: ["id"] } })).toBe('<p id="a">x</p>');
  });
});

describe("isSafeUrl()", () => {
  it("http(s), mailto, tel or relative URL: returns true", () => {
    for (const url of ["https://a.b", "http://a.b", "mailto:x@y.z", "tel:+123", "/path", "#anchor", "page.html", "?q=1"]) {
      expect(isSafeUrl(url)).toBe(true);
    }
  });

  it("other scheme: returns false", () => {
    for (const url of ["javascript:alert(1)", " JAVASCRIPT:x", "data:text/html,x", "vbscript:x", "file:///etc/passwd"]) {
      expect(isSafeUrl(url)).toBe(false);
    }
  });

  it("scheme hidden by characters the browser removes: returns false", () => {
    for (const url of ["java\tscript:alert(1)", "java\nscript:alert(1)", "java\r\nscript:alert(1)", "\x01javascript:alert(1)", "\x00 javascript:alert(1)"]) {
      expect(isSafeUrl(url)).toBe(false);
    }
  });
});

describe("htmlToText()", () => {
  it("markup with entities: returns the decoded text", () => {
    expect(htmlToText("<p>a &amp; <b>b</b></p>")).toBe("a & b");
  });
});

describe("isBlankHtml()", () => {
  it("markup without visible text: returns true", () => {
    expect(isBlankHtml("")).toBe(true);
    expect(isBlankHtml("<p><br></p>")).toBe(true);
    expect(isBlankHtml("<p>&nbsp; </p>")).toBe(true);
  });

  it("markup with visible text: returns false", () => {
    expect(isBlankHtml("<p>x</p>")).toBe(false);
  });
});
