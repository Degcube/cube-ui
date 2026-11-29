# Cube UI

Angular 22 component library with its showcase app, in one [Nx](https://nx.dev) monorepo. Written for modern Angular: standalone components,
`input()` / `output()` / `model()` signals, `OnPush`, zoneless-ready, reactive forms through `ControlValueAccessor`, full keyboard and ARIA
support, a token-driven theme and BEM class names as public API.

![The table page of the showcase app in the dark theme](docs/screenshot.png)

**[Live demo](https://degcube.github.io/cube-ui/)**: every component, with the source of each example next to it.

> **Status:** Work in progress and not on npm yet. Every component has unit tests and the demo is covered by end-to-end tests in three browser
> engines, but not every component is finished and the API can still change from one commit to the next. Issues and feedback are welcome.
>
> **Goal:** The range of a complete UI framework with redundant components merged, typed templates that catch mistakes at build time, a clean and documented API, and possibly a source generator later that copies a component into a project as its own snapshot.

## Installation

The package `@degcube/cube-ui` is not published yet. Until it is, build it from this repository and install the tarball:

```bash
git clone https://github.com/Degcube/cube-ui.git
cd cube-ui
npm ci
npx nx build components
cd dist/packages/components
npm pack
```

`npm pack` writes `degcube-cube-ui-<version>.tgz`. Install that file in your app with `npm i <path to the tgz>`.

| Peer dependency                                      | Version   | Why                                                                       |
| ---------------------------------------------------- | --------- | ------------------------------------------------------------------------- |
| `@angular/common`, `@angular/core`, `@angular/forms` | `^22.1.0` | Components, signals, `ControlValueAccessor`                               |
| `@angular/router`                                    | `^22.1.0` | `MenuItem.routerLink` entries (split button menus) render as `routerLink` |
| `rxjs`                                               | `^7.8.0`  | `NotificationService.messages$`, control event streams                    |

The package has no runtime dependencies besides these peers and ships `sideEffects: false`, so unused components are tree-shaken.

## Usage

Components are unstyled until a theme is loaded; every visual property reads a `--cube-*` custom property (see [Theming](#theming)).
Pick one of the three entry points; the package `exports` map `./styles` and `./styles/*`:

```scss
// styles.scss - default theme: dark on :root, switchable / nestable via data-cube-theme="light|dark"
@use "@degcube/cube-ui/styles/theme";
```

```css
/* or the prebuilt CSS, no Sass required */
@import "@degcube/cube-ui/styles/theme.css";
```

```scss
// or build your own: token set, selector, overrides
@use "@degcube/cube-ui/styles" as cube;
@include cube.theme(); // dark on :root
@include cube.theme(cube.$light, $selector: "[data-cube-theme='light']");
```

Then import the standalone components you use:

```ts
import { Component } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ButtonComponent, InputTextComponent, SelectComponent, SelectOption } from "@degcube/cube-ui";

@Component({
  selector: "app-hello",
  imports: [FormsModule, ButtonComponent, InputTextComponent, SelectComponent],
  template: `
    <cube-input-text label="Name" [(ngModel)]="name" />
    <cube-select label="Role" [options]="roles" [(ngModel)]="role" />
    <button cubeButton variant="primary">Save</button>
  `,
})
export class HelloComponent {
  protected name = "";
  protected role: string | null = null;
  protected readonly roles: SelectOption<string>[] = [
    { label: "Admin", value: "admin" },
    { label: "User", value: "user" },
  ];
}
```

Every form component is a `ControlValueAccessor` (works with `formControl`, `formControlName`, `ngModel`) and is strongly typed through
generics. Toasts need one `<cube-toast />` in the root component and `inject(NotificationService)` anywhere.

## Components

| Component     | Cube UI                                                         | Value type                                                                                      | Highlights                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AutoComplete  | `cube-autocomplete`                                             | `T \| T[] \| null`                                                                              | `queryChange` (debounced by `delay`, after `minLength`), `suggestions`, `multiple` chips, `dropdown`, `forceSelection`, `completeOnFocus`, `autoHighlight`, `displayWith`, `loading`, `clearable`, `cubeAutoCompleteOption` template                                                                                                                                                                            |
| Button        | `button[cubeButton]`, `a[cubeButton]`                           | -                                                                                               | `variant` default/primary/secondary/success/warning/info/danger/ghost/text/link, `size`, `outlined`, `rounded`, `loading` (spinner + `aria-busy`), `icon`/`iconPos`, `badge`, `active`, `readonly`, `block`                                                                                                                                                                                                     |
| SplitButton   | `cube-split-button`                                             | -                                                                                               | `model: MenuItem[]` (`command`, `url`, `routerLink`, `separator`, one level of nested `items`), `label`/`icon`, all button inputs, `menuOnly`, `menuAlign`, `action`, `openedChange`                                                                                                                                                                                                                            |
| CascadeSelect | `cube-cascade-select`                                           | `T \| null`                                                                                     | `CascadeOption<T>` tree rendered as nested columns, `pathSeparator`, `clearable`, `loading`, `groupChange`, `cubeCascadeSelectOption` template                                                                                                                                                                                                                                                                  |
| Checkbox      | `cube-checkbox`                                                 | `boolean \| T \| T[]`                                                                           | binary mode with `trueValue`/`falseValue`, array mode (`[binary]="false"` + `value`, several checkboxes share one control), `indeterminate`, `required`, `label` and/or projected label                                                                                                                                                                                                                         |
| -             | `cube-check-indicator`                                          | -                                                                                               | presentational box (`checked`, `partial`) for option lists and tree nodes, `aria-hidden`                                                                                                                                                                                                                                                                                                                        |
| ColorPicker   | `cube-color-picker`                                             | `string`                                                                                        | `format` hex/rgb/hsl, `inline`, `defaultColor`, `openedChange`, typed color helpers (`parseColor`, `formatColor`, `hexToRgb` ...)                                                                                                                                                                                                                                                                               |
| DatePicker    | `cube-date-picker`                                              | `Date \| Date[] \| [Date \| null, Date \| null] \| null` (ISO strings with `dataType="string"`) | `selectionMode` single/multiple/range, `dateFormat` tokens, `minDate`/`maxDate`/`disabledDates`/`disabledDays`, `showTime`/`timeOnly`/`hourFormat`/`showSeconds`, `view` date/month/year, `numberOfMonths`, `inline`, `showButtonBar`, `showWeek`, `showIcon`, `clearable`, `inputId`/`ariaLabel`/`ariaLabelledBy`, `monthChange`/`yearChange`, `cubeDatePickerDate`/`Header`/`Footer` templates                |
| Editor        | `cube-editor`                                                   | `string` (sanitized HTML)                                                                       | typed `toolbar`, `height`, link popover, `textChange`, `selectionChange`, `sanitizeHtml` / `htmlToText`                                                                                                                                                                                                                                                                                                         |
| FloatLabel    | `cube-float-label`                                              | -                                                                                               | `variant` over/in/on/fixed; wraps `cube-input-text`, `cube-textarea`, `cube-password`, `cube-input-mask`, `cube-input-number` and `cube-select` via `inputId` + `for`, not `cube-input-number` with horizontal or vertical buttons and not `cube-input-mask` with `keepBuffer`                                                                                                                                  |
| InputGroup    | `cube-input-group` + `cube-input-group-addon`                   | -                                                                                               | joined `cube-input-group-addon`, `cube-input-text`, `cube-select` and `cubeButton`; fields grow, addons and buttons keep their width                                                                                                                                                                                                                                                                            |
| InputMask     | `cube-input-mask`                                               | `string`                                                                                        | `mask` (9 a \* ?), `slotChar`, `characterPattern`, `unmask`, `autoClear`, `keepBuffer`, `clearable`, `complete`                                                                                                                                                                                                                                                                                                 |
| InputNumber   | `cube-input-number`                                             | `number \| null`                                                                                | Intl formatting (`locale`, `useGrouping`, `minFractionDigits`/`maxFractionDigits`, `roundingMode`, `format`), `mode` decimal/currency (`currency`, `currencyDisplay`), `showButtons` + `buttonLayout`, `prefix`/`suffix`, `min`/`max`/`step`, `allowEmpty`, `clearable`                                                                                                                                         |
| InputOtp      | `cube-input-otp`                                                | `string`                                                                                        | `length`, `integerOnly`, `mask`, paste, `complete`                                                                                                                                                                                                                                                                                                                                                              |
| InputText     | `cube-input-text`                                               | `string`                                                                                        | labelled text input, `type` text/email/search/tel/url/number, `placeholder`, `size`, `variant` outlined/filled, `icon` + `iconPosition` left/right, `readonly`, `maxlength`, `autocomplete`, `inputmode`, `inputId`/`ariaLabel`/`ariaLabelledBy`, `autofocus`, `block`                                                                                                                                          |
| KeyFilter     | `[cubeKeyFilter]` on inputs, `cube-input-text`, `cube-textarea` | -                                                                                               | presets (`int`, `pint`, `num`, `pnum`, `money`, `hex`, `email`, `alpha`, `alphanum`) or RegExp, `validateOnly` validator                                                                                                                                                                                                                                                                                        |
| Knob          | `cube-knob`                                                     | `number`                                                                                        | SVG dial, `diameter`, `strokeWidth`, `showValue` + `valueTemplate`, `readonly`                                                                                                                                                                                                                                                                                                                                  |
| Listbox       | `cube-listbox`                                                  | `T \| T[] \| null`                                                                              | `multiple`, `checkbox`, `checkmark`, `metaKeySelection`, option groups, `filter`, `showToggleAll`, `scrollHeight`, `emptyMessage`/`emptyFilterMessage`                                                                                                                                                                                                                                                          |
| MultiSelect   | `cube-multi-select`                                             | `T[]`                                                                                           | `display` comma/chip, `maxSelectedLabels`/`selectedItemsLabel`, `selectionLimit`, option groups, `filter`, `showToggleAll`, `clearable`                                                                                                                                                                                                                                                                         |
| Paginator     | `cube-paginator`                                                | `first` / `rows` models                                                                         | `totalRecords`, `rowsPerPageOptions`, `pageLinkSize`, `showFirstLastIcon`, `showPageLinks`, `showCurrentPageReport` + `currentPageReportTemplate`, `jumpToPage` input/dropdown, `alwaysShow`, `ariaLabels`, `pageChange`, `cubePaginatorLeft`/`Right` templates                                                                                                                                                 |
| Password      | `cube-password`                                                 | `string`                                                                                        | `toggleMask`, strength `feedback` panel (`inline`, `mediumRegex`/`strongRegex`, labels), `clearable`, `autofocus`                                                                                                                                                                                                                                                                                               |
| RadioButton   | `cube-radio-button`                                             | `T`                                                                                             | `value`, `name`, `compareWith`, `label`                                                                                                                                                                                                                                                                                                                                                                         |
| -             | `cube-radio-group`                                              | -                                                                                               | `role="radiogroup"`, `label`, `orientation`, forwards `name` and `disabled` to the radios inside                                                                                                                                                                                                                                                                                                                |
| Rating        | `cube-rating`                                                   | `number \| null`                                                                                | `stars`, `clearable`, `readonly`, `onIcon`/`offIcon`                                                                                                                                                                                                                                                                                                                                                            |
| Select        | `cube-select`                                                   | `T \| null`                                                                                     | option groups (`SelectOptionGroup<T>[]`), `filter`, `clearable`, option icons, `compareWith`, `emptyMessage`/`emptyFilterMessage`                                                                                                                                                                                                                                                                               |
| SelectButton  | `cube-select-button`                                            | `T \| T[] \| null`                                                                              | `multiple`, `allowEmpty`, option icons, `size`                                                                                                                                                                                                                                                                                                                                                                  |
| Slider        | `cube-slider`                                                   | `number \| [number, number]`                                                                    | `range`, `orientation`, `min`/`max`/`step`, drag + keyboard, `slideEnd`                                                                                                                                                                                                                                                                                                                                         |
| Table         | `cube-table`                                                    | `value: T[]`, `selection` model                                                                 | typed `TableColumn<T>[]`, `sortMode` single/multiple, global + per-column filters, built-in `paginator`, `selectionMode` single/multiple + `showCheckboxColumn`, row expansion, frozen columns/rows, `resizableColumns`/`reorderableColumns`, `editMode="cell"`, CSV export, `stateKey` persistence, `lazy` + `lazyLoad`, `responsiveLayout` stack, `ariaLabels` for the built-in texts, `cubeTable*` templates |
| Textarea      | `cube-textarea`                                                 | `string`                                                                                        | `autoResize` + `maxRows`, `rows`, `maxlength` + `showCount`, `autofocus`                                                                                                                                                                                                                                                                                                                                        |
| Toast         | `cube-toast` + `NotificationService`                            | -                                                                                               | `position`, `key` (separate stacks), `life`, `preventDuplicates`, `maxVisible`, `closeOnClick`, severities success/info/warn/error/secondary/contrast, `cubeToastMessage` template, `closed`                                                                                                                                                                                                                    |
| ToggleButton  | `cube-toggle-button`                                            | `boolean`                                                                                       | `onLabel`/`offLabel`, `onIcon`/`offIcon`, `iconPos`, `fixedWidth`, `allowEmpty`                                                                                                                                                                                                                                                                                                                                 |
| ToggleSwitch  | `cube-toggle-switch`                                            | `boolean` (or `T` via `trueValue`/`falseValue`)                                                 | `role="switch"`, `label`                                                                                                                                                                                                                                                                                                                                                                                        |
| Tree          | `cube-tree`                                                     | `selection` model: `TreeNode<T> \| TreeNode<T>[] \| null`                                       | `selectionMode` single/multiple/checkbox, `propagateSelectionDown`/`Up`, `metaKeySelection`, `filter` lenient/strict + `filterBy`, lazy `leaf: false` + `loading`, `nodeSelect`/`nodeUnselect`/`nodeExpand`/`nodeCollapse`, `cubeTreeNode` template                                                                                                                                                             |
| TreeSelect    | `cube-tree-select`                                              | `TreeNode<T> \| TreeNode<T>[] \| null`                                                          | `selectionMode` single/multiple/checkbox, `selectableGroups`, propagation, `filter` + `filterMode`, `display` chip, `maxSelectedLabels`, `clearable`                                                                                                                                                                                                                                                            |
| -             | `cube-icon`                                                     | -                                                                                               | inline SVG from the built-in set (`name`), `size`, `spin`, `label` (otherwise `aria-hidden`)                                                                                                                                                                                                                                                                                                                    |

All components are standalone, `OnPush`, signal-input based and zoneless-ready. Form components also support `disabled`, `invalid`,
`label`/`inputId` and `block` where applicable. See the demo app for every feature.

### Shared API vocabulary

The same input names mean the same thing everywhere:

| Input / output                       | Meaning                                                                                                                                                                 |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `label`, `inputId`                   | Rendered `<label>` linked to the focusable element via `for`/`id`; `inputId` also lets external labels (`cube-float-label`) target the field.                           |
| `ariaLabel`, `ariaLabelledBy`        | Accessible name when there is no visible label.                                                                                                                         |
| `size`                               | `CubeSize` = `"sm" \| "md" \| "lg"` (host class `cube-foo--sm` / `--lg`).                                                                                               |
| `variant`                            | Fields: `CubeVariant` = `"outlined" \| "filled"`; buttons: `ButtonVariant`; float label: over/in/on/fixed.                                                              |
| `block`                              | Full-width display (`cube-foo--block`).                                                                                                                                 |
| `disabled`, `invalid`, `readonly`    | Force the state independently of the form control (`FormControlBase`).                                                                                                  |
| `clearable`                          | Clear button / Backspace-Delete clearing for value-holding controls.                                                                                                    |
| `emptyMessage`, `emptyFilterMessage` | Text shown for no options / no filter matches (select-likes, listbox, tree, table). Like every text input: `null`, the default, takes the text of the current language. |
| `filter`, `filterPlaceholder`        | Built-in search box in panels and lists.                                                                                                                                |
| `compareWith`                        | Option identity for object values (default `===`).                                                                                                                      |
| `selectionChange`                    | Emits the new value on user selection (in addition to the form value).                                                                                                  |
| `openedChange`                       | Emits `true`/`false` when a popup panel opens/closes.                                                                                                                   |
| `propagateSelectionDown` / `Up`      | Checkbox-mode tree selection propagation.                                                                                                                               |

### Building blocks

| Export                                                                                  | Purpose                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| --------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `FormControlBase<T>`                                                                    | Abstract ControlValueAccessor base every form component extends: `value` signal, `isDisabled()`, `isInvalid` (invalid + touched/dirty), `updateValue()`, `markTouched()`, `markTouchedOnLeave()` (only reports a touch when focus leaves the whole component, and returns whether it did), `followsControlValue` (for instances that share one control). Use it for your own form components too.                                                                                                                                                         |
| `ToggleControlBase<T>`, `CheckControlBase<T>`                                           | Abstract bases for on/off controls. `ToggleControlBase` adds `inputId`, `readonly`, `size`, `ariaLabel` and the generated `id`; `CheckControlBase` adds `focused`, `onFocus`, `onBlur` and the readonly click guard for controls built on a hidden native input.                                                                                                                                                                                                                                                                                          |
| `TextFieldBase<T>`                                                                      | `FormControlBase<T>` plus what the controls built around one native field share: `name`, `label`, `placeholder`, `readonly`, `block`, `size`, `variant`, `autofocus`, `inputId`, `ariaLabel`, `ariaDescribedBy`, `required`, `resolvedId()`, `focus()`. The template marks the native field with `#field`.                                                                                                                                                                                                                                                |
| `PopupControlBase<T>`                                                                   | Abstract `FormControlBase<T>` for form controls with a popup panel (select, multi-select, cascade select, tree select, autocomplete): owns the `OverlayController`, `openedChange` and `close()`. Subclasses call `openPanel(anchor)` and implement `onPanelRendered()` / `onPanelClosed()`.                                                                                                                                                                                                                                                              |
| `OverlayController`                                                                     | Open/close state plus fixed positioning for popup panels: flips above when there is no room, caps height to the viewport, follows a growing anchor (ResizeObserver), closes on outside click / scroll / resize. `update(panel)` re-measures against the rendered panel, `configure()` changes `align`/`matchWidth` later.                                                                                                                                                                                                                                 |
| `OptionNavigator<T>`                                                                    | Highlighted entry of a flat option list reached through aria-activedescendant: `active`, `activeId`, `optionId()`, `firstEnabled()`, `lastEnabled()`, `move()`, `setActive()`. Only entries with `disabled` set are skipped.                                                                                                                                                                                                                                                                                                                              |
| `cubeOverlayPanel`                                                                      | Puts a panel in the browser top layer via the native Popover API (`popover="manual"`), so it is never clipped by `overflow`, `transform` or z-index of ancestors, while staying inside the component DOM (theme scoping and focus keep working). `[cubeOverlayPanel]="false"` keeps an inline variant in normal flow.                                                                                                                                                                                                                                     |
| `NotificationService`                                                                   | Root-provided toast API: `show()`, `showAll()`, `success()`/`info()`/`warn()`/`error()`, `dismiss(id)`, `clear(key?)`, `configure({ life, lifeBySeverity })`; `messages$` stream consumed by `<cube-toast>`. Types: `ToastMessage`, `ToastSeverity`, `ToastOptions`, `ToastEvent`.                                                                                                                                                                                                                                                                        |
| `DialogService`                                                                         | Root-provided: `open(componentOrTemplate, options)` returns a `DialogRef`, and `await ref.closed` gives the value passed to `close()`, `undefined` when dismissed. The content reads `data` and `close()` through `injectDialogRef()`, a component that knows nothing about dialogs gets its values through the `inputs` option.                                                                                                                                                                                                                          |
| `ConfirmService`                                                                        | Root-provided: `confirm()`, `alert()` and `choose()` open a dialog through `DialogService`, in `document.body` or in the `viewContainerRef` of the options, so nothing goes into a template. Requests made while a dialog is open stack on top of it.                                                                                                                                                                                                                                                                                                     |
| `cube-icon`, `CUBE_ICONS`, `CubeIconName`                                               | Inline SVG icon from the built-in set: `<cube-icon name="check" />`. Sized by `font-size` (or `size`), colored by `color`, no icon font needed.                                                                                                                                                                                                                                                                                                                                                                                                           |
| `cube-check-indicator`                                                                  | Decorative check box used inside option lists and tree nodes where the parent carries `aria-checked`/`aria-selected`.                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `SelectOption<T>`, `SelectOptionGroup<T>`                                               | `{ label, value, disabled?, icon? }` used by every option-based component; groups are `{ label, items }`.                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `MenuItem`, `MenuItemCommandEvent`                                                      | Typed menu entry (`label`, `icon`, `command`, `url`, `routerLink`, `items`, `separator`, `visible`, `disabled`, `data`) used by the split button.                                                                                                                                                                                                                                                                                                                                                                                                         |
| `TreeNode<T>`, `TreeSelection<T>`, `TreeItem<T>`, `TreeSelectionMode`, `TreeFilterMode` | Tree data (`key`, `label`, `children`, `leaf`, `selectable`, `expanded`, `loading`), the selection shape and the flattened row type handed to templates.                                                                                                                                                                                                                                                                                                                                                                                                  |
| `CascadeOption<T>`                                                                      | Cascade select entry; options with `items` are groups, leaves carry the `value`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `CubeVariant`                                                                           | `"outlined" \| "filled"`, the `variant` type of every field.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `CubeSize`                                                                              | `"sm" \| "md" \| "lg"`, the `size` type of every component.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `helpers/option-list`                                                                   | `flattenOptions`, `groupOptionViews`, `flattenOptionViews`, `isOptionGroup`, `nextEnabledIndex`, `selectAllState`, `toggleAllValues` - the list logic behind select, multi-select and listbox.                                                                                                                                                                                                                                                                                                                                                            |
| `helpers/tree-model`                                                                    | `flattenTree`, `indexTree`, `buildTreeFilterState`, `toggleTreeSelection`, `collectPartialKeys`, `nodesInTreeOrder`, `ancestorKeys`, `isExpandableNode`, `defaultTreeMatcher` - shared by tree and tree select.                                                                                                                                                                                                                                                                                                                                           |
| `helpers/tree-view`                                                                     | `TreeViewState` - filter text, expansion and selected keys of a tree, shared by tree and tree select.                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `helpers/math`                                                                          | `clamp`, `snapToStep` (slider, knob, hue bar).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Table utils and types                                                                   | `sortRows`, `filterRows`, `matchesFilter`, `compareValues`, `getFieldValue`/`setFieldValue`, `getRowKey`, `cellText`, `toCSV`; `TableColumn<T>`, `TableFilters`, `TableSortMeta`, `TableState<T>`, event payload interfaces.                                                                                                                                                                                                                                                                                                                              |
| Other helpers                                                                           | `date-picker.helpers` (`formatDate`, `parseDate`, `getMonthGrid`, `formatIsoDate` ...), `color` (`parseColor`, `formatColor`, `rgbToHsv` ...), `number-format` (`createNumberFormatter`), `html-sanitizer` (`sanitizeHtml`, `htmlToText`, `isSafeUrl`), `KEY_FILTER_PATTERNS`.                                                                                                                                                                                                                                                                            |
| Template directives                                                                     | `cubeTableCell`/`Header`/`Expansion`/`RowToggler`/`Editor`/`Empty`/`Caption`/`Summary`/`Footer` (`TABLE_TEMPLATE_DIRECTIVES`), `cubePaginatorLeft`/`Right` (`PAGINATOR_TEMPLATE_DIRECTIVES`), `cubeTreeNode`, `cubeToastMessage`, `cubeAutoCompleteOption`, `cubeCascadeSelectOption`, `cubeDatePickerDate`/`Header`/`Footer`. `cubeTableFooter` provides its own `<td class="cube-table__td">` cells. The `...Of` inputs (`[cubeTableCellOf]="rows"`, `[cubeTreeNodeOf]="nodes"`) only carry the type so `let-` variables are typed in strict templates. |

## Diagnostics

Optional building blocks that bring every failure of an app into one structured log. They add no dependency.

```ts
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(), // window errors and unhandled promise rejections reach the ErrorHandler
    provideRouter(routes, withNavigationErrorHandler(logNavigationError)),
    provideHttpClient(withInterceptors([diagnosticsInterceptor])),
    provideCubeDiagnostics({
      sinks: [ConsoleLogSink, MemoryLogSink],
      errorToast: { summary: "Something went wrong" }, // optional, needs a <cube-toast />
    }),
  ],
};
```

```ts
private readonly _logger: ILogger<"checkout"> = inject(LoggerService).scoped("checkout");

this._logger.info("Order placed", { orderId });
this._logger.error("Payment failed", error, { orderId });
```

| Export                                | Purpose                                                                                                                                                                                                                                                                                                                                |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `LoggerService`                       | `scoped(name)` returns an `ILogger<"name">` with `debug()`/`info()`/`warn()`/`error()`/`log()`. Filters by `minLevel` (default `debug` in dev mode, otherwise `warn`), redacts sensitive keys in the context and in thrown plain objects whatever their case or separators (`apiKey`, `api_key`, `x-api-key`), isolates failing sinks. |
| `ConsoleLogSink`, `MemoryLogSink`     | Console output; the latest `memoryCapacity` entries as a signal for log viewers and tests (`0` keeps none). To ship logs to a server, an app passes its own `LogSink` in `sinks`, using `new HttpClient(inject(HttpBackend))` so its requests skip `diagnosticsInterceptor`, and it must not log its own failures.                     |
| `diagnosticsInterceptor`              | Adds a correlation id header (same origin and `correlationOrigins` only), logs method, URL without query string, status and duration, warns about slow requests. Errors pass through unchanged, whatever was thrown.                                                                                                                   |
| `CubeErrorHandler`                    | Registered by `provideCubeDiagnostics()`. Logs unhandled errors with an error id, optionally shows it in a toast, at most one every two seconds. For failed requests the id is the correlation id (`correlationIdOf(error)`).                                                                                                          |
| `logNavigationError`                  | Handler for `withNavigationErrorHandler()`, logs failed navigations such as chunks that could not be loaded.                                                                                                                                                                                                                           |
| `LOG_CLOCK`, `CORRELATION_ID_FACTORY` | Replace time and id generation in tests.                                                                                                                                                                                                                                                                                               |

The server only needs to log the `X-Correlation-ID` header: an id from a user report then finds the request in the client log and in the server log. `npm start` and `/diagnostics` in the demo show the whole chain.

## Texts and languages

Every text a component brings along, visible or read out by a screen reader, comes from `TextsService`. English and German ship with the
library, English is the default, and nothing has to be set up for it. The texts live in a signal, so a change shows on the page at once.

```ts
import { provideCubeTexts } from "@degcube/cube-ui";

bootstrapApplication(App, {
  providers: [
    provideCubeTexts({
      language: "de",
      texts: {
        de: { common: { clear: "Zurücksetzen" } }, // change single texts of a language that ships
        fr: { common: { close: "Fermer" }, toggleButton: { on: "Oui", off: "Non" } }, // add a language
      },
    }),
  ],
});
```

At runtime the service does the same, for example for a language switch or for texts loaded later:

```ts
private readonly _texts = inject(TextsService);

this._texts.use("fr");
this._texts.register("fr", await loadFrenchTexts());
```

| API                                     | What it does                                                                                                                                                |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TextsService.texts`                    | Signal with the complete `CubeTexts` of the language in use, grouped by component (`texts().datePicker.today`), `common` for what several share.            |
| `TextsService.use(language)`            | Switches the language by its BCP 47 tag. `language` holds the tag, `languages` the tags that have texts.                                                    |
| `TextsService.register(language, text)` | Adds a language or changes texts of a known one, `en` and `de` included. It takes any part of `CubeTexts` (`CubeTextsPatch`) and leaves the rest alone.     |
| `provideCubeTexts({ language, texts })` | Both of the above at start.                                                                                                                                 |
| `CUBE_TEXTS_EN`, `CUBE_TEXTS_DE`        | The two sets that ship, as a starting point for a translation.                                                                                              |
| `LocaleService.use(locale)`             | Sets the locale that dates and numbers are formatted with for every component, `null` returns to the browser. `provideCubeLocale(locale)` does it at start. |
| `formatText(text, values)`              | Fills the `{token}`s of a text, for your own templates that reuse a text: `formatText(texts().paginator.page, { page: 3 })`.                                |

- **Fallback.** A tag with a region builds on its language: `de-CH` reads `de`, then its own texts. Whatever is still missing comes from English,
  so a translation can start with a few texts. `use()` with a tag that has no texts shows English until `register()` adds them.
- **Tokens.** Some texts hold `{token}`s, such as `"Page {page}"`. `CUBE_TEXTS_EN` shows the tokens of each text. A translation moves them freely.
- **One component.** The text inputs (`placeholder`, `emptyMessage`, `closeLabel`, `ariaLabels` of table and paginator, ...) still win. Their
  default is `null`, which means the text of the language. An empty string stays empty.
- **Dates and numbers** are not texts and do not follow the language: month names and number formats use the locale of the browser.
  `provideCubeLocale("de-CH")` at start or `LocaleService.use("de-CH")` at runtime sets another one for every component, `use(null)`
  returns to the browser, and the `locale` input of a single component still wins. Date cells of `cube-table` without a column `format`
  are the exception: they always use the browser.

## Accessibility & keyboard

Every component has proper roles and ARIA attributes, links labels via `for`/`id` and is fully operable with the keyboard.

| Family                                                       | Keyboard model                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Button, SplitButton                                          | Native `<button>`/`<a>`; `loading` sets `aria-busy`; icon-only buttons must carry an `aria-label`. Split button menu is `role="menu"`: ArrowDown/Up, Enter or Space open it, the menu takes the focus and names the active item via `aria-activedescendant`; ArrowRight/Enter expand nested items, ArrowLeft collapses them, Escape closes and returns the focus to the toggle.                                                                                                                                                                                                                                                        |
| Select, MultiSelect, AutoComplete, CascadeSelect, TreeSelect | ARIA combobox pattern: focus stays on the trigger (or the filter input), options are reached via `aria-activedescendant`. Arrows/Home/End move, Enter/Space select (MultiSelect toggles without closing), Escape closes. MultiSelect: Ctrl+A toggles all, Backspace removes the last value. CascadeSelect: its popup is a `role="tree"`, so a group can say that it is expanded; ArrowRight/Left open/close levels. TreeSelect: Right/Left expand/collapse, Backspace/Delete clear when `clearable`.                                                                                                                                   |
| Listbox                                                      | Focus stays on the list (`aria-activedescendant`): arrows, Home/End, Enter/Space toggle, Shift+arrows extend the selection, Ctrl+A toggles all, typing jumps to the matching option.                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Checkbox, RadioButton, ToggleSwitch                          | A visually hidden native input provides focus, Space and screen reader semantics (`role="switch"` for the toggle switch, which also handles Enter). Radios with a shared `name` get native arrow-key navigation; `cube-radio-group` adds `role="radiogroup"` + `aria-labelledby`.                                                                                                                                                                                                                                                                                                                                                      |
| SelectButton, ToggleButton                                   | Select button: Tab reaches the selected (or first) option, arrows/Home/End move, Enter/Space toggle. Toggle button is a native `<button aria-pressed>`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Rating                                                       | Behaves like a radio group: one tab stop, arrows move and select, Home/End jump, Backspace/Delete clear (when `clearable`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Slider, Knob                                                 | `role="slider"` per handle with the full ARIA slider key set (arrows, Home/End, PageUp/PageDown) plus pointer drag.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ColorPicker                                                  | Two ARIA sliders: the square moves saturation (Left/Right, Home/End) and brightness (Up/Down, PageUp/PageDown), the bar moves the hue.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| DatePicker                                                   | Typed input in `dateFormat`; the calendar is a `role="grid"`: arrows move by day/week (skipping disabled days), Home/End first/last day, PageUp/PageDown previous/next month (Shift: year), Enter/Space select, Escape closes.                                                                                                                                                                                                                                                                                                                                                                                                         |
| InputOtp, InputMask, InputNumber, KeyFilter                  | OTP: typing advances, Backspace clears and moves back, Delete clears, arrows/Home/End move, paste fills all boxes. Mask: caret stays on editable slots. Number: `min`/`max` apply on blur, Enter and the step buttons. KeyFilter blocks invalid `keydown`/`beforeinput` (typing, paste, drop, IME).                                                                                                                                                                                                                                                                                                                                    |
| Dialog                                                       | Native `<dialog>`: focus trap, Escape, inert page and restored focus. Initial focus goes to the first `autofocus` element, else to the first focusable element, else to the panel. An Escape the dialog refuses (`busy`, `closeOnEscape` off) is swallowed, so neither the browser nor a dialog around it closes.                                                                                                                                                                                                                                                                                                                      |
| Editor                                                       | `role="toolbar"` + `role="textbox"` contenteditable; the toolbar is one tab stop, ArrowLeft/Right and Home/End move between its tools; Ctrl/Cmd shortcuts run the tools, the link editor is a `role="dialog"` popover. Pasted tables and other blocks the editor does not know become paragraphs.                                                                                                                                                                                                                                                                                                                                      |
| Tree                                                         | ARIA tree with roving tabindex, `aria-posinset`/`aria-setsize`: Up/Down move, Right expands (or moves into the children), Left collapses (or moves to the parent), Home/End jump, Enter/Space select or toggle a group.                                                                                                                                                                                                                                                                                                                                                                                                                |
| Table                                                        | `role="table"`, or `role="grid"` once rows can be selected or cells edited; sortable headers are buttons. A grid has one row as its tab stop: Up/Down/Home/End move, Space/Enter select, Ctrl/Meta adds and Shift ranges in multiple mode. ArrowRight enters the editable cells of a row, the arrow keys move between them, Enter or F2 opens the editor, Enter commits and Escape cancels, both with the focus back on the cell. Column resizers are focusable `role="separator"`s that announce the width: ArrowLeft/Right ±10px, with Shift ±50px, never narrower than the content. Loading state is a `role="status"` live region. |
| Paginator                                                    | Plain buttons with configurable `ariaLabels`; the jump-to-page input applies on Enter.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Toast                                                        | Each toast is its own live region (`role="alert"` for errors, `role="status"` otherwise) with a close button; with `closeOnClick` the toast itself is focusable and closes on Enter/Space. While a modal `cube-dialog` is open the stacks move into it, because everything outside a modal dialog is inert.                                                                                                                                                                                                                                                                                                                            |

## Theming

The library never hard-codes a color. Everything goes through CSS custom properties in four layers, so you can restyle it globally,
per area of the page, or per element, without `::ng-deep`.

### 1. Load a theme

**Just the defaults** (dark on `:root`, plus `[data-cube-theme="light"]` / `[data-cube-theme="dark"]` for switching or nesting):

```scss
// styles.scss
@use "@degcube/cube-ui/styles/theme";
```

```css
/* or, without Sass */
@import "@degcube/cube-ui/styles/theme.css";
```

```html
<html data-cube-theme="light">
  …
</html>
<!-- or an island: -->
<aside data-cube-theme="dark">…</aside>
```

**Custom** (pick a base, override tokens, choose the selector):

```scss
@use "@degcube/cube-ui/styles" as cube;

@include cube.theme(); // dark on :root
@include cube.theme(cube.$light); // light on :root
@include cube.theme(
  $overrides: (
    "primary": #ff5a5f,
    "radius": 12px,
  )
); // brand tweaks
@include cube.theme(cube.$light, $selector: ".marketing-page"); // scoped theme
@include cube.theme($my-own-token-map); // fully custom map
```

`@degcube/cube-ui/styles` forwards the token maps `$dark` / `$light` and the mixins `theme()`, `emit-tokens()`, `overlay-panel`,
`filter-box()`, `text-field()` (+ `text-field-size()`, `text-field-filled()`, `text-field-invalid()`) plus the `token()` function.
`text-field(<component>)` is the shared look of every text-like field (`cube-input-text`, `cube-textarea`, `cube-password`,
`cube-input-mask`, `cube-input-number`, table filters, paginator jump input); it reads `--cube-<component>-*` tokens and falls
back to the `--cube-control-*` layer, so your own fields can share the look: `.my-field { @include cube.text-field(my-field); }`.
The maps are documented in `packages/components/styles/_tokens.scss`.

### 2. Global tokens

Every token is a `--cube-<name>` custom property. Override any of them wherever you like:

```css
:root {
  --cube-primary: #ff5a5f;
  --cube-font-family: "Manrope", sans-serif;
}

.sidebar {
  --cube-radius: 0; /* everything inside the sidebar becomes square */
}
```

Semantic tokens (`control-*`, `overlay-*`, `focus-ring`, `success`) reference the base palette with `var()`, so overriding only
`--cube-primary` or `--cube-surface` keeps them in sync. The light theme only changes the values listed in the last column.

| Token                                                                                      | Dark (default)                                                        | Light                                  |
| ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------- | -------------------------------------- |
| `bg`                                                                                       | `#121214`                                                             | `#f6f6f8`                              |
| `surface`                                                                                  | `#1a1a1d`                                                             | `#ffffff`                              |
| `surface-hover`                                                                            | `#1f2025`                                                             | `#eef0f3`                              |
| `border`                                                                                   | `#282829`                                                             | `#d9dbe0`                              |
| `border-hover`                                                                             | `#3f3f43`                                                             | `#b9bcc4`                              |
| `text`                                                                                     | `#ffffff`                                                             | `#111114`                              |
| `text-75`, `text-50`, `text-25`, `text-10`                                                 | white at 75 / 50 / 25 / 10 % alpha                                    | `#111114` at 78 / 55 / 35 / 12 % alpha |
| `text-disabled`                                                                            | `#4c4c4d`                                                             | `#a6a7ad`                              |
| `primary`, `primary-hover`                                                                 | `#2dd4bf`, `#5eead4`                                                  | `#0f9d8a`, `#0b7f70`                   |
| `primary-soft`                                                                             | primary at 12 % alpha                                                 | primary at 12 % alpha                  |
| `primary-contrast`                                                                         | `#0b0b0c`                                                             | `#ffffff`                              |
| `danger`, `danger-soft`                                                                    | `#f87171`, 12 % alpha                                                 | `#dc2626`, 10 % alpha                  |
| `warning`, `warning-soft`                                                                  | `#fbbf24`, 14 % alpha                                                 | `#d97706`, 12 % alpha                  |
| `info`, `info-soft`                                                                        | `#38bdf8`, 14 % alpha                                                 | `#0284c7`, 12 % alpha                  |
| `success`, `success-soft`                                                                  | `var(--cube-primary)`, `var(--cube-primary-soft)`                     | -                                      |
| `radius`, `radius-lg`                                                                      | `5px`, `10px`                                                         | -                                      |
| `font-family`                                                                              | `"Inter", system-ui, -apple-system, "Segoe UI", "Roboto", sans-serif` | -                                      |
| `font-size`, `font-weight`                                                                 | `14px`, `500`                                                         | -                                      |
| `transition`                                                                               | `120ms ease`                                                          | -                                      |
| `focus-ring`                                                                               | `0 0 0 2px var(--cube-primary-soft)`                                  | -                                      |
| `shadow`                                                                                   | `0 8px 24px rgba(0, 0, 0, 0.45)`                                      | `0 8px 24px rgba(0, 0, 0, 0.12)`       |
| `z-overlay`                                                                                | `1000`                                                                | -                                      |
| `control-bg`, `control-color`, `control-focus-color`, `control-placeholder`                | `surface`, `text-75`, `text`, `text-25`                               | -                                      |
| `control-border`, `control-hover-border`, `control-focus-border`, `control-invalid-border` | `text-10`, `border-hover`, `primary`, `danger`                        | -                                      |
| `control-disabled-color`, `control-padding`, `control-radius`, `control-width`             | `text-disabled`, `0.75em`, `radius`, `16em`                           | -                                      |
| `label-color`, `label-font-size`                                                           | `text-75`, `calc(var(--cube-font-size) - 1px)`                        | -                                      |
| `overlay-bg`, `overlay-border`, `overlay-radius`, `overlay-shadow`, `overlay-padding`      | `surface`, `border`, `radius`, `shadow`, `0.35em`                     | -                                      |

### 3. Component tokens

Each component reads its own `--cube-<component>-<prop>` token first and falls back to the global layer
(`cube.token(select, panel-bg, var(--cube-overlay-bg))` compiles to `var(--cube-select-panel-bg, var(--cube-overlay-bg))`).
Component tokens are not set by default, so define them anywhere: `:root`, a wrapper, or inline on one element.

```css
/* pill buttons everywhere */
:root {
  --cube-button-radius: 999px;
  --cube-button-padding: 0.6em 1.2em;
}
```

```html
<!-- one violet button, nothing else changes -->
<button cubeButton variant="primary" style="--cube-button-primary-bg: #7c3aed; --cube-button-primary-color: #fff">Go</button>
<cube-input-text style="--cube-input-text-width: 24em" />
```

`<component>` is the selector without the `cube-` prefix (`button`, `input-text`, `multi-select`, `tree-select`, `split-button` ...).
To find the props of a component, read its stylesheet (`packages/components/src/lib/components/<name>/<name>.component.scss`): every
`cube.token(<component>, <prop>, <fallback>)` call is one token. The vocabulary is shared across families:

| Family                                                                                                                                                                                                                  | Common props (`--cube-<component>-…`)                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fields (`input-text`, `textarea`, `password`, `input-mask`, `input-number`, `input-otp`, `select`, `multi-select`, `autocomplete`, `tree-select`, `cascade-select`, `listbox`, `editor`, `date-picker`, `color-picker`) | `width`, `gap`, `padding`, `padding-sm`, `padding-lg`, `border-width`, `border`, `radius`, `bg`, `color`, `placeholder`, `font-family`, `font-size`, `font-size-sm`, `font-size-lg`, `font-weight`, `hover-border`, `focus-border`, `focus-color`, `focus-ring`, `invalid-border`, `invalid-focus-ring`, `disabled-color`, `label-color`, `label-font-size`, `label-font-weight`, `filled-bg`, `filled-border`, `filled-hover-bg`, `filled-hover-border`, `filled-focus-bg`                         |
| Popup panels (select-likes, `date-picker`, `password`, `color-picker`, `split-button`)                                                                                                                                  | `panel-bg`, `panel-border`, `panel-radius`, `panel-shadow`, `panel-padding`, `panel-z-index`; select-likes and `split-button` also `panel-max-height` (a length, `none` is not valid), which the free room in the viewport still caps                                                                                                                                                                                                                                                               |
| Option lists (`select`, `multi-select`, `autocomplete`, `listbox`, `cascade-select`)                                                                                                                                    | `option-padding`, `option-radius`, `option-color`, `option-active-bg`, `option-active-color`, `option-selected-color`, `option-disabled-color`, `group-color`, `group-font-size`, `group-font-weight`, `group-padding`, `empty-color`, `chevron-size`, `chevron-color`, `clear-color`, `clear-hover-bg`, `clear-hover-color`, `chip-bg`, `chip-color`, `chip-radius`, `chip-padding`, `chip-remove-color`, `filter-border`, `filter-bg`, `filter-color`, `filter-icon-color`, `filter-focus-border` |
| Buttons (`button`, `split-button`, `select-button`)                                                                                                                                                                     | `gap`, `padding(-sm/-lg)`, `border-width`, `border`, `radius`, `bg`, `color`, `font-*`, `line-height`, `icon-size`, `hover-bg`, `hover-border`, `hover-color`, `active-*`, `disabled-*`, `focus-ring`, `pressed-filter`, `pressed-transform`; `button` adds `<variant>-bg`, `<variant>-border`, `<variant>-color`, `<variant>-hover-*` per variant, `outlined-bg`, `rounded-radius`, `icon-only-padding`, `badge-*`, `link-color`, `text-color`                                                     |
| Toggles (`checkbox`, `radio-button`, `toggle-switch`, `check-indicator`)                                                                                                                                                | `size`, `bg`, `border`, `radius`, `checked-bg`, `checked-border`, `checked-hover-bg`, `checked-hover-border`, `hover-border`, `disabled-bg`, `disabled-border`, `disabled-color`, `focus-ring`, `invalid-border`, `label-color`, `gap`; `icon-color`/`icon-size` (checkbox), `dot-color`/`dot-size` (radio), `width`/`height`/`knob-*` (switch)                                                                                                                                                     |
| Ranges (`slider`, `knob`, `rating`)                                                                                                                                                                                     | `slider`: `track-bg`, `track-size`, `range-bg`, `handle-bg`, `handle-border`, `handle-size`; `knob`: `value-color`, `range-color`, `text-color`, `text-size`; `rating`: `on-color`, `off-color`, `icon-size`, `gap`, `hover-scale`                                                                                                                                                                                                                                                                  |
| Data (`table`, `tree`, `paginator`)                                                                                                                                                                                     | `table`: `header-bg/color/padding`, `cell-padding`, `row-hover-bg`, `row-selected-bg`, `stripe-bg`, `gridline`, `frozen-bg`, `resizer-color`, `sort-icon-color`, `filter-*`, `loading-*`; `tree`: `indent`, `item-padding`, `item-hover-bg`, `item-selected-bg`, `toggler-*`; `paginator`: `button-*`, `active-bg/border/color`, `report-*`, `gap`                                                                                                                                                  |
| Messages (`toast`)                                                                                                                                                                                                      | `width`, `offset`, `gap`, `bg`, `border`, `color`, `radius`, `shadow`, `padding`, `accent-width`, `success-color`, `info-color`, `warn-color`, `error-color`, `secondary-color`, `contrast-*`, `close-*`, `icon-size`, `z-index`                                                                                                                                                                                                                                                                    |

`cube-toggle-button` renders a `button[cubeButton]` (`default` when off, `primary` when on) and `cube-select-button` falls back to the matching `--cube-button-*` token, so button overrides also restyle them. The toggle only adds `--cube-toggle-button-invalid-{border,bg,color,focus-ring}`.

### 4. Plain CSS on stable class names

Components use `ViewEncapsulation.None` and BEM-style class names, so ordinary CSS from your app reaches every
internal element. Names are part of the public API and won't change without a major version. The pattern is
`cube-<component>` on the host, `.cube-<component>__<part>` for elements and `.cube-<component>--<state>` for modifiers, e.g.:

| Component  | Root                              | Elements                                                                                                                                    | Modifiers                                                                                                                                                                                                 |
| ---------- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| button     | `.cube-button`                    | `__label`, `__icon`, `__badge`, `__loader`                                                                                                  | `--default/--primary/--secondary/--success/--warning/--info/--danger/--ghost/--text/--link`, `--sm/--md/--lg`, `--outlined`, `--rounded`, `--loading`, `--icon-only`, `--active`, `--readonly`, `--block` |
| input-text | `cube-input-text.cube-input-text` | `__label`, `__control`, `__field`, `__icon`                                                                                                 | `--disabled`, `--invalid`, `--readonly`, `--filled`, `--block`, `--sm/--lg`, `--variant-filled`, `--icon-left`, `--icon-right`                                                                            |
| select     | `cube-select.cube-select`         | `__label`, `__trigger`, `__value` (`--placeholder`), `__chevron`, `__panel`, `__option` (`--active`, `--selected`, `--disabled`), `__empty` | `--open`, `--disabled`, `--invalid`, `--block`, `--has-value`, `--clearable`, `--sm/--lg`, `--variant-filled`                                                                                             |

```css
/* underline-style inputs in one form */
.login-form .cube-input-text .cube-input-text__field {
  border-width: 0 0 2px;
  border-radius: 0;
}
```

Library styles are injected when a component first renders, i.e. after your global stylesheet. Give overrides at
least the specificity shown above (root + element) so they win regardless of order.

Put such rules in a global stylesheet (`styles.scss`) or a component with `ViewEncapsulation.None`. Inside a
component with the default emulated encapsulation Angular scopes every selector to that component's own elements,
so it cannot reach the library's inner parts; there you would need `::ng-deep`, or better, the token layers above,
which work from anywhere.

## Browser support

Evergreen browsers supported by Angular 22. Popups (`cubeOverlayPanel`) render in the browser top layer through the native Popover
API, so they are never clipped by `overflow`, `transform` or z-index of ancestors; engines without it keep the plain `position: fixed`
positioning of `OverlayController`, which still works everywhere but can be clipped by such ancestors.

| Feature                                                                                              | Chrome / Edge | Safari | Firefox | Fallback                                        |
| ---------------------------------------------------------------------------------------------------- | ------------- | ------ | ------- | ----------------------------------------------- |
| Popover API (top-layer overlays, toasts)                                                             | 114+          | 17+    | 125+    | `position: fixed` inside the component          |
| `color-mix()` (used by a few token fallbacks, e.g. tree loading overlay, color picker handle shadow) | 111+          | 16.2+  | 113+    | override the component token with a plain color |

## Development

```bash
npm install
npm start            # serves the demo at http://localhost:4200
```

Requires Node 22.22 or newer, as Angular 22 does (the CI runs on Node 22). The `prepare` script installs [husky](https://typicode.github.io/husky/); the pre-commit hook runs
`lint-staged` (`eslint --fix` + `prettier` on TS/JS, `stylelint --fix` + `prettier` on SCSS, `prettier` on HTML/JSON/MD/YAML) and the commit-msg hook
runs [commitlint](https://commitlint.js.org/): `type(scope): subject` in the [Conventional Commits](https://www.conventionalcommits.org/) form, with a
subject that names the change (`commitlint.config.mjs` lists the types and rejects filler such as `wip` or `more refactor`).

| Task              | Command                                                                                                                              |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Build the library | `nx build components` (ng-packagr, partial compilation; runs `build-css` first, which emits `styles/theme.css`)                      |
| Build everything  | `npm run build`                                                                                                                      |
| Unit tests (Jest) | `npm test` / `nx test components` / `nx test demo`; single spec: `nx test components --testPathPatterns=checkbox`                    |
| End-to-end tests  | `npm run e2e` (Playwright in Chromium, Firefox and WebKit, run `npx playwright install` once)                                        |
| Coverage          | `npm run test:coverage`                                                                                                              |
| Typecheck         | `npm run typecheck` (`ngc` over the specs too, templates included; Jest only transpiles them and would not report type errors)       |
| Lint (ESLint)     | `npm run lint`                                                                                                                       |
| Lint styles       | `npm run stylelint`                                                                                                                  |
| Format (Prettier) | `npm run format` / `npm run format:check`                                                                                            |
| Demo code views   | `npm run generate-sources` (= `nx run demo:generate-sources`; runs automatically before build/serve/test/lint/typecheck of the demo) |
| New component     | `nx g @nx/angular:component packages/components/src/lib/components/<name>/<name>.component`                                          |
| Release           | `nx release` - conventional commits, versions `packages/components` from git tags, writes `CHANGELOG.md`, creates a GitHub release   |

CI (`.github/workflows/ci.yml`) runs on pushes to `master` and on pull requests: `commitlint` over the new commits, `prettier --check .`, `npm run stylelint`,
`nx run-many -t lint typecheck test build --configuration=ci` (Jest with coverage, uploaded as an artifact). Next to that job, one job per browser engine
builds the demo and runs the Playwright tests of that engine, so the three engines run in parallel.
A second workflow (`.github/workflows/pages.yml`) builds the demo on every push to `master` and publishes it on GitHub Pages,
with a page per route (`tools/write-demo-route-pages.mjs`) since GitHub Pages has no fallback to `index.html`.

Conventions for contributors (file naming, signal APIs, tokens, specs, demo pages) are documented in [CONVENTIONS.md](CONVENTIONS.md).

### Repository layout

```
apps/
  demo/                    Showcase app (nx serve demo), one page per component in src/app/pages/<name>/
  demo-e2e/                Playwright tests against the demo app
packages/
  components/              Publishable library: @degcube/cube-ui
    src/lib/base/          FormControlBase<T> (shared ControlValueAccessor plumbing), TextFieldBase<T> (shared text field inputs), ToggleControlBase<T> / CheckControlBase<T> (on/off controls), PopupControlBase<T> (form controls with a popup)
    src/lib/components/    One folder per component (button, input, select, table ...)
    src/lib/directives/    Attribute directives (cubeKeyFilter, cubeOverlayPanel)
    src/lib/helpers/       OverlayController, OptionNavigator, TreeViewState, icon set, option-list / tree-model / math utilities, diagnostics utilities
    src/lib/interfaces/    Shared types (SelectOption, MenuItem, TreeNode, ToastMessage, CubeSize, CubeVariant ...)
    src/lib/services/      NotificationService (toast API), logger, log sinks, error handler, HTTP diagnostics
    styles/                Theme tokens, mixins and the default theme (shipped with the package)
```

## License

[MIT](LICENSE). The icon set and the input mask build on third-party work: see [THIRD-PARTY-NOTICES.txt](THIRD-PARTY-NOTICES.txt).
