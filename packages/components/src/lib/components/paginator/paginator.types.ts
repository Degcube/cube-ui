/** Payload of `pageChange` and context of the `cubePaginatorLeft` / `cubePaginatorRight` templates. */
export interface PaginatorState {
  /** Index of the first record on the page. */
  first: number;
  rows: number;
  /** Zero based page index. */
  page: number;
  pageCount: number;
}

export type PaginatorJumpToPage = "input" | "dropdown" | null;

export interface PaginatorAriaLabels {
  navigation: string;
  first: string;
  previous: string;
  next: string;
  last: string;
  page: string;
  rowsPerPage: string;
  jumpToPage: string;
}

/** Template context of `cubePaginatorLeft` / `cubePaginatorRight`. */
export interface PaginatorTemplateContext {
  $implicit: PaginatorState;
  state: PaginatorState;
}
