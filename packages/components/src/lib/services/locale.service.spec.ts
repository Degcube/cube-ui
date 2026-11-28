import { TestBed } from "@angular/core/testing";
import { LocaleService } from "./locale.service";

describe("LocaleService", () => {
  let service: LocaleService;

  beforeEach(() => {
    service = TestBed.inject(LocaleService);
  });

  describe("locale", () => {
    it("by default: is null, which leaves the locale to the browser", () => {
      expect(service.locale()).toBeNull();
    });
  });

  describe("use()", () => {
    it("tag: becomes the locale", () => {
      service.use("de-CH");

      expect(service.locale()).toBe("de-CH");
    });

    it("null after a tag: goes back to the browser", () => {
      service.use("de-CH");
      service.use(null);

      expect(service.locale()).toBeNull();
    });
  });
});
