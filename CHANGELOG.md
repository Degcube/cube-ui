# Changelog

All notable changes to `@degcube/cube-ui` are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/); releases are cut with `nx release` from conventional commits.

## [Unreleased]

### Added

- Built-in texts in English and German. `TextsService` holds the language in use and its texts as a signal: `use()` switches the language,
  `register()` adds a language or changes single texts, and every component follows at once. `provideCubeTexts({ language, texts })` does
  both at start. A regional tag builds on its language and missing texts come from English. Also exported: `CubeTexts`, `CubeTextsPatch`,
  `CubeTextsOptions`, `CUBE_TEXTS_EN`, `CUBE_TEXTS_DE` and `formatText()`.
- `navigation` in `PaginatorAriaLabels`, the name of the landmark around the page buttons.
- `cube-table`: `ariaLabels` and `paginatorAriaLabels` replace the built-in English texts. Editable cells open their editor on Enter or F2,
  ArrowRight reaches them from the row and the arrow keys move between them.
- `THIRD-PARTY-NOTICES.txt` for the icon set (Lucide, Feather) and the input mask (jQuery Masked Input), shipped with the package.
- The demo is published on GitHub Pages.
- `required` and `ariaDescribedBy` on `cube-input-text`, `cube-password`, `cube-textarea`, `cube-input-mask` and `cube-input-number`.
- `inputId`, `ariaLabel` and `ariaLabelledBy` on `cube-date-picker`.
- Delete and Backspace clear a `clearable` `cube-select`, `cube-cascade-select` and a `cube-date-picker` with `readonlyInput` from the keyboard.
- `OverlayPanelDirective.raise()` shows a popover anew, on top of everything that entered the top layer since.
- Classes `cube-toast__container--<position>` and `cube-toast__item--entered`.
- `OverlayController.showAndMeasure()`, `PopupControlBase.toggle()` and `show()` on `cube-autocomplete`. A subclass of `PopupControlBase` now implements `show()`.
- `same` and `hover()` on `OptionNavigator`.
- `[checked]` on `cube-checkbox`, for use without a form control.
- First public version of the library: form controls (input, textarea, password, input number/mask/otp, checkbox, radio button,
  toggle switch/button, select button, select, multi select, listbox, autocomplete, cascade select, tree select, date picker,
  color picker, slider, knob, rating, editor), buttons (button, split button), data (table, tree, paginator), toast notifications,
  float label, input group and the key filter directive.
- Token-based theming (`@degcube/cube-ui/styles/theme`, prebuilt `theme.css`, `theme()` mixin) with dark and light token sets.
- Overlay panels rendered in the top layer via the native Popover API (`cubeOverlayPanel`).
- Demo app with a code view per component, a getting-started page and a theming page.
- MIT license, CI workflow, pre-commit hooks and coverage thresholds.
- End-to-end tests with Playwright in `apps/demo-e2e`.
- Diagnostics: `LoggerService` with console and memory sinks, `diagnosticsInterceptor` with correlation ids, `CubeErrorHandler`,
  `logNavigationError` and `provideCubeDiagnostics()`, plus a diagnostics demo page.

### Changed

- Inputs that carry a text default to `null`, which takes the text of the language in use, instead of a fixed English text: `placeholder`,
  `emptyMessage`, `emptyFilterMessage`, `filterPlaceholder`, `selectAllLabel` and `filterAriaLabel` of the selects, listbox and tree,
  `todayLabel` and `clearLabel` of `cube-date-picker`, `closeLabel` of `cube-dialog`, `ariaLabel` of `cube-input-otp` and `cube-rating`,
  `clearAriaLabel` of `cube-rating`, the four labels of `cube-password`, `menuAriaLabel` of `cube-split-button`, `onLabel` and `offLabel` of
  `cube-toggle-button`, `currentPageReportTemplate` of `cube-paginator` and `emptyMessage`, `emptyFilterMessage` and
  `globalFilterPlaceholder` of `cube-table`. A string still wins, an empty one included.
- `ConfirmService` takes its button labels from the language in use unless `configure()` or the call sets them.
- The clear button of `cube-input-number` is named "Clear" like the other clear buttons.
- The package is named `@degcube/cube-ui`.
- `cube-toast`: while a modal `cube-dialog` is open the stack is a child of that dialog. The position rules moved from
  `.cube-toast--<position> .cube-toast__container` to `.cube-toast__container--<position>`.
