import { TestBed } from "@angular/core/testing";
import { CUBE_TEXTS_DE, CUBE_TEXTS_EN } from "../helpers/texts";
import { TextsService } from "./texts.service";

describe("TextsService", () => {
  let service: TextsService;

  beforeEach(() => {
    service = TestBed.inject(TextsService);
  });

  describe("texts", () => {
    it("by default: are English", () => {
      expect(service.language()).toBe("en");
      expect(service.texts()).toEqual(CUBE_TEXTS_EN);
    });
  });

  describe("languages", () => {
    it("by default: lists English and German", () => {
      expect(service.languages()).toEqual(["en", "de"]);
    });
  });

  describe("use()", () => {
    it("de: switches to the German texts", () => {
      service.use("de");

      expect(service.language()).toBe("de");
      expect(service.texts()).toEqual(CUBE_TEXTS_DE);
    });

    it.each(["de-AT", "DE", "de-ch"])("%s, a tag without texts of its own: reads its language", (tag) => {
      service.use(tag);

      expect(service.texts().common.close).toBe("Schließen");
    });

    it("tag without texts: shows English until the texts are registered", () => {
      service.use("fr");

      expect(service.texts().common.close).toBe("Close");

      service.register("fr", { common: { close: "Fermer" } });

      expect(service.texts().common.close).toBe("Fermer");
    });
  });

  describe("register()", () => {
    it("new language: adds it and fills what it leaves out from English", () => {
      service.register("fr", { common: { close: "Fermer" } });
      service.use("fr");

      expect(service.languages()).toEqual(["en", "de", "fr"]);
      expect(service.texts().common.close).toBe("Fermer");
      expect(service.texts().common.clear).toBe("Clear");
      expect(service.texts().editor).toEqual(CUBE_TEXTS_EN.editor);
    });

    it("language in use: changes the texts at once", () => {
      const seen: string[] = [];

      service.use("de");
      seen.push(service.texts().common.clear);

      service.register("de", { common: { clear: "Zurücksetzen" } });
      seen.push(service.texts().common.clear);

      expect(seen).toEqual(["Leeren", "Zurücksetzen"]);
      expect(service.texts().common.close).toBe("Schließen");
    });

    it("en: changes the defaults, also where another language leaves a text out", () => {
      service.register("en", { common: { clear: "Reset" } });
      service.register("fr", { common: { close: "Fermer" } });

      expect(service.texts().common.clear).toBe("Reset");

      service.use("fr");

      expect(service.texts().common.clear).toBe("Reset");
    });

    it("tag in another case: patches the language instead of adding a second one", () => {
      service.register("DE", { common: { clear: "Zurücksetzen" } });
      service.use("de");

      expect(service.languages()).toEqual(["en", "de"]);
      expect(service.texts().common.clear).toBe("Zurücksetzen");
    });

    it("region of a known language: builds on that language, for that region only", () => {
      service.register("de-CH", { common: { close: "Schliessen" } });

      service.use("de-CH");

      expect(service.texts().common.close).toBe("Schliessen");
      expect(service.texts().common.clear).toBe("Leeren");

      service.use("de-AT");

      expect(service.texts().common.close).toBe("Schließen");
    });
  });
});
