import { NgTemplateOutlet } from "@angular/common";
import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  ViewEncapsulation,
  computed,
  contentChild,
  effect,
  inject,
  input,
  model,
  output,
} from "@angular/core";
import { FormControl, ReactiveFormsModule } from "@angular/forms";
import { SelectOption } from "../../interfaces/select-option";
import { CubeTexts } from "../../interfaces/texts";
import { LocaleService } from "../../services/locale.service";
import { TextsService } from "../../services/texts.service";
import { IconComponent } from "../icon/icon.component";
import { SelectComponent } from "../select/select.component";
import { PaginatorLeftTemplateDirective, PaginatorRightTemplateDirective } from "./paginator-templates.directive";
import { PaginatorAriaLabels, PaginatorJumpToPage, PaginatorState, PaginatorTemplateContext } from "./paginator.types";

let nextId = 0;

@Component({
  selector: "cube-paginator",
  imports: [NgTemplateOutlet, IconComponent, ReactiveFormsModule, SelectComponent],
  templateUrl: "./paginator.component.html",
  styleUrl: "./paginator.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: "cube-paginator",
    "[class.cube-paginator--hidden]": "!visible()",
  },
})
export class PaginatorComponent {
  private readonly _texts = inject(TextsService).texts;
  private readonly _appLocale = inject(LocaleService).locale;

  /** Records across all pages, decides the page count. `0` leaves no pages and keeps `first`, as the records may still be loading. */
  public readonly totalRecords = input<number>(0);
  /** Records per page, below 1 it counts as 1. The rows select writes it back, and a smaller page count pulls `first` onto the last page. */
  public readonly rows = model<number>(10);
  /**
   * Zero-based index of the first record on the page. Any index inside a page selects that page.
   * Bind it two-way: with records present, a value past the last page is pulled back to that page without `pageChange`.
   */
  public readonly first = model<number>(0);
  /** Page sizes for a select that changes `rows`. `null` or an empty list shows no select. */
  public readonly rowsPerPageOptions = input<number[] | null>(null);
  /** Most page buttons shown at once, current page included and centred where possible. Below 1 shows one. */
  public readonly pageLinkSize = input<number>(5);
  /** Adds the buttons that jump to the first and the last page. */
  public readonly showFirstLastIcon = input<boolean>(true);
  /** Shows the numbered page buttons. `false` leaves only the arrow buttons. */
  public readonly showPageLinks = input<boolean>(true);
  /** Adds the text of `currentPageReportTemplate` after the navigation buttons. */
  public readonly showCurrentPageReport = input<boolean>(false);
  /**
   * Text of the page report with the tokens `{first}`, `{last}`, `{totalRecords}`, `{currentPage}`, `{totalPages}` and `{rows}`.
   * Numbers are formatted with `locale`, and only the first occurrence of a token is replaced.
   * `null` takes the text of the current language from `TextsService`.
   */
  public readonly currentPageReportTemplate = input<string | null>(null);
  /** Adds a way to jump to a page: `input` is a number field that commits on change or Enter, `dropdown` lists every page, `null` adds nothing. */
  public readonly jumpToPage = input<PaginatorJumpToPage>(null);
  /** Keeps the paginator visible with a single page. */
  public readonly alwaysShow = input<boolean>(true);
  /** Overrides for the button names and the visible rows and jump labels. `{page}` in `page` stands for the 1-based page number. */
  public readonly ariaLabels = input<Partial<PaginatorAriaLabels>>({});
  /**
   * BCP 47 tag for the numbers in the page report, the rows select and the page dropdown, not the page buttons.
   * `null` takes the locale set through `LocaleService`, which is the one of the browser unless the application chose another. An invalid tag uses the runtime default.
   */
  public readonly locale = input<string | null>(null);

  /** Fires with the new state after a control, `changePage()` or `changeRows()` moved it, not when `first` or `rows` change from outside or get clamped. */
  public readonly pageChange = output<PaginatorState>();