- `cube-dialog` cancels an Escape it refuses (`busy`, `closeOnEscape` off), so the key reaches nothing around the dialog.
- A panel closes on a scroll only when the scrolled element contains its anchor, no longer on every scroll on the page.
- A `cube-radio-group` without `name` gives its radios a generated name.
- `cube-password`: the default strength rules count letters and digits of every script, so `Ä` is upper case and `٣` a digit.
- Diagnostics: redacted keys match whatever their case or separators (`apiKey`, `api_key`, `x-api-key`), `DEFAULT_REDACT_KEYS` gained `pwd`,
  `credential` and `privatekey`, the error toast shows at most once every two seconds, and `correlationIdOf()` knows the id of any
  thrown object, not only of an `HttpErrorResponse`.
- `cube-table` is a `role="grid"` with a single row as tab stop once rows can be selected or cells edited. `aria-rowcount` and
  `aria-rowindex` count the header rows and the frozen rows.
- `cube-table` column resize: from the first resize on every column keeps a fixed width and the table is as wide as its columns
  (`cube-table__table--sized`). A column never gets narrower than its content, and the width you chose returns once wider content is gone.
- `cube-table`: date filters are read as local days, the CSV export puts a `'` before cells a spreadsheet would run as a formula, the
  header checkbox includes the frozen rows, the toggler column sticks like the checkbox column, and `toggleRow()` finds a row through
  `dataKey` and reports `-1` for a row the table does not hold.
- `cube-table` restores saved state only where it has the expected shape, and a cell editor closes when its row leaves the table.
- Of the table helpers only `sortRows`, `filterRows`, `matchesFilter`, `compareValues`, `getFieldValue`, `setFieldValue`, `getRowKey`,
  `cellText` and `toCSV` stay public.
- `DialogService.closeAll()` skips dialogs that are `busy` and now also reaches idle `ConfirmService` dialogs, which resolve with their
  dismiss value.
- Confirm dialogs open through `DialogService`: the `.cube-confirm-dialog` classes sit on the `cube-dialog` host, and the
  `cube-confirm-dialog` element inside the panel carries `.cube-confirm-dialog__body`.
- `DialogRef` owns its `closed` promise and gained `busy` and `closing`. Its constructor and `settle()` are internal, and only the
  first `close()` counts.
- `cube-autocomplete` `queryChange` emits the query as a plain `string`.
- `cube-cascade-select` `pathSeparator` is `string | null`, default `null`. Setting it shows the whole path in the trigger.
- `AutoCompleteComponent.labelOf()`, `SelectButtonComponent.select()` and `SelectButtonComponent.isSelected()` are protected.
- `cube-paginator` `jumpToPage: "input" | "dropdown" | null` replaces `showJumpToPageInput` and `showJumpToPageDropdown`.
- `cube-table` `scrollHeight` alone makes the table scrollable, with a sticky header.
- `cube-input-text` shows an icon inside the field through `icon` and `iconPosition`, tokens `--cube-input-text-icon-{inset,offset,color,focus-color,size}`.
- `cube-float-label` gained `variant="fixed"`, with the label always small inside the top of the field. Every variant now works with
  `cube-password`, `cube-input-mask` (without `keepBuffer`) and `cube-input-number` (without horizontal or vertical buttons) too, and the label takes `--cube-float-label-disabled-color` on a disabled field.
- `cube-float-label` wrapping a `cube-select`: the `in` padding now needs the select as a direct child, like the other controls.
- `InputNumberComponent.startSpin()`, `stopSpin()` and `PasswordComponent.toggleMasked()` are protected.
- `index.ts` is the deliberate public API. Every field takes the new `CubeVariant` (`"outlined" | "filled"`) for `variant`.
- `cube-toggle-button` renders a `button[cubeButton]`, `default` when off and `primary` when on. Keyboard focus takes the button's hover
  look, a toggle without label text has the square icon-only padding and the icon follows `--cube-button-icon-size` (1.15em instead of 1.1em).

- `OverlayController.panelStyle()` sets `--cube-overlay-available-height` instead of an inline `maxHeight`. A panel without the `cube.overlay-panel` mixin needs `max-height: var(--cube-overlay-available-height)`.

- Column `width`, `minWidth`, `align` or `frozen` changed in place need a new `columns` array, as `hidden` already did.
- Two options with an equal value in one list log NG0955 in dev mode.

### Removed

