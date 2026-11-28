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

  it("form whose controls are named like DOM properties: reads it like any other unknown block", () => {
    const html = '<form><input name="tagName"><input name="attributes"><input name="childNodes"><input name="nodeType"><b>kept</b></form>after';

    expect(sanitizeHtml(html)).toBe("<p><b>kept</b></p><p>after</p>");
  });

  it("on* handlers and unknown attributes: strips them", () => {
    expect(sanitizeHtml('<p onclick="alert(1)" class="x" id="y" data-foo="bar">text</p>')).toBe("<p>text</p>");
    expect(sanitizeHtml('<b onmouseover="alert(1)">bold</b>')).toBe("<b>bold</b>");
  });

  it("unknown inline tags: unwraps them in place, keeping their text", () => {
    expect(sanitizeHtml('<p>one <font color="red">two</font> <small>three</small><label>four</label></p>')).toBe("<p>one two threefour</p>");
  });

  it("unknown inline tags without a block around them: leaves their text unwrapped", () => {
    expect(sanitizeHtml("one <font>two</font> <b>three</b>")).toBe("one two <b>three</b>");
  });

  it("table with several rows: turns each row into a paragraph with a space between its cells", () => {
    const html = "<table><tr><td>Name</td><td>Role</td></tr><tr><td>Ahri</td><td>Mid</td></tr></table>";

    expect(sanitizeHtml(html)).toBe("<p>Name Role</p><p>Ahri Mid</p>");
  });

  it("table with a caption, a head and header cells: keeps the caption and every row apart", () => {
    const html = "<table><caption>Roster</caption><thead><tr><th>Name</th><th>Role</th></tr></thead><tbody><tr><td>Ahri</td><td>Mid</td></tr></tbody></table>";

    expect(sanitizeHtml(html)).toBe("<p>Roster</p><p>Name Role</p><p>Ahri Mid</p>");
  });

  it("table with empty cells: leaves no space at the start or the end and a single one in between", () => {
    const html = "<table><tr><td></td><td>Ahri</td><td></td><td> </td><td>&nbsp;</td><td>Mid</td><td></td></tr><tr><td></td><td></td></tr></table>";

    expect(sanitizeHtml(html)).toBe("<p>Ahri Mid</p>");
  });

  it("table indented in its source: ignores the whitespace between and inside its cells", () => {
    const html =
      "<table>\n  <tr>\n    <td>\n      Name\n    </td>\n    <td> Role </td>\n  </tr>\n  <tr>\n    <td>Ahri</td>\n    <td>Mid</td>\n  </tr>\n</table>\n";

    expect(sanitizeHtml(html)).toBe("<p>Name Role</p><p>Ahri Mid</p>");
  });

  it("table cell with inline formatting: keeps the format inside the paragraph of the row", () => {
    expect(sanitizeHtml('<table><tr><td><b>Ahri</b></td><td><a href="/mid">Mid</a></td></tr></table>')).toBe('<p><b>Ahri</b> <a href="/mid">Mid</a></p>');
  });

  it("table cell with allowed blocks: puts them between the paragraphs instead of inside one", () => {
    const html = "<table><tr><td>Tasks</td><td><ul><li>one</li><li>two</li></ul></td><td><p>Done</p></td><td>Later</td><td>on</td></tr></table>";

    expect(sanitizeHtml(html)).toBe("<p>Tasks</p><ul><li>one</li><li>two</li></ul><p>Done</p><p>Later on</p>");
  });

  it("table cell with a script: drops the script with its content", () => {
    expect(sanitizeHtml("<table><tr><td>safe<script>alert(1)</script></td><td><style>td{color:red}</style></td></tr></table>")).toBe("<p>safe</p>");
  });

  it("<div> between text: keeps the div as before", () => {
    expect(sanitizeHtml("before<div>middle</div>after")).toBe("before<div>middle</div>after");
  });

  it("unknown block between text: turns its content and the text behind it into paragraphs", () => {
    expect(sanitizeHtml("before<section>middle</section>after")).toBe("before<p>middle</p><p>after</p>");
  });

  it.each(["section", "article", "header", "footer", "aside", "nav", "main", "address", "figure", "figcaption", "dl", "dt", "dd", "pre", "h4", "fieldset"])(
    "<%s> between allowed blocks: turns its content into a paragraph",
    (tag) => {
      expect(sanitizeHtml(`<p>before</p><${tag}>middle</${tag}><p>after</p>`)).toBe("<p>before</p><p>middle</p><p>after</p>");
    },
  );

  it("nested unknown blocks: gives each run of text its own paragraph, without empty ones", () => {
    const html = "<article>\n  <header>Title</header>\n  <section>Intro <i>one</i><aside>Note</aside>Outro</section>\n  <footer></footer>\n</article>";

    expect(sanitizeHtml(html)).toBe("<p>Title</p><p>Intro <i>one</i></p><p>Note</p><p>Outro</p>");
  });

  it("unknown block around allowed blocks: keeps them and wraps only the loose text", () => {
    expect(sanitizeHtml("<section><h2>Title</h2>loose <b>text</b><p>Body</p></section>")).toBe("<h2>Title</h2><p>loose <b>text</b></p><p>Body</p>");
  });

  it("definition list: turns each term and each description into a paragraph", () => {
    expect(sanitizeHtml("<dl><dt>Term</dt><dd>Meaning</dd></dl>")).toBe("<p>Term</p><p>Meaning</p>");
  });

  it("unknown block without content between text: still keeps the text on both sides apart", () => {
    expect(sanitizeHtml("above<hr>below")).toBe("above<p>below</p>");
  });

  it("unknown block inside an allowed block that takes paragraphs: opens the paragraph in there", () => {
    expect(sanitizeHtml("<ul><li>one<section>two</section></li></ul>")).toBe("<ul><li>one<p>two</p></li></ul>");
  });

  it("unknown block inside a paragraph or a heading: sets its text apart with a space instead of a nested paragraph", () => {
    expect(sanitizeHtml("<p>one<button><section>two</section></button>three</p>")).toBe("<p>one two three</p>");
    expect(sanitizeHtml("<h2>Title<header> Sub </header></h2>")).toBe("<h2>Title Sub</h2>");
  });

  it("unknown block inside an inline tag of a paragraph that was opened for it: sets its text apart with a space", () => {
    expect(sanitizeHtml("<section>one<b>two<aside>three</aside></b></section>")).toBe("<p>one<b>two three</b></p>");
  });

  it.each([
    "<table><tr><td>Name</td><td><ul><li>one</li></ul></td><td>Role</td></tr></table>",
    "before<section>middle</section>after",
    "<ul><li>one<aside>two</aside></li></ul>",
    "<b>one<section>two</section></b>",
    "<p>one<button><section>two</section></button>three</p>",
    "<section>one<b>two<aside>three</aside></b></section>",
  ])("its own output for %s: returns it unchanged", (html) => {
    const sanitized = sanitizeHtml(html);

    expect(sanitizeHtml(sanitized)).toBe(sanitized);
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

  it("custom allowedTags without <p>: sets blocks apart with a space", () => {
    expect(sanitizeHtml("<p>one</p><p><b>two</b></p><table><tr><td>three</td><td>four</td></tr></table>", { allowedTags: ["b"] })).toBe(
      "one <b>two</b> three four",
    );
  });

  it("custom allowedTags with table tags: keeps the table", () => {
    const html = "<table><tbody><tr><td>Name</td><td>Role</td></tr></tbody></table>";

    expect(sanitizeHtml(html, { allowedTags: ["p", "table", "tbody", "tr", "td"] })).toBe(html);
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
