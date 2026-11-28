# Changelog

All notable changes to `@degcube/cube-ui` are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); releases are cut with `nx release` from conventional commits.

## [Unreleased]

First public version. The package is not on npm yet: the README shows how to build it from the repository.

### Added

- Form controls: `cube-input-text`, `cube-textarea`, `cube-password`, `cube-input-number`, `cube-input-mask`, `cube-input-otp`,
  `cube-checkbox`, `cube-radio-button` with `cube-radio-group`, `cube-toggle-switch`, `cube-toggle-button`, `cube-select-button`,
  `cube-select`, `cube-multi-select`, `cube-listbox`, `cube-autocomplete`, `cube-cascade-select`, `cube-tree-select`, `cube-date-picker`,
  `cube-color-picker`, `cube-slider`, `cube-knob`, `cube-rating` and `cube-editor`. Each works with reactive forms, `ngModel` and signal
  forms (`[formField]`) and shows its invalid state once the control is touched or changed.
- Buttons: `button[cubeButton]`, `a[cubeButton]` and `cube-split-button`.
- Data: `cube-table` with typed columns, sorting, filtering, paging, selection, row expansion, cell editing, frozen, resizable and
  reorderable columns, lazy loading, CSV export and saved state, plus `cube-tree` and `cube-paginator`.
- Dialogs and messages: `cube-dialog` on the native `<dialog>`, `DialogService` for dialogs opened from code, `ConfirmService` with the
  promise based `confirm()`, `alert()` and `choose()`, and `cube-toast` with `NotificationService`.
- Helpers around fields: `cube-float-label`, `cube-input-group` with `cube-input-group-addon`, `cube-icon` with an inline SVG icon set and
  the `cubeKeyFilter` directive.
- Popups in the top layer through the native Popover API (`cubeOverlayPanel`), so no ancestor with `overflow` or `transform` clips them.
- Built-in texts in English and German. `TextsService` switches the language and takes further languages or single texts at runtime,
  `provideCubeTexts()` does both at start, and every component follows at once. Dates and numbers follow the locale of the browser,
  or the one that `LocaleService` or `provideCubeLocale()` sets for every component.
- Theming through tokens: `@degcube/cube-ui/styles/theme`, a prebuilt `theme.css` and the `theme()` mixin, with a dark and a light token
  set and a component token behind every visual property.
- Accessibility: ARIA roles and states, keyboard support and labels linked to their controls throughout.
- Diagnostics: `LoggerService` with console and memory sinks, `diagnosticsInterceptor` with correlation ids, `CubeErrorHandler`,
  `logNavigationError` and `provideCubeDiagnostics()`.
- Building blocks for own controls: `FormControlBase`, `PopupControlBase`, `TextFieldBase`, `OverlayController` and `OptionNavigator`.
- Demo app with a page and a code view per component, published on GitHub Pages.
- Unit tests with coverage thresholds, end-to-end tests with Playwright in Chromium, Firefox and WebKit, and a CI workflow.
- MIT license and `THIRD-PARTY-NOTICES.txt` for the icon set (Lucide, Feather) and the input mask (jQuery Masked Input), both shipped
  with the package.