- `data-row-key` on `cube-table` rows.
- `FormControlBase.ngOnInit()`. A subclass can define its own `ngOnInit` freely, there is no `super` call to remember.
- `cube-icon-field` and `cube-input-icon`. Use `icon` and `iconPosition` on `cube-input-text`. The icon is decorative: it takes a
  `CubeIconName`, is `aria-hidden` and ignores pointer events, projected content is no longer possible.
- `cube-ifta-label`. Use `cube-float-label` with `variant="fixed"`. Tokens: `--cube-ifta-label-color` is `--cube-float-label-active-color`,
  `label-font-size` is `active-font-size`, `label-top` is `in-label-top`, `padding-top` and `padding-bottom` are `in-padding-top` and
  `in-padding-bottom`.
- `cube-float-label--filled`. The floated state comes from the `:has()` hooks of the wrapped control.
- `cols` of `cube-textarea` (the field is always 100% wide) and `maxlength` of `cube-input-mask` (the mask sets the length).
- `cleared` output of `cube-input-number` and `cube-input-mask`. The form value already reports it.
- Host class `cube-input-number--buttons`. `--stacked`, `--horizontal` and `--vertical` are set in the same case.
- `cube-table` inputs `selectionPageOnly` (use `selectAllMode="page"`), `scrollable` (set `scrollHeight`) and `rowTrackBy` (rows are tracked
  by `dataKey`).
- `HttpLogSink`, `HttpLogSinkOptions` and the `http` option of `provideCubeDiagnostics()`. To ship logs to a server, pass your own
  `LogSink` in `sinks`, with an `HttpClient` on `HttpBackend` so its requests skip `diagnosticsInterceptor`.
- `cube-cascade-select` inputs `tabindex` and `showPath`. Use `pathSeparator` to show the path.
- Exports `AutoCompleteSearchEvent`, `CascadeLevel` and `filterOptions`.
- Classes without any styling: `cube-multi-select--chips`, `cube-listbox--multiple`, `cube-autocomplete--multiple`,
  `cube-select-button--multiple`, `cube-select-button__option--disabled` and `cube-tree-select--chips`.
- `valueColor`, `rangeColor` and `textColor` of `cube-knob`. Set the `--cube-knob-value-color`, `--cube-knob-range-color` and
  `--cube-knob-text-color` tokens on the element instead.
- `starSize` of `cube-rating`. Set `--cube-rating-font-size` on the element instead.
- Host classes without any styling: `cube-slider--horizontal`, `cube-slider--range`, `cube-date-picker--show-week`,
  `cube-radio-group--disabled` and `cube-toggle-button--readonly`. The last two states stay available through `aria-disabled`, on the
  host of the radio group and on the native button of the toggle button.
- `--cube-toggle-button-*` tokens, except `invalid-{border,bg,color,focus-ring}`. Use `--cube-button-*`, the `checked-*` tokens are
  `--cube-button-primary-*`.
- `ToggleButtonIconPosition` (use `ButtonIconPosition`), the host class `cube-toggle-button--icon-right` and the class
  `cube-toggle-button__icon` (use `cube-button__icon`).
- Exports `OptionMatcher`, `defaultOptionMatcher`, `ListboxItem`, `ListboxGroupView`, `MultiSelectItem`, `MultiSelectGroupView`,
  `CheckboxSize`, `DatePickerValueFor`, `isSameMonth`, `decimalPlaces`, `EditorDroppedTag` and `filterMeta`, plus
  `OverlayController.toggle()`, `offset` and `position()` and `MenuItem.id`.
- Alias types `AutoCompleteVariant`, `CascadeSelectVariant`, `InputTextVariant`, `ListboxVariant`, `MultiSelectVariant`,
  `PasswordVariant`, `SelectVariant`, `TextareaVariant`, `TreeSelectVariant`, `ButtonSize`, `TableSize`, `SplitButtonMenuAlign`,
  `ConfirmPosition` and `TablePageEvent`. Use `CubeVariant`, `CubeSize`, `OverlayAlign`, `DialogPosition` and `PaginatorState`.
- Internals from the public API: `DIALOG_HOST`, `DIALOG_FRAME_REF`, `ConfirmDialogComponent`, `ConfirmDialogRequest`,
  `ConfirmDialogButton`, `ConfirmDialogOutcome`, `SplitButtonMenuRow`, `DiagnosticsConfig`, `DIAGNOSTICS_CONFIG`, `LOG_SINKS`, `isLevelEnabled`,
  `resolveDiagnosticsConfig`, `serializeError`, `redactContext`, `sendsCorrelationId`, `httpErrorLevel`, `stripUrlQuery`,
  `attachComponent`, `createDetachedComponent`, `AttachComponentOptions`, `AttachedComponent` and `withoutUndefined`.
