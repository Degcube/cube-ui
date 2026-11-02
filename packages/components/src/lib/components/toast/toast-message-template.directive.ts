/* eslint-disable @typescript-eslint/no-unused-vars -- template context guards only use their parameters as types */
import { Directive, TemplateRef, inject } from "@angular/core";
import { ToastTemplateContext } from "../../interfaces/toast-message";

@Directive({ selector: "ng-template[cubeToastMessage]" })
export class ToastMessageTemplateDirective {
  public readonly template = inject<TemplateRef<ToastTemplateContext>>(TemplateRef);

  public static ngTemplateContextGuard(_directive: ToastMessageTemplateDirective, _context: unknown): _context is ToastTemplateContext {
    return true;
  }
}
