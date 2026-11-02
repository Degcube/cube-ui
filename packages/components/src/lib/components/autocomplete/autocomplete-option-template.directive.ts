/* eslint-disable @typescript-eslint/no-unused-vars -- template context guards only use their parameters as types */
import { Directive, TemplateRef, inject, input } from "@angular/core";
import { SelectOption } from "../../interfaces/select-option";
import { AutoCompleteOptionTemplateContext } from "./autocomplete.types";

@Directive({ selector: "ng-template[cubeAutoCompleteOption]" })
export class AutoCompleteOptionTemplateDirective<T = unknown> {
  public readonly template = inject<TemplateRef<AutoCompleteOptionTemplateContext<T>>>(TemplateRef);

  /**
   * Type carrier, never read at runtime: bind the `suggestions` array so the context is typed.
   * The context holds the `SelectOption<T>` as `$implicit` and `option`, its zero-based `index` and `selected`.
   */
  public readonly options = input<readonly SelectOption<T>[] | undefined>(undefined, { alias: "cubeAutoCompleteOptionOf" });

  public static ngTemplateContextGuard<T>(
    _directive: AutoCompleteOptionTemplateDirective<T>,
    _context: unknown,
  ): _context is AutoCompleteOptionTemplateContext<T> {
    return true;
  }
}