- Exports `isBlankHtml`, `EDITOR_DROPPED_TAGS` and `forEachTreeNode`.

### Fixed

- `cube-toast`: toasts are readable, announced and clickable while a modal `cube-dialog` is open, instead of lying inert below its backdrop.
- `cube-dialog`: pressing Escape several times while `busy` or with `closeOnEscape` off no longer closes it, also with the focus on the
  body, and an Escape refused by a dialog inside another one no longer closes the outer dialog.
- Confirm dialogs without a header are named by their message.
- `cube-editor`: pasted forms whose controls are named like DOM properties no longer break the sanitizer, the link popover changes or
  removes the link the caret is in instead of inserting a second one inside it, and dropped content is sanitized in the editing area too.
- Diagnostics: a thrown value that is no `Error` is redacted and capped at 2000 characters, `memoryCapacity: 0` keeps nothing instead
  of everything, and `diagnosticsInterceptor` no longer throws when a later interceptor fails with a primitive.
- Select, multi-select, cascade select, tree select and split button: a press inside the open panel no longer takes the focus from
  the trigger, which marked the control touched and left the keyboard dead.
- `cube-split-button`: a click on an entry with children keeps it expanded, so nested entries can be reached by touch.
- `cube-cascade-select` measures its panel again when a level opens, so it stays inside the viewport.
- `cube-autocomplete`: a write from the form replaces text that was typed but not committed.
- `cube-tree`: keys and clicks on links, buttons and fields inside a node template are left to them.
- `cube-listbox`: typing several characters starts at the current option. `cube-multi-select`: Backspace removes the last value
  that is shown and not disabled.
- `cube-slider`: two handles on the same value can be pulled apart in both directions. `cube-slider` and `cube-knob`: the arrow keys
  leave a `max` that is no multiple of `step` to the last step below it, and steps below 0.000001 snap correctly.
- `cube-slider`, `cube-knob` and `cube-color-picker` stop a running drag when they are disabled.
- `cube-color-picker`: a click on the padding of the popup no longer closes it, and malformed numbers in `rgb()` and `hsl()` are no colour.
- `cube-paginator` rounds a fractional page down. `cube-textarea` with `autoResize` no longer ends up 2px short.
- `cube-radio-button` and `cube-toggle-switch` show the real state after a change was refused.
- `button[cubeButton]` keeps a `tabindex` of its own. A loading `a[cubeButton]` has `aria-disabled`, keeps its focus ring and ignores a
  middle click.
- `cube-input-number` parses its own output in right-to-left locales, shows a value written by the form while it has the focus, starts
  the first step of an empty field without `allowEmpty` at the number it shows, and spins only on the primary pointer button.
- `cube-input-otp`: a box emptied by a cut or by a soft keyboard stays empty.
- `cube-date-picker`: month names are Gregorian in every locale, Tab out of the panel closes it and marks the control touched, and
  `view` `month` and `year` write the first allowed day of the period, typed or picked.