  protected readonly id = `cube-paginator-${nextId++}`;
  protected readonly pageCount = computed<number>(() => Math.ceil(this.totalRecords() / Math.max(1, this.rows())));
  protected readonly page = computed<number>(() =>
    Math.min(Math.max(0, Math.floor(this.first() / Math.max(1, this.rows()))), Math.max(0, this.pageCount() - 1)),
  );
  protected readonly visible = computed<boolean>(() => this.alwaysShow() || this.pageCount() > 1);
  protected readonly isFirst = computed<boolean>(() => this.page() <= 0);
  protected readonly isLast = computed<boolean>(() => this.page() >= this.pageCount() - 1);
  protected readonly labels = computed<CubeTexts["paginator"]>(() => ({ ...this._texts().paginator, ...this.ariaLabels() }));
  /** Current state: payload of `pageChange` and context of the left/right templates. */
  protected readonly state = computed<PaginatorState>(() => ({ first: this.first(), rows: this.rows(), page: this.page(), pageCount: this.pageCount() }));
  protected readonly templateContext = computed<PaginatorTemplateContext>(() => ({ $implicit: this.state(), state: this.state() }));
  /** Zero based page indexes of the visible page links. */
  protected readonly pageLinks = computed<number[]>(() => {
    const count = this.pageCount();
    const size = Math.max(1, Math.min(this.pageLinkSize(), count));
    const start = Math.max(0, Math.min(this.page() - Math.floor(size / 2), count - size));

    return Array.from({ length: size }, (_, index) => start + index);
  });
  protected readonly report = computed<string>(() => {
    const total = this.totalRecords();
    const rows = Math.max(1, this.rows());
    const first = total === 0 ? 0 : this.page() * rows + 1;
    const last = Math.min(total, this.page() * rows + rows);

    const format = (value: number): string => this._numberFormat().format(value);

    return (this.currentPageReportTemplate() ?? this.labels().report)
      .replace("{first}", format(first))
      .replace("{last}", format(last))
      .replace("{totalRecords}", format(total))
      .replace("{currentPage}", format(total === 0 ? 0 : this.page() + 1))
      .replace("{totalPages}", format(this.pageCount()))
      .replace("{rows}", format(rows));
  });
  protected readonly rowsOptions = computed<SelectOption<number>[]>(() =>
    (this.rowsPerPageOptions() ?? []).map((rows) => ({ label: this._numberFormat().format(rows), value: rows })),
  );
  protected readonly pageOptions = computed<SelectOption<number>[]>(() =>
    Array.from({ length: this.pageCount() }, (_, index) => ({ label: this._numberFormat().format(index + 1), value: index })),
  );
  protected readonly rowsControl = new FormControl<number | null>(null);
  protected readonly pageControl = new FormControl<number | null>(null);
  protected readonly leftTemplate = computed<TemplateRef<PaginatorTemplateContext> | undefined>(() => this._leftTemplateDirective()?.template);
  protected readonly rightTemplate = computed<TemplateRef<PaginatorTemplateContext> | undefined>(() => this._rightTemplateDirective()?.template);

  private readonly _leftTemplateDirective = contentChild(PaginatorLeftTemplateDirective);
  private readonly _rightTemplateDirective = contentChild(PaginatorRightTemplateDirective);
  private readonly _numberFormat = computed<Intl.NumberFormat>(() => {
    try {
      return new Intl.NumberFormat(this.locale() ?? this._appLocale() ?? undefined);
    } catch {
      return new Intl.NumberFormat();
    }
  });

  constructor() {
    // `first` must point at an existing page: clamp when totalRecords or rows shrink. Not a user action, so no pageChange.
    // With no records yet there is nothing to point at, and a lazy table has already requested the page that `first` names.
    effect(() => {
      const rows = Math.max(1, this.rows());
      const lastPageFirst = (this.pageCount() - 1) * rows;

      if (this.pageCount() > 0 && this.first() > lastPageFirst)
        this.first.set(lastPageFirst);
    });

    effect(() => this.rowsControl.setValue(this.rows()));
    effect(() => this.pageControl.setValue(this.page()));
  }

  /** Navigates to a zero based page index (clamped, a fraction rounded down) and emits `pageChange`. */
  public changePage(page: number): void {
    const target = Math.max(0, Math.min(Math.floor(page), Math.max(0, this.pageCount() - 1)));
    const first = target * Math.max(1, this.rows());

    if (first === this.first())
      return;

    this.first.set(first);
    this._emit();
  }

  /** Changes the page size, keeping the current first record on a valid page, and emits `pageChange`. */
  public changeRows(rows: number): void {
    const size = Math.max(1, rows);
    const lastPageFirst = Math.max(0, Math.ceil(this.totalRecords() / size) - 1) * size;
    const first = Math.min(Math.floor(this.first() / size) * size, lastPageFirst);

    this.rows.set(rows);
    this.first.set(first);
    this._emit();
  }

  protected pageLabel(page: number): string {
    return this.labels().page.replace("{page}", String(page + 1));
  }

  protected onJumpToPage(event: Event): void {
    const field = event.target as HTMLInputElement;
    const page = Number(field.value);

    if (Number.isFinite(page) && page >= 1) {
      this.changePage(page - 1);
    }

    field.value = String(this.page() + 1);
  }

  private _emit(): void {
    this.pageChange.emit(this.state());
  }
}
