/* eslint-disable @typescript-eslint/no-unused-vars -- template context guards only use their parameters as types */
import { Directive, TemplateRef, inject } from "@angular/core";
import { DatePickerDateTemplateContext, DatePickerPanelTemplateContext } from "./date-picker.types";

@Directive({ selector: "ng-template[cubeDatePickerDate]" })
export class DatePickerDateTemplateDirective {
  public readonly template = inject<TemplateRef<DatePickerDateTemplateContext>>(TemplateRef);

  public static ngTemplateContextGuard(_directive: DatePickerDateTemplateDirective, _context: unknown): _context is DatePickerDateTemplateContext {
    return true;
  }
}

@Directive({ selector: "ng-template[cubeDatePickerHeader]" })
export class DatePickerHeaderTemplateDirective {
  public readonly template = inject<TemplateRef<DatePickerPanelTemplateContext>>(TemplateRef);

  public static ngTemplateContextGuard(_directive: DatePickerHeaderTemplateDirective, _context: unknown): _context is DatePickerPanelTemplateContext {
    return true;
  }
}

@Directive({ selector: "ng-template[cubeDatePickerFooter]" })
export class DatePickerFooterTemplateDirective {
  public readonly template = inject<TemplateRef<DatePickerPanelTemplateContext>>(TemplateRef);

  public static ngTemplateContextGuard(_directive: DatePickerFooterTemplateDirective, _context: unknown): _context is DatePickerPanelTemplateContext {
    return true;
  }
}
