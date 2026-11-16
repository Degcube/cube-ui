import { Routes } from "@angular/router";

/** A route with `children` is a sidebar group. Its empty path keeps the page URLs flat. */
export const appRoutes: Routes = [
  { path: "", pathMatch: "full", redirectTo: "getting-started" },
  {
    path: "",
    title: "Getting started",
    children: [
      {
        path: "getting-started",
        title: "Installation",
        loadComponent: () => import("./pages/getting-started/getting-started.page").then((m) => m.GettingStartedPage),
        resolve: { sources: () => import("./pages/getting-started/getting-started.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "theming",
        title: "Theming",
        loadComponent: () => import("./pages/theming/theming.page").then((m) => m.ThemingPage),
        resolve: { sources: () => import("./pages/theming/theming.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "texts",
        title: "Texts and languages",
        loadComponent: () => import("./pages/texts/texts.page").then((m) => m.TextsPage),
        resolve: { sources: () => import("./pages/texts/texts.page.sources").then((m) => m.SOURCES) },
      },
    ],
  },
  {
    path: "",
    title: "Form",
    children: [
      {
        path: "autocomplete",
        title: "AutoComplete",
        loadComponent: () => import("./pages/autocomplete/autocomplete.page").then((m) => m.AutoCompletePage),
        resolve: { sources: () => import("./pages/autocomplete/autocomplete.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "cascade-select",
        title: "CascadeSelect",
        loadComponent: () => import("./pages/cascade-select/cascade-select.page").then((m) => m.CascadeSelectPage),
        resolve: { sources: () => import("./pages/cascade-select/cascade-select.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "checkbox",
        title: "Checkbox",
        loadComponent: () => import("./pages/checkbox/checkbox.page").then((m) => m.CheckboxPage),
        resolve: { sources: () => import("./pages/checkbox/checkbox.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "color-picker",
        title: "Color Picker",
        loadComponent: () => import("./pages/color-picker/color-picker.page").then((m) => m.ColorPickerPage),
        resolve: { sources: () => import("./pages/color-picker/color-picker.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "date-picker",
        title: "Date Picker",
        loadComponent: () => import("./pages/date-picker/date-picker.page").then((m) => m.DatePickerPage),
        resolve: { sources: () => import("./pages/date-picker/date-picker.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "editor",
        title: "Editor",
        loadComponent: () => import("./pages/editor/editor.page").then((m) => m.EditorPage),
        resolve: { sources: () => import("./pages/editor/editor.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "float-label",
        title: "Float Label",
        loadComponent: () => import("./pages/float-label/float-label.page").then((m) => m.FloatLabelPage),
        resolve: { sources: () => import("./pages/float-label/float-label.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "input-group",
        title: "Input Group",
        loadComponent: () => import("./pages/input-group/input-group.page").then((m) => m.InputGroupPage),
        resolve: { sources: () => import("./pages/input-group/input-group.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "input-mask",
        title: "Input Mask",
        loadComponent: () => import("./pages/input-mask/input-mask.page").then((m) => m.InputMaskPage),
        resolve: { sources: () => import("./pages/input-mask/input-mask.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "input-number",
        title: "Input Number",
        loadComponent: () => import("./pages/input-number/input-number.page").then((m) => m.InputNumberPage),
        resolve: { sources: () => import("./pages/input-number/input-number.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "input-otp",
        title: "Input OTP",
        loadComponent: () => import("./pages/input-otp/input-otp.page").then((m) => m.InputOtpPage),
        resolve: { sources: () => import("./pages/input-otp/input-otp.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "input-text",
        title: "Input Text",
        loadComponent: () => import("./pages/input-text/input-text.page").then((m) => m.InputTextPage),
        resolve: { sources: () => import("./pages/input-text/input-text.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "key-filter",
        title: "Key Filter",
        loadComponent: () => import("./pages/key-filter/key-filter.page").then((m) => m.KeyFilterPage),
        resolve: { sources: () => import("./pages/key-filter/key-filter.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "knob",
        title: "Knob",
        loadComponent: () => import("./pages/knob/knob.page").then((m) => m.KnobPage),
        resolve: { sources: () => import("./pages/knob/knob.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "listbox",
        title: "Listbox",
        loadComponent: () => import("./pages/listbox/listbox.page").then((m) => m.ListboxPage),
        resolve: { sources: () => import("./pages/listbox/listbox.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "multi-select",
        title: "MultiSelect",
        loadComponent: () => import("./pages/multi-select/multi-select.page").then((m) => m.MultiSelectPage),
        resolve: { sources: () => import("./pages/multi-select/multi-select.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "password",
        title: "Password",
        loadComponent: () => import("./pages/password/password.page").then((m) => m.PasswordPage),
        resolve: { sources: () => import("./pages/password/password.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "radio-button",
        title: "Radio Button",
        loadComponent: () => import("./pages/radio-button/radio-button.page").then((m) => m.RadioButtonPage),
        resolve: { sources: () => import("./pages/radio-button/radio-button.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "radio-group",
        title: "Radio Group",
        loadComponent: () => import("./pages/radio-group/radio-group.page").then((m) => m.RadioGroupPage),
        resolve: { sources: () => import("./pages/radio-group/radio-group.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "rating",
        title: "Rating",
        loadComponent: () => import("./pages/rating/rating.page").then((m) => m.RatingPage),
        resolve: { sources: () => import("./pages/rating/rating.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "select",
        title: "Select",
        loadComponent: () => import("./pages/select/select.page").then((m) => m.SelectPage),
        resolve: { sources: () => import("./pages/select/select.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "select-button",
        title: "Select Button",
        loadComponent: () => import("./pages/select-button/select-button.page").then((m) => m.SelectButtonPage),
        resolve: { sources: () => import("./pages/select-button/select-button.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "slider",
        title: "Slider",
        loadComponent: () => import("./pages/slider/slider.page").then((m) => m.SliderPage),
        resolve: { sources: () => import("./pages/slider/slider.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "textarea",
        title: "Textarea",
        loadComponent: () => import("./pages/textarea/textarea.page").then((m) => m.TextareaPage),
        resolve: { sources: () => import("./pages/textarea/textarea.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "toggle-button",
        title: "Toggle Button",
        loadComponent: () => import("./pages/toggle-button/toggle-button.page").then((m) => m.ToggleButtonPage),
        resolve: { sources: () => import("./pages/toggle-button/toggle-button.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "toggle-switch",
        title: "Toggle Switch",
        loadComponent: () => import("./pages/toggle-switch/toggle-switch.page").then((m) => m.ToggleSwitchPage),
        resolve: { sources: () => import("./pages/toggle-switch/toggle-switch.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "tree-select",
        title: "TreeSelect",
        loadComponent: () => import("./pages/tree-select/tree-select.page").then((m) => m.TreeSelectPage),
        resolve: { sources: () => import("./pages/tree-select/tree-select.page.sources").then((m) => m.SOURCES) },
      },
    ],
  },
  {
    path: "",
    title: "Button",
    children: [
      {
        path: "button",
        title: "Button",
        loadComponent: () => import("./pages/button/button.page").then((m) => m.ButtonPage),
        resolve: { sources: () => import("./pages/button/button.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "split-button",
        title: "Split Button",
        loadComponent: () => import("./pages/split-button/split-button.page").then((m) => m.SplitButtonPage),
        resolve: { sources: () => import("./pages/split-button/split-button.page.sources").then((m) => m.SOURCES) },
      },
    ],
  },
  {
    path: "",
    title: "Data",
    children: [
      {
        path: "paginator",
        title: "Paginator",
        loadComponent: () => import("./pages/paginator/paginator.page").then((m) => m.PaginatorPage),
        resolve: { sources: () => import("./pages/paginator/paginator.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "table",
        title: "Table",
        loadComponent: () => import("./pages/table/table.page").then((m) => m.TablePage),
        resolve: { sources: () => import("./pages/table/table.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "tree",
        title: "Tree",
        loadComponent: () => import("./pages/tree/tree.page").then((m) => m.TreePage),
        resolve: { sources: () => import("./pages/tree/tree.page.sources").then((m) => m.SOURCES) },
      },
    ],
  },
  {
    path: "",
    title: "Overlay",
    children: [
      {
        path: "confirm-dialog",
        title: "Confirm Dialog",
        loadComponent: () => import("./pages/confirm-dialog/confirm-dialog.page").then((m) => m.ConfirmDialogPage),
        resolve: { sources: () => import("./pages/confirm-dialog/confirm-dialog.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "dialog",
        title: "Dialog",
        loadComponent: () => import("./pages/dialog/dialog.page").then((m) => m.DialogPage),
        resolve: { sources: () => import("./pages/dialog/dialog.page.sources").then((m) => m.SOURCES) },
      },
    ],
  },
  {
    path: "",
    title: "Messages",
    children: [
      {
        path: "toast",
        title: "Toast",
        loadComponent: () => import("./pages/toast/toast.page").then((m) => m.ToastPage),
        resolve: { sources: () => import("./pages/toast/toast.page.sources").then((m) => m.SOURCES) },
      },
    ],
  },
  {
    path: "",
    title: "State",
    children: [
      {
        path: "state-signals",
        title: "Signals",
        loadComponent: () => import("./pages/state-signals/state-signals.page").then((m) => m.StateSignalsPage),
        resolve: { sources: () => import("./pages/state-signals/state-signals.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "state-signal-store",
        title: "NgRx SignalStore",
        loadComponent: () => import("./pages/state-signal-store/state-signal-store.page").then((m) => m.StateSignalStorePage),
        resolve: { sources: () => import("./pages/state-signal-store/state-signal-store.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "state-signal-slice",
        title: "signalSlice",
        loadComponent: () => import("./pages/state-signal-slice/state-signal-slice.page").then((m) => m.StateSignalSlicePage),
        resolve: { sources: () => import("./pages/state-signal-slice/state-signal-slice.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "state-rxjs",
        title: "RxJS",
        loadComponent: () => import("./pages/state-rxjs/state-rxjs.page").then((m) => m.StateRxjsPage),
        resolve: { sources: () => import("./pages/state-rxjs/state-rxjs.page.sources").then((m) => m.SOURCES) },
      },
    ],
  },
  {
    path: "",
    title: "Misc",
    children: [
      {
        path: "diagnostics",
        title: "Diagnostics",
        loadComponent: () => import("./pages/diagnostics/diagnostics.page").then((m) => m.DiagnosticsPage),
        resolve: { sources: () => import("./pages/diagnostics/diagnostics.page.sources").then((m) => m.SOURCES) },
      },
      {
        path: "icon",
        title: "Icon",
        loadComponent: () => import("./pages/icon/icon.page").then((m) => m.IconPage),
        resolve: { sources: () => import("./pages/icon/icon.page.sources").then((m) => m.SOURCES) },
      },
    ],
  },
  { path: "**", redirectTo: "getting-started" },
];
