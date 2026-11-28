import { Component, signal } from "@angular/core";
import { ComponentFixture, TestBed } from "@angular/core/testing";
import { LocaleService } from "../../services/locale.service";
import { PaginatorComponent } from "./paginator.component";
import { PaginatorLeftTemplateDirective, PaginatorRightTemplateDirective } from "./paginator-templates.directive";
import { PaginatorAriaLabels, PaginatorJumpToPage, PaginatorState } from "./paginator.types";

@Component({
  imports: [PaginatorComponent, PaginatorLeftTemplateDirective, PaginatorRightTemplateDirective],
  template: `<cube-paginator
    [totalRecords]="total()"
    [(rows)]="rows"
    [(first)]="first"
    [rowsPerPageOptions]="rowsPerPageOptions()"
    [pageLinkSize]="pageLinkSize()"
    [showCurrentPageReport]="showReport()"
    [jumpToPage]="jumpToPage()"
    [alwaysShow]="alwaysShow()"
    [ariaLabels]="ariaLabels()"
    [locale]="locale()"
    (pageChange)="events.push($event)">
    @if (withTemplates()) {
      <ng-template cubePaginatorLeft let-state="state"
        ><span class="left">Page {{ state.page + 1 }}</span></ng-template
      >
      <ng-template cubePaginatorRight let-state
        ><span class="right">{{ state.pageCount }} pages</span></ng-template
      >
    }
  </cube-paginator>`,
})
class HostComponent {
  public readonly total = signal(95);
  public readonly rows = signal(10);
  public readonly first = signal(0);
  public readonly rowsPerPageOptions = signal<number[] | null>(null);
  public readonly pageLinkSize = signal(5);
  public readonly showReport = signal(false);
  public readonly jumpToPage = signal<PaginatorJumpToPage>(null);
  public readonly alwaysShow = signal(true);
  public readonly ariaLabels = signal<Partial<PaginatorAriaLabels>>({});
  public readonly locale = signal<string | null>(null);
  public readonly withTemplates = signal(false);
  public readonly events: PaginatorState[] = [];
}

