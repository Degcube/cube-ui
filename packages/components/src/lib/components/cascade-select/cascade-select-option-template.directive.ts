/* eslint-disable @typescript-eslint/no-unused-vars -- template context guards only use their parameters as types */
import { Directive, TemplateRef, inject, input } from "@angular/core";
import { CascadeOption, CascadeSelectOptionTemplateContext } from "./cascade-select.types";

@Directive({ selector: "ng-template[cubeCascadeSelectOption]" })
export class CascadeSelectOptionTemplateDirective<T = unknown> {
  public readonly template = inject<TemplateRef<CascadeSelectOptionTemplateContext<T>>>(TemplateRef);

  /**
   * Type carrier, never read at runtime: bind the same `options` as on the select so the context is typed.
   * The context holds the `CascadeOption<T>` as `$implicit` and `option`, its zero-based `level`, `group` for options with a sub-level and `selected`.
   */
  public readonly options = input<readonly CascadeOption<T>[] | undefined>(undefined, { alias: "cubeCascadeSelectOptionOf" });

  public static ngTemplateContextGuard<T>(
    _directive: CascadeSelectOptionTemplateDirective<T>,
    _context: unknown,
  ): _context is CascadeSelectOptionTemplateContext<T> {
    return true;
  }
}
