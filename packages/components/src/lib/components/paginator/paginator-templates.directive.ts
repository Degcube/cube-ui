/* eslint-disable @typescript-eslint/no-unused-vars -- template context guards only use their parameters as types */
import { Directive, TemplateRef, inject } from "@angular/core";
import { PaginatorTemplateContext } from "./paginator.types";

@Directive({ selector: "ng-template[cubePaginatorLeft]" })
export class PaginatorLeftTemplateDirective {
  public readonly template = inject<TemplateRef<PaginatorTemplateContext>>(TemplateRef);

  public static ngTemplateContextGuard(_directive: PaginatorLeftTemplateDirective, _context: unknown): _context is PaginatorTemplateContext {
    return true;
  }
}

@Directive({ selector: "ng-template[cubePaginatorRight]" })
export class PaginatorRightTemplateDirective {
  public readonly template = inject<TemplateRef<PaginatorTemplateContext>>(TemplateRef);

  public static ngTemplateContextGuard(_directive: PaginatorRightTemplateDirective, _context: unknown): _context is PaginatorTemplateContext {
    return true;
  }
}

export const PAGINATOR_TEMPLATE_DIRECTIVES = [PaginatorLeftTemplateDirective, PaginatorRightTemplateDirective] as const;
