import { TestBed } from "@angular/core/testing";
import { LocaleService } from "../services/locale.service";
import { provideCubeLocale } from "./provide-locale";

describe("provideCubeLocale()", () => {
  it("tag: is the locale from the start", () => {
    TestBed.configureTestingModule({ providers: [provideCubeLocale("de-CH")] });

    expect(TestBed.inject(LocaleService).locale()).toBe("de-CH");
  });
});
