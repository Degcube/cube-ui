import { downloadCsv } from "./table-csv-download";

describe("downloadCsv()", () => {
  afterEach(() => {
    Reflect.deleteProperty(URL, "createObjectURL");
    Reflect.deleteProperty(URL, "revokeObjectURL");
    jest.restoreAllMocks();
  });

  it("object URLs available: clicks a hidden link to the CSV with a BOM, named after the file, and releases the URL", () => {
    const downloads: string[] = [];
    const createObjectURL = jest.fn<string, [Blob]>(() => "blob:csv");
    const revokeObjectURL = jest.fn<void, [string]>();

    // jsdom has neither, and the download is skipped without createObjectURL.
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    jest.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement): void {
      downloads.push(this.download);
    });

    downloadCsv("a,b", "export");

    expect(downloads).toEqual(["export.csv"]);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:csv");
    // Plain ASCII content, so the three extra bytes are the UTF-8 BOM.
    expect(createObjectURL.mock.calls[0][0].size).toBe(6);
    expect(document.querySelector("a[download]")).toBeNull();
  });

  it("no object URLs: does nothing", () => {
    const click = jest.spyOn(HTMLAnchorElement.prototype, "click");

    downloadCsv("a,b", "export");

    expect(click).not.toHaveBeenCalled();
  });
});