describe("PaginatorComponent", () => {
  let fixture: ComponentFixture<HostComponent>;
  let host: HostComponent;

  const query = <E extends HTMLElement>(selector: string): E => fixture.nativeElement.querySelector(selector);
  const pageButtons = (): HTMLButtonElement[] => Array.from(fixture.nativeElement.querySelectorAll(".cube-paginator__page"));
  const pageLabels = (): string[] => pageButtons().map((button) => button.textContent!.trim());
  const paginator = (): PaginatorComponent => fixture.debugElement.children[0].componentInstance as PaginatorComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HostComponent] }).compileComponents();
    fixture = TestBed.createComponent(HostComponent);
    host = fixture.componentInstance;
    await fixture.whenStable();
  });

  describe("[(first)]", () => {
    it("first page: renders the links from page 1 and disables the way back", () => {
      expect(pageLabels()).toEqual(["1", "2", "3", "4", "5"]);
      expect(pageButtons()[0].getAttribute("aria-current")).toBe("page");
      expect(query<HTMLButtonElement>(".cube-paginator__first").disabled).toBe(true);
      expect(query<HTMLButtonElement>(".cube-paginator__prev").disabled).toBe(true);
    });

    it("middle page: renders the links around it and marks it", async () => {
      host.first.set(50);
      await fixture.whenStable();
      expect(pageLabels()).toEqual(["4", "5", "6", "7", "8"]);
      expect(pageButtons()[2].getAttribute("aria-current")).toBe("page");
    });

    it("last page: renders the links up to it and disables the way forward", async () => {
      host.first.set(90);
      await fixture.whenStable();
      expect(pageLabels()).toEqual(["6", "7", "8", "9", "10"]);
      expect(query<HTMLButtonElement>(".cube-paginator__next").disabled).toBe(true);
      expect(query<HTMLButtonElement>(".cube-paginator__last").disabled).toBe(true);
    });
  });

  describe("click", () => {
    it("next button: moves one page forward and emits the new state", async () => {
      query<HTMLButtonElement>(".cube-paginator__next").click();
      await fixture.whenStable();
      expect(host.first()).toBe(10);
      expect(host.events).toEqual([{ first: 10, rows: 10, page: 1, pageCount: 10 }]);
    });

    it("last button: jumps to the last page", async () => {
      query<HTMLButtonElement>(".cube-paginator__last").click();
      await fixture.whenStable();
      expect(host.first()).toBe(90);
    });

    it("prev button: moves one page back", async () => {
      host.first.set(90);
      await fixture.whenStable();

      query<HTMLButtonElement>(".cube-paginator__prev").click();
      await fixture.whenStable();
      expect(host.first()).toBe(80);
    });

    it("page button: jumps to that page", async () => {
      host.first.set(80);
      await fixture.whenStable();

      pageButtons()[0].click();
      await fixture.whenStable();
      expect(host.first()).toBe(50);
    });

    it("first button: jumps to the first page", async () => {
      host.first.set(50);
      await fixture.whenStable();

      query<HTMLButtonElement>(".cube-paginator__first").click();
      await fixture.whenStable();
      expect(host.first()).toBe(0);
    });
  });

  describe("(pageChange)", () => {
    it("every kind of navigation button: emits once per click", async () => {
      query<HTMLButtonElement>(".cube-paginator__next").click();
      await fixture.whenStable();
      query<HTMLButtonElement>(".cube-paginator__last").click();
      await fixture.whenStable();
      query<HTMLButtonElement>(".cube-paginator__prev").click();
      await fixture.whenStable();
      pageButtons()[0].click();
      await fixture.whenStable();
      query<HTMLButtonElement>(".cube-paginator__first").click();
      await fixture.whenStable();
      expect(host.events).toHaveLength(5);
    });

    it("button of the current page: stays silent", async () => {
      pageButtons()[0].click();
      await fixture.whenStable();
      expect(host.events).toHaveLength(0);
    });

    it("first clamped after totalRecords or rows shrink: stays silent", async () => {
      host.first.set(90);
      await fixture.whenStable();

      host.total.set(45);
      await fixture.whenStable();
      host.rows.set(50);
      await fixture.whenStable();
      expect(host.events).toHaveLength(0);
    });
  });

  describe("[showCurrentPageReport]", () => {
    beforeEach(async () => {
      host.showReport.set(true);
      host.first.set(90);
      await fixture.whenStable();
    });

    it("last page: reports its records", () => {
      expect(query(".cube-paginator__report").textContent!.trim()).toBe("91 - 95 of 95");
    });

    it("no records: reports zeros", async () => {
      host.total.set(0);
      await fixture.whenStable();
      expect(query(".cube-paginator__report").textContent!.trim()).toBe("0 - 0 of 0");
    });
  });

  describe("[locale]", () => {
    beforeEach(() => {
      host.showReport.set(true);
      host.total.set(12345);
    });

    it("de-DE: formats the report numbers with its separator", async () => {
      host.locale.set("de-DE");
      await fixture.whenStable();
      expect(query(".cube-paginator__report").textContent!.trim()).toBe("1 - 10 of 12.345");
    });

    it("en-US: formats the report numbers with its separator", async () => {
      host.locale.set("en-US");
      await fixture.whenStable();
      expect(query(".cube-paginator__report").textContent!.trim()).toBe("1 - 10 of 12,345");
    });

    it("invalid tag: formats the report numbers with the runtime default", async () => {
      host.locale.set("not a locale");
      await fixture.whenStable();
      expect(query(".cube-paginator__report").textContent!.trim()).toBe(`1 - 10 of ${new Intl.NumberFormat().format(12345)}`);
    });

    // de-CH groups with an apostrophe, unlike the default of any machine these tests run on in English or German.
    it("null with a locale set through LocaleService: formats the report numbers with that locale", async () => {
      TestBed.inject(LocaleService).use("de-CH");
      await fixture.whenStable();
      expect(query(".cube-paginator__report").textContent!.trim()).toBe(`1 - 10 of ${new Intl.NumberFormat("de-CH").format(12345)}`);
      expect(new Intl.NumberFormat("de-CH").format(12345)).not.toBe(new Intl.NumberFormat().format(12345));
    });

    it("own tag with a locale set through LocaleService: keeps its own", async () => {
      TestBed.inject(LocaleService).use("de-DE");
      host.locale.set("en-US");
      await fixture.whenStable();
      expect(query(".cube-paginator__report").textContent!.trim()).toBe("1 - 10 of 12,345");
    });
  });

  describe("[rowsPerPageOptions]", () => {
    let options: HTMLElement[];

    beforeEach(async () => {
      host.rowsPerPageOptions.set([10, 25, 50]);
      host.first.set(60);
      await fixture.whenStable();

      query<HTMLButtonElement>(".cube-paginator__rows-select .cube-select__trigger").click();
      await fixture.whenStable();
      options = Array.from(fixture.nativeElement.querySelectorAll(".cube-select__option"));
    });

    it("opened select: lists the options", () => {
      expect(options.map((option) => option.textContent!.trim())).toEqual(["10", "25", "50"]);
    });

    it("option click: changes the page size and keeps the first record visible", async () => {
      options[1].click();
      await fixture.whenStable();

      expect(host.rows()).toBe(25);
      expect(host.events.at(-1)).toEqual({ first: 50, rows: 25, page: 2, pageCount: 4 });
      // Record 60 is now on page 3 (first 50).
      expect(host.first()).toBe(50);
    });
  });

  describe("changeRows()", () => {
    it("rows equal to the total: returns to the only page", async () => {
      host.total.set(20);
      host.first.set(10);
      await fixture.whenStable();

      paginator().changeRows(20);
      await fixture.whenStable();
      expect(host.first()).toBe(0);
      expect(host.events.at(-1)).toEqual({ first: 0, rows: 20, page: 0, pageCount: 1 });
    });
  });

  describe("[totalRecords]", () => {
    beforeEach(async () => {
      host.first.set(90);
      await fixture.whenStable();
    });

    it("smaller than first: clamps first to the last page", async () => {
      host.total.set(45);
      await fixture.whenStable();
      expect(host.first()).toBe(40);
      expect(pageButtons().at(-1)!.getAttribute("aria-current")).toBe("page");
    });

    it("0 while the records load: keeps first", async () => {
      host.total.set(0);
      await fixture.whenStable();
      expect(host.first()).toBe(90);
    });

    it("smaller than first after 0: clamps first to the last page", async () => {
      host.total.set(0);
      await fixture.whenStable();

      host.total.set(45);
      await fixture.whenStable();
      expect(host.first()).toBe(40);
    });
  });

  describe("[(rows)]", () => {
    it("page count that shrinks below first: clamps first to the last page", async () => {
      host.first.set(90);
      await fixture.whenStable();
      host.rows.set(50);
      await fixture.whenStable();
      expect(host.first()).toBe(50);
    });
  });

  describe('[jumpToPage]="input"', () => {
    let input: HTMLInputElement;

    beforeEach(async () => {
      host.jumpToPage.set("input");
      await fixture.whenStable();
      input = query<HTMLInputElement>(".cube-paginator__jump-input");
    });

    it("by default: renders a labelled number input instead of the dropdown", () => {
      expect(query(".cube-paginator__jump-select")).toBeNull();
      expect(input.type).toBe("number");
      expect(query<HTMLLabelElement>(".cube-paginator__jump-label").htmlFor).toBe(input.id);
    });

    it("page in range: jumps to it", async () => {
      input.value = "7";
      input.dispatchEvent(new Event("change"));
      await fixture.whenStable();
      expect(host.first()).toBe(60);
    });

    it("fractional page: jumps to the start of the page it lies on and corrects the input", async () => {
      input.value = "2.5";
      input.dispatchEvent(new Event("change"));
      await fixture.whenStable();

      expect(host.first()).toBe(10);
      expect(input.value).toBe("2");
    });

    it("page beyond the last one: jumps to the last page and corrects the input", async () => {
      input.value = "99";
      input.dispatchEvent(new Event("change"));
      await fixture.whenStable();
      expect(host.first()).toBe(90);
      expect(input.value).toBe("10");
    });
  });

  describe('[jumpToPage]="dropdown"', () => {
    beforeEach(async () => {
      host.jumpToPage.set("dropdown");
      await fixture.whenStable();
    });

    it("by default: renders the dropdown with the current page instead of the input", () => {
      expect(query(".cube-paginator__jump-input")).toBeNull();
      expect(query(".cube-paginator__jump-select .cube-select__value").textContent!.trim()).toBe("1");
    });

    it("opened dropdown: lists every page", async () => {
      query<HTMLButtonElement>(".cube-paginator__jump-select .cube-select__trigger").click();
      await fixture.whenStable();
      const options: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll(".cube-select__option"));

      expect(options).toHaveLength(10);
    });

    it("option click: jumps to the page", async () => {
      query<HTMLButtonElement>(".cube-paginator__jump-select .cube-select__trigger").click();
      await fixture.whenStable();
      const options: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll(".cube-select__option"));

      options[2].click();
      await fixture.whenStable();
      expect(host.first()).toBe(20);
      expect(host.events.at(-1)).toEqual({ first: 20, rows: 10, page: 2, pageCount: 10 });
    });

    it("first set from outside: shows the new page", async () => {
      host.first.set(90);
      await fixture.whenStable();
      expect(query(".cube-paginator__jump-select .cube-select__value").textContent!.trim()).toBe("10");
    });
  });

  describe("cubePaginatorLeft", () => {
    it("by default: renders the current state at the start of the bar", async () => {
      host.withTemplates.set(true);
      host.first.set(30);
      await fixture.whenStable();
      expect(query(".cube-paginator__left .left").textContent).toBe("Page 4");
      expect(query(".cube-paginator__nav").firstElementChild!.classList).toContain("cube-paginator__left");
    });
  });

  describe("cubePaginatorRight", () => {
    it("by default: renders the current state at the end of the bar", async () => {
      host.withTemplates.set(true);
      host.first.set(30);
      await fixture.whenStable();
      expect(query(".cube-paginator__right .right").textContent).toBe("10 pages");
      expect(query(".cube-paginator__nav").lastElementChild!.classList).toContain("cube-paginator__right");
    });
  });

  describe("[ariaLabels]", () => {
    it("partial overrides: replaces those labels and keeps the defaults", async () => {
      host.ariaLabels.set({ next: "Weiter", page: "Seite {page}" });
      await fixture.whenStable();
      expect(query(".cube-paginator__next").getAttribute("aria-label")).toBe("Weiter");
      expect(query(".cube-paginator__prev").getAttribute("aria-label")).toBe("Previous page");
      expect(pageButtons()[1].getAttribute("aria-label")).toBe("Seite 2");
    });
  });

  describe("[alwaysShow]", () => {
    beforeEach(async () => {
      host.total.set(5);
      await fixture.whenStable();
    });

    it("true with a single page: renders the bar", () => {
      expect(query(".cube-paginator__nav")).not.toBeNull();
    });

    it("false with a single page: hides itself", async () => {
      host.alwaysShow.set(false);
      await fixture.whenStable();
      expect(query(".cube-paginator__nav")).toBeNull();
      expect(query("cube-paginator").classList).toContain("cube-paginator--hidden");
    });
  });

  describe("[pageLinkSize]", () => {
    beforeEach(async () => {
      host.pageLinkSize.set(3);
      await fixture.whenStable();
    });

    it("below the page count: limits the links to it", () => {
      expect(pageLabels()).toEqual(["1", "2", "3"]);
    });

    it("above the page count: limits the links to the page count", async () => {
      host.total.set(15);
      await fixture.whenStable();
      expect(pageLabels()).toEqual(["1", "2"]);
    });
  });
});
