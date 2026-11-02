/* eslint-disable @typescript-eslint/no-unused-vars -- template context guards only use their parameters as types */
import { Directive, TemplateRef, inject, input } from "@angular/core";
import { TableCellContext, TableEditorContext, TableEmptyContext, TableFooterContext, TableHeaderContext, TableRowContext } from "./table.types";

@Directive({ selector: "ng-template[cubeTableCell]" })
export class TableCellTemplateDirective<T extends object = object, F extends string = string> {
  public readonly template = inject<TemplateRef<TableCellContext<T>>>(TemplateRef);

  /** `TableColumn.field` of the column this template renders. A `cellTemplate` on the column wins over it. */
  public readonly field = input.required<F>({ alias: "cubeTableCell" });
  /** Type carrier: bind the rows so `let-row` gets the row type and `let-value` the type of the field. Without it they are `object` and `unknown`. */
  public readonly rows = input<readonly T[] | undefined>(undefined, { alias: "cubeTableCellOf" });

  public static ngTemplateContextGuard<T extends object, F extends string>(
    _directive: TableCellTemplateDirective<T, F>,
    _context: unknown,
  ): _context is TableCellContext<T, F> {
    return true;
  }
}

@Directive({ selector: "ng-template[cubeTableHeader]" })
export class TableHeaderTemplateDirective<T extends object = object> {
  public readonly template = inject<TemplateRef<TableHeaderContext<T>>>(TemplateRef);

  /** `TableColumn.field` of the column whose header this template fills. A `headerTemplate` on the column wins over it. */
  public readonly field = input.required<string>({ alias: "cubeTableHeader" });
  /** Type carrier: bind the rows so `column` is typed. The value itself is not read. */
  public readonly rows = input<readonly T[] | undefined>(undefined, { alias: "cubeTableHeaderOf" });

  public static ngTemplateContextGuard<T extends object>(_directive: TableHeaderTemplateDirective<T>, _context: unknown): _context is TableHeaderContext<T> {
    return true;
  }
}

@Directive({ selector: "ng-template[cubeTableExpansion]" })
export class TableExpansionTemplateDirective<T extends object = object> {
  public readonly template = inject<TemplateRef<TableRowContext<T>>>(TemplateRef);

  /** Only carries the row type for `let-row`; nothing reads the bound value. */
  public readonly rows = input<readonly T[] | undefined>(undefined, { alias: "cubeTableExpansionOf" });

  public static ngTemplateContextGuard<T extends object>(_directive: TableExpansionTemplateDirective<T>, _context: unknown): _context is TableRowContext<T> {
    return true;
  }
}

@Directive({ selector: "ng-template[cubeTableRowToggler]" })
export class TableRowTogglerTemplateDirective<T extends object = object> {
  public readonly template = inject<TemplateRef<TableRowContext<T>>>(TemplateRef);

  /** Binding the rows here types `let-row`. The bound value is never read. */
  public readonly rows = input<readonly T[] | undefined>(undefined, { alias: "cubeTableRowTogglerOf" });

  public static ngTemplateContextGuard<T extends object>(_directive: TableRowTogglerTemplateDirective<T>, _context: unknown): _context is TableRowContext<T> {
    return true;
  }
}

@Directive({ selector: "ng-template[cubeTableEditor]" })
export class TableEditorTemplateDirective<T extends object = object, F extends string = string> {
  public readonly template = inject<TemplateRef<TableEditorContext<T>>>(TemplateRef);

  /** Column field this editor belongs to. Empty makes it the fallback for every editable column without an editor of its own. */
  public readonly field = input<F | "">("", { alias: "cubeTableEditor" });
  /** Type carrier for `let-row` and `column`: bind the rows, the value itself is not read. */
  public readonly rows = input<readonly T[] | undefined>(undefined, { alias: "cubeTableEditorOf" });

  public static ngTemplateContextGuard<T extends object, F extends string>(
    _directive: TableEditorTemplateDirective<T, F>,
    _context: unknown,
  ): _context is TableEditorContext<T, F> {
    return true;
  }
}

@Directive({ selector: "ng-template[cubeTableEmpty]" })
export class TableEmptyTemplateDirective {
  public readonly template = inject<TemplateRef<TableEmptyContext>>(TemplateRef);

  public static ngTemplateContextGuard(_directive: TableEmptyTemplateDirective, _context: unknown): _context is TableEmptyContext {
    return true;
  }
}

@Directive({ selector: "ng-template[cubeTableCaption]" })
export class TableCaptionTemplateDirective {
  public readonly template = inject<TemplateRef<void>>(TemplateRef);
}

@Directive({ selector: "ng-template[cubeTableSummary]" })
export class TableSummaryTemplateDirective {
  public readonly template = inject<TemplateRef<void>>(TemplateRef);
}

@Directive({ selector: "ng-template[cubeTableFooter]" })
export class TableFooterTemplateDirective<T extends object = object> {
  public readonly template = inject<TemplateRef<TableFooterContext<T>>>(TemplateRef);

  /** Binding the rows here types the columns in the template context. The bound value is never read. */
  public readonly rows = input<readonly T[] | undefined>(undefined, { alias: "cubeTableFooterOf" });

  public static ngTemplateContextGuard<T extends object>(_directive: TableFooterTemplateDirective<T>, _context: unknown): _context is TableFooterContext<T> {
    return true;
  }
}

export const TABLE_TEMPLATE_DIRECTIVES = [
  TableCellTemplateDirective,
  TableHeaderTemplateDirective,
  TableExpansionTemplateDirective,
  TableRowTogglerTemplateDirective,
  TableEditorTemplateDirective,
  TableEmptyTemplateDirective,
  TableCaptionTemplateDirective,
  TableSummaryTemplateDirective,
  TableFooterTemplateDirective,
] as const;