- Confirm dialogs focus the intended button again (the safe answer in danger dialogs).
- Readonly buttons expose `aria-disabled` and keep their keyboard focus ring.
- `cube-slider` and `cube-knob` reach `max` through End and dragging when `max` is no multiple of `step`.
- A readonly `cube-input-number` no longer changes its value on blur.
- Form controls work with Angular signal forms (`[formField]`) instead of throwing on first render, and show an invalid field only once it is touched or changed. `[invalid]` still forces the state.
- Form controls follow a control swapped at runtime, through `[formControl]` or `FormGroup.setControl()`, and let go of the old one.
- `OptionNavigator`: the highlight follows its entry when the options change and is cleared when the entry is gone, so Enter in `cube-select` no longer throws.
- `cubeKeyFilter` no longer fires `valueChanges` on the first render.
- `panel-max-height` takes effect: panels stop at the token (240px by default, 280px in `cube-tree-select`, 320px in `cube-split-button`) as well as at the free room in the viewport. This changes panel heights.
- `ConfirmService` rethrows a failed action unchanged, so an `HttpErrorResponse` keeps its status and correlation id.
- `cube-dialog` respects reduced motion while closing.
- `cube-table`: sorting long string columns is much faster with the same order, and frozen column offsets follow later width changes.
- `cube-textarea` keeps a height dragged by the user while typing.
- `cube-table` logs a warning through `LoggerService` when its state cannot be saved or restored, instead of failing silently.
- Select, multi-select, cascade select, tree select, autocomplete and listbox: an empty `inputId` falls back to the generated id instead of rendering `id=""`.
- `cube-table`: a right or middle press on a resize handle no longer starts a resize.
- `cube-date-picker` measures its panel, so it stays inside the viewport and flips by its real height.
- `cube-select` no longer highlights a disabled selected option on open.
- The highlight in `cube-select`, `cube-multi-select` and `cube-listbox` survives options rebuilt as new objects with the same values.
- Hovering long lists in `cube-multi-select`, `cube-listbox` and `cube-autocomplete`, and moving the focus in `cube-select-button`, no longer calls `compareWith`.
- Option lists keep their rows, and `cube-select-button` its focus, when new objects with the same values arrive.
- `cube-table`: cell styles are shared per column, a selection change renders once instead of twice, and text typed right after a filter applied is no longer overwritten.
- `cube-date-picker`: changing `[view]` or `[defaultDate]` at runtime updates a visible panel.
- `cube-input-otp`: boxes follow a direct `value.set()`, and writing back the same value keeps gaps between them.
- `cube-editor`: a blur no longer rewrites content set directly with unsafe markup.
- `cube-editor`: the `disabled` input closes the link popover, as the form control already did.
- `cubeTableCell` and `cubeTableEditor` templates with their `Of` input get the type of the field as their value instead of `unknown`, dotted paths included (new type `TableFieldValue`).
- Setting `[disabled]` closes open panels and stops spin buttons, as disabling through the form already did. `cube-split-button` closes its menu on `disabled` and `readonly` as well.
- `cube-autocomplete`: leaving the input cancels a pending search and a late answer no longer opens the panel. Chips can be removed with an asymmetric `compareWith`, picking an equal value again shows its new label, and the dropdown button searches only once.
- `cube-multi-select`: select-all at `selectionLimit` shows checked and deselects, below it selected options stay.
- `cube-tree-select`: removing a chip in `checkbox` mode propagates like unchecking the node, and with `selectableGroups` off a group stays unselectable when a filter empties it.
- `cube-tree` and `cube-tree-select`: a node opened by the filter can be collapsed. The next query opens it again.
- `cube-table`: `rowClass` applies every class of a string with spaces. Shift ranges start at the last clicked row and act as a plain click if that row is off the page. `stateSave` no longer fires on a failed write, `columnResize` no longer on a drag that ends at the start width.
- `cube-paginator`: `first` stays while `totalRecords` is 0, so a lazy table keeps its page until the first response. An invalid `locale` no longer throws.
- `cube-date-picker`: a disabled inline picker accepts no picks, spinner changes or Today.
- `cube-editor`: content is sanitized however it reaches `value`, and the placeholder follows content written from the form.
- `cube-input-number`: tabbing through the field no longer clamps, rounds or dirties a value from the form. Every plural form of a written currency name parses, and steps below 1e-6 work.
- `cube-input-otp`: changing `length` at runtime spreads the value over the new boxes, and arrow keys, Home and End move between read-only boxes.
- `cube-input-mask`: with `unmask`, a written value that starts like a mask literal keeps that character. `characterPattern`, `mediumRegex` and `strongRegex` accept `g` and `y` regexes.
- `cube-password`: the strength overlay is positioned with its real size.
- `cube-checkbox`: a box without a `value` in array mode stays unchecked when clicked.
- `cube-rating`: fractional `stars` give no fractional value through End, and a fractional form value keeps a tab stop.
- `cube-slider`: `range` handles with `ariaLabelledBy` read `<label> start` and `<label> end`.
- `cube-toast`: `preventDuplicates` treats a missing severity as `info`, and the timer stays paused until both hover and focus have ended.
- `cube-toast`: toasts with the same `id` no longer share a timer or close each other, and `dismiss(id)` removes all of them. A message chooses with the new `sameIdMode` whether it adds a toast right after that one (`append`, the default) or replaces its content (`replace`).
- `cube-split-button`: an entry whose children are all hidden acts as a plain entry, `menuOnly` with an empty `label` is named by `menuAriaLabel`, and the new `ariaLabel` input names the action half without a `label`.
