import { Component, inject, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { FormsModule } from "@angular/forms";
import { provideRouter } from "@angular/router";
import { NotificationService } from "../services/notification.service";
import { TextsService } from "../services/texts.service";
import { AutoCompleteComponent } from "./autocomplete/autocomplete.component";
import { CascadeSelectComponent } from "./cascade-select/cascade-select.component";
import { ColorPickerComponent } from "./color-picker/color-picker.component";
import { DatePickerComponent } from "./date-picker/date-picker.component";
import { DialogComponent } from "./dialog/dialog.component";
import { EditorComponent } from "./editor/editor.component";
import { InputMaskComponent } from "./input-mask/input-mask.component";
import { InputNumberComponent } from "./input-number/input-number.component";
import { InputOtpComponent } from "./input-otp/input-otp.component";
import { ListboxComponent } from "./listbox/listbox.component";
import { MultiSelectComponent } from "./multi-select/multi-select.component";
import { PaginatorComponent } from "./paginator/paginator.component";
import { PasswordComponent } from "./password/password.component";
import { RatingComponent } from "./rating/rating.component";
import { SelectComponent } from "./select/select.component";
import { SliderComponent } from "./slider/slider.component";
import { SplitButtonComponent } from "./split-button/split-button.component";
import { TableComponent } from "./table/table.component";
import { TextareaComponent } from "./textarea/textarea.component";
import { ToastComponent } from "./toast/toast.component";
import { ToggleButtonComponent } from "./toggle-button/toggle-button.component";
import { TreeSelectComponent } from "./tree-select/tree-select.component";
import { TreeComponent } from "./tree/tree.component";

@Component({
  imports: [
    FormsModule,
    AutoCompleteComponent,
    CascadeSelectComponent,
    ColorPickerComponent,
    DatePickerComponent,
    DialogComponent,
    EditorComponent,
    InputMaskComponent,
    InputNumberComponent,
    InputOtpComponent,
    ListboxComponent,
    MultiSelectComponent,
    PaginatorComponent,
    PasswordComponent,
    RatingComponent,
    SelectComponent,
    SliderComponent,
    SplitButtonComponent,
    TableComponent,
    TextareaComponent,
    ToastComponent,
    ToggleButtonComponent,
    TreeSelectComponent,
    TreeComponent,
  ],
  template: `
    <cube-autocomplete [dropdown]="true" [clearable]="true" [ngModel]="'x'" />
    <cube-cascade-select [options]="[]" />
    <cube-color-picker [inline]="true" />
    <cube-date-picker [inline]="true" [showTime]="true" [showButtonBar]="true" [showWeek]="true" hourFormat="12" />
    <cube-dialog header="Title" [open]="true" />
    <cube-editor />
    <cube-input-mask mask="99" [clearable]="true" [ngModel]="'12'" />
    <cube-input-number [clearable]="true" [ngModel]="5" />
    <cube-input-otp />
    <cube-listbox [options]="[]" [multiple]="true" [filter]="true" [showToggleAll]="true" />
    <cube-multi-select [options]="[]" />
    <cube-paginator [totalRecords]="50" [showCurrentPageReport]="true" />
    <cube-password [toggleMask]="true" [inline]="true" [clearable]="true" [ngModel]="password()" />
    <cube-rating [clearable]="true" />
    <cube-select [options]="[]" />
    <cube-slider ariaLabel="Price" [range]="true" />
    <cube-split-button label="Save" [model]="[]" />
    <cube-table [value]="[]" [columns]="[]" [showGlobalFilter]="true" [loading]="true" />
    <cube-textarea [maxlength]="10" [showCount]="true" [ngModel]="text()" />
    <cube-toast />
    <cube-toggle-button />
    <cube-tree [nodes]="[]" [filter]="true" [loading]="true" />
    <cube-tree-select [options]="[]" />
  `,
})
class HostComponent {
  public readonly notifications = inject(NotificationService);

  public readonly password = signal<string>("");
  public readonly text = signal<string>("abcdefghi");
}

@Component({
  imports: [SelectComponent, ToggleButtonComponent, PaginatorComponent, RatingComponent],
  template: `
    <cube-select placeholder="Pick one" emptyMessage="" [options]="[]" />
    <cube-toggle-button onLabel="" offLabel="Aus" />
    <cube-paginator
      currentPageReportTemplate="{currentPage} / {totalPages}"
      [totalRecords]="50"
      [showCurrentPageReport]="true"
      [ariaLabels]="{ next: 'Weiter' }" />
    <cube-rating ariaLabel="" />
  `,
})
class OverrideHostComponent {}

describe("built-in texts", () => {
  // Everything a user reads or hears: the text and the attributes that carry one, as one string to search in.
  const textsOf = (fixture: ComponentFixture<unknown>, selector: string): string => {
    const root: HTMLElement = fixture.nativeElement.querySelector(selector);
    const attributes = [root, ...Array.from(root.querySelectorAll<HTMLElement>("*"))].flatMap((element) =>
      ["aria-label", "title", "placeholder", "abbr"].map((name) => element.getAttribute(name) ?? ""),
    );

    return [root.textContent ?? "", ...attributes]
      .map((text) => text.replace(/\s+/g, " ").trim())
      .filter((text) => text !== "")
      .join(" | ");
  };
  const expectTexts = (fixture: ComponentFixture<unknown>, selector: string, expected: readonly string[]): void => {
    const found = textsOf(fixture, selector);

    expect(expected.filter((text) => !found.includes(text))).toEqual([]);
  };

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  describe("TextsService.use()", () => {
    it.each([
      ["cube-autocomplete", ["Clear", "Show suggestions"], ["Leeren", "Vorschläge anzeigen"]],
      ["cube-cascade-select", ["Select…"], ["Auswählen…"]],
      [
        "cube-color-picker",
        ["Saturation and brightness", "Hue", "Colour value", "Colour picker"],
        ["Sättigung und Helligkeit", "Farbton", "Farbwert", "Farbauswahl"],
      ],
      [
        "cube-date-picker",
        [
          "Previous month",
          "Next month",
          "Choose month",
          "Choose year",
          "Week",
          "Wk",
          "hours",
          "Increase minutes",
          "Decrease hours",
          "Toggle AM/PM",
          "Today",
          "Clear",
        ],
        [
          "Vorheriger Monat",
          "Nächster Monat",
          "Monat wählen",
          "Jahr wählen",
          "Kalenderwoche",
          "KW",
          "Stunden",
          "Minuten erhöhen",
          "Stunden verringern",
          "AM/PM umschalten",
          "Heute",
          "Leeren",
        ],
      ],
      ["cube-dialog", ["Close"], ["Schließen"]],
      [
        "cube-editor",
        ["Formatting", "Block format", "Bold", "Numbered list", "Clear formatting"],
        ["Formatierung", "Absatzformat", "Fett", "Nummerierte Liste", "Formatierung entfernen"],
      ],
      ["cube-input-mask", ["Clear"], ["Leeren"]],
      ["cube-input-number", ["Clear"], ["Leeren"]],
      ["cube-input-otp", ["One-time code", "Character 1 of 4", "Character 4 of 4"], ["Einmalcode", "Zeichen 1 von 4", "Zeichen 4 von 4"]],
      ["cube-listbox", ["Select all", "Search…"], ["Alle auswählen", "Suchen…"]],
      ["cube-multi-select", ["Select…"], ["Auswählen…"]],
      [
        "cube-paginator",
        ["Pagination", "First page", "Previous page", "Next page", "Last page", "Page 2", "1 - 10 of 50"],
        ["Seitennavigation", "Erste Seite", "Vorherige Seite", "Nächste Seite", "Letzte Seite", "Seite 2", "1 - 10 von 50"],
      ],
      ["cube-password", ["Show password", "Enter a password"], ["Passwort anzeigen", "Passwort eingeben"]],
      ["cube-rating", ["Rating", "Clear rating", "1 star", "5 stars"], ["Bewertung", "Bewertung entfernen", "1 Stern", "5 Sterne"]],
      ["cube-select", ["Select…"], ["Auswählen…"]],
      ["cube-slider", ["Price start", "Price end"], ["Price Anfang", "Price Ende"]],
      ["cube-split-button", ["Show options"], ["Optionen anzeigen"]],
      ["cube-table", ["Search…", "No records found", "Loading"], ["Suchen…", "Keine Einträge", "Lädt"]],
      ["cube-textarea", ["1 character remaining"], ["Noch 1 Zeichen"]],
      ["cube-toggle-button", ["No"], ["Nein"]],
      ["cube-tree", ["Filter nodes", "Search…", "Loading"], ["Knoten filtern", "Suchen…", "Lädt"]],
      ["cube-tree-select", ["Select…"], ["Auswählen…"]],
    ])("%s, switched to German while it is on the page: replaces its English texts", async (selector, english, german) => {
      const fixture = TestBed.createComponent(HostComponent);

      await fixture.whenStable();

      expectTexts(fixture, selector, english);

      TestBed.inject(TextsService).use("de");
      await fixture.whenStable();

      const found = textsOf(fixture, selector);

      expectTexts(fixture, selector, german);
      expect(english.filter((text) => found.includes(text))).toEqual([]);
    });

    it("cube-toast, switched to German with a toast on the page: renames its close button", async () => {
      const fixture = TestBed.createComponent(HostComponent);

      fixture.componentInstance.notifications.info("Saved", undefined, { sticky: true });
      await fixture.whenStable();

      expect(document.querySelector(".cube-toast__close")?.getAttribute("aria-label")).toBe("Close");

      TestBed.inject(TextsService).use("de");
      await fixture.whenStable();

      expect(document.querySelector(".cube-toast__close")?.getAttribute("aria-label")).toBe("Schließen");
      fixture.destroy();
    });

    it("cube-password with a value, switched to German: rates it in German", async () => {
      const fixture = TestBed.createComponent(HostComponent);

      fixture.componentInstance.password.set("abc");
      TestBed.inject(TextsService).use("de");
      await fixture.whenStable();

      expectTexts(fixture, "cube-password", ["Passwort anzeigen", "Schwach", "Leeren"]);
    });

    it("cube-textarea at its limit, switched to German: says so in German", async () => {
      const fixture = TestBed.createComponent(HostComponent);

      fixture.componentInstance.text.set("abcdefghij");
      TestBed.inject(TextsService).use("de");
      await fixture.whenStable();

      expect(textsOf(fixture, "cube-textarea")).toContain("Zeichenlimit erreicht");
    });
  });

  describe("TextsService.register()", () => {
    it("text of the language in use changed: shows on the page at once", async () => {
      const fixture = TestBed.createComponent(HostComponent);

      await fixture.whenStable();

      TestBed.inject(TextsService).register("en", { common: { placeholder: "Choose…" }, toggleButton: { off: "Off" } });
      await fixture.whenStable();

      expect(textsOf(fixture, "cube-select")).toContain("Choose…");
      expect(textsOf(fixture, "cube-toggle-button")).toContain("Off");
    });
  });

  describe("text inputs", () => {
    let fixture: ComponentFixture<OverrideHostComponent>;

    beforeEach(async () => {
      fixture = TestBed.createComponent(OverrideHostComponent);
      TestBed.inject(TextsService).use("de");
      await fixture.whenStable();
    });

    it("text set on the component: wins over the language", () => {
      expect(fixture.nativeElement.querySelector(".cube-select__value").textContent.trim()).toBe("Pick one");
      expect(textsOf(fixture, "cube-toggle-button")).toBe("Aus");
      expectTexts(fixture, "cube-paginator", ["1 / 5", "Weiter", "Vorherige Seite"]);
    });

    it("empty text set on the component: stays empty instead of falling back", () => {
      expect(fixture.nativeElement.querySelector("cube-rating [role]")?.hasAttribute("aria-label")).toBe(false);
    });
  });
});
