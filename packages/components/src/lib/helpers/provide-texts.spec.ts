import { TestBed } from "@angular/core/testing";
import { TextsService } from "../services/texts.service";
import { provideCubeTexts } from "./provide-texts";

describe("provideCubeTexts()", () => {
  it("no options: leaves the texts English", () => {
    TestBed.configureTestingModule({ providers: [provideCubeTexts()] });

    expect(TestBed.inject(TextsService).language()).toBe("en");
    expect(TestBed.inject(TextsService).texts().common.close).toBe("Close");
  });

  it("language: starts with it", () => {
    TestBed.configureTestingModule({ providers: [provideCubeTexts({ language: "de" })] });

    expect(TestBed.inject(TextsService).texts().common.close).toBe("Schließen");
  });

  it("texts: patches a shipped language and adds a new one, which the language option may name", () => {
    TestBed.configureTestingModule({
      providers: [provideCubeTexts({ language: "fr", texts: { de: { common: { clear: "Zurücksetzen" } }, fr: { common: { close: "Fermer" } } } })],
    });

    const service = TestBed.inject(TextsService);

    expect(service.languages()).toEqual(["en", "de", "fr"]);
    expect(service.texts().common.close).toBe("Fermer");

    service.use("de");

    expect(service.texts().common.clear).toBe("Zurücksetzen");
  });
});
