/* eslint-disable @typescript-eslint/no-unused-vars -- template context guards only use their parameters as types */
import { Directive, TemplateRef, inject, input } from "@angular/core";
import { DialogContentContext, DialogTemplateContext } from "../../interfaces/dialog";
import { registerWithFrame } from "./dialog.helpers";

@Directive({ selector: "ng-template[cubeDialogHeader]" })
export class DialogHeaderTemplateDirective {
  public readonly template = inject<TemplateRef<DialogTemplateContext>>(TemplateRef);

  constructor() {
    registerWithFrame("headerTemplate", this.template);
  }

  public static ngTemplateContextGuard(_directive: DialogHeaderTemplateDirective, _context: unknown): _context is DialogTemplateContext {
    return true;
  }
}

@Directive({ selector: "ng-template[cubeDialogFooter]" })
export class DialogFooterTemplateDirective {
  public readonly template = inject<TemplateRef<DialogTemplateContext>>(TemplateRef);

  constructor() {
    registerWithFrame("footerTemplate", this.template);
  }

  public static ngTemplateContextGuard(_directive: DialogFooterTemplateDirective, _context: unknown): _context is DialogTemplateContext {
    return true;
  }
}

@Directive({ selector: "ng-template[cubeDialogContent]" })
export class DialogContentTemplateDirective<TResult = unknown, TData = unknown> {
  public readonly template = inject<TemplateRef<DialogContentContext<TResult, TData>>>(TemplateRef);

  /** Type carrier for `dialog.data`; the bound value itself is not used. */
  public readonly dataType = input<TData | undefined>(undefined, { alias: "cubeDialogContentOf" });

  public static ngTemplateContextGuard<TResult, TData>(
    _directive: DialogContentTemplateDirective<TResult, TData>,
    _context: unknown,
  ): _context is DialogContentContext<TResult, TData> {
    return true;
  }
}
