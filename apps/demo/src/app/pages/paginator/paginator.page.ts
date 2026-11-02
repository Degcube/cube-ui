import { JsonPipe } from "@angular/common";
import { ChangeDetectionStrategy, Component, computed, signal } from "@angular/core";
import { ButtonComponent, PAGINATOR_TEMPLATE_DIRECTIVES, PaginatorAriaLabels, PaginatorComponent, PaginatorState } from "@cube-ui/components";

@Component({
  selector: "cube-paginator-page",
  imports: [JsonPipe, ButtonComponent, PaginatorComponent, PAGINATOR_TEMPLATE_DIRECTIVES],
  templateUrl: "./paginator.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PaginatorPage {
  protected readonly first = signal(0);
  protected readonly rows = signal(10);
  protected readonly lastEvent = signal<PaginatorState | null>(null);
  protected readonly page = computed(() => Math.floor(this.first() / this.rows()) + 1);

  protected readonly items = Array.from({ length: 120 }, (_, index) => `Item ${index + 1}`);
  protected readonly visibleItems = computed(() => this.items.slice(this.first(), this.first() + this.rows()));

  /** Shrinking dataset: `first` is clamped to the last page without a pageChange. */
  protected readonly shrinkingTotal = signal(95);
  protected readonly shrinkingFirst = signal(90);

  protected readonly germanLabels: Partial<PaginatorAriaLabels> = {
    first: "Erste Seite",
    previous: "Vorherige Seite",
    next: "Nächste Seite",
    last: "Letzte Seite",
    page: "Seite {page}",
    rowsPerPage: "Zeilen pro Seite",
    jumpToPage: "Gehe zu Seite",
  };

  protected shrink(): void {
    this.shrinkingTotal.update((total) => Math.max(0, total - 30));
  }

  protected grow(): void {
    this.shrinkingTotal.update((total) => total + 30);
  }
}
