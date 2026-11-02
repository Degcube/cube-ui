import { escapeHtml } from "./editor.helpers";

describe("escapeHtml()", () => {
  it("markup characters: escapes them once", () => {
    expect(escapeHtml('<a title="x&y">')).toBe("&lt;a title=&quot;x&amp;y&quot;&gt;");
  });

  it("plain text: keeps it", () => {
    expect(escapeHtml("plain 'text'")).toBe("plain 'text'");
  });
});
