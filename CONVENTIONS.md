# Cube UI

Nx monorepo for an Angular 22 UI component library (`@degcube/cube-ui`, in `packages/components`) plus a showcase app (`apps/demo`).

## Commands

- `npm start` - serve the demo
- `nx build components` - build the publishable library (ng-packagr, partial compilation; also emits `styles/theme.css`)
- `nx test components` / `nx test demo` - Jest (zoneless test env). Single spec: `nx test components --testPathPatterns=checkbox`
- `npm run e2e` - Playwright against the production build of the demo app on port 4310 (`apps/demo-e2e`, `tools/serve-demo-dist.mjs`). Holds only what jsdom cannot show: layout, real pointer drags, the top layer, focus, native keyboard handling and full user flows.
- `npm run lint` (fails on warnings), `npm run typecheck` (`ngc` over the specs and their host templates, Jest does not type-check them), `npm run stylelint`, `npm run format`

## Library layout

```
packages/components/src/lib/
  base/form-control.base.ts      FormControlBase<T>: shared ControlValueAccessor plumbing (extend it for every form component)
  base/popup-control.base.ts     PopupControlBase<T>: FormControlBase plus overlay, openedChange and panel lifecycle (extend it for form controls with a popup)
  base/text-field.base.ts        TextFieldBase<T>: shared inputs, id, `#field` query and autofocus of text inputs (the template must declare `#field`)
  base/toggle-control.base.ts    ToggleControlBase<T> / CheckControlBase<T>: toggle and check style controls
  helpers/overlay.ts             OverlayController: open/close state + fixed positioning + outside-click/scroll/resize dismissal
  helpers/option-navigator.ts    OptionNavigator: highlighted entry of a flat option list reached through aria-activedescendant
  helpers/option-list-view.ts    OptionListView<T>: filter, visible options, navigator and keyboard shared by select, multi-select and listbox
  helpers/icons.ts               CUBE_ICONS inline SVG set + CubeIconName
  helpers/tree-model.ts          flatten/filter/propagation helpers shared by cube-tree and cube-tree-select
  helpers/tree-view.ts           TreeViewState<T>: expansion, selection and filter state shared by cube-tree and cube-tree-select
  helpers/texts.ts               CUBE_TEXTS_EN / CUBE_TEXTS_DE (every built-in text), formatText(), mergeTexts()
  helpers/*.ts                   other pure helpers (option-list, math); component-specific helpers may live in the component folder
  components/<name>/             name.component.ts|html|scss|spec.ts (+ optional *-template.directive.ts for content templates, name.helpers.ts, name.types.ts, topic files such as number-format.ts)
  components/icon/               <cube-icon name="check" /> (use this, never an icon font)
  components/check-indicator/    <cube-check-indicator [checked] [partial] />: decorative check box for option lists / trees
  directives/<name>/             name.directive.ts|spec.ts (attribute directives such as cubeKeyFilter, cubeOverlayPanel)
  pipes/<name>/                  name.pipe.ts|spec.ts (cubeText fills the {token}s of a text in a template)
  interfaces/texts.ts            CubeTexts: the shape of the built-in texts, one group per component plus `common`
  interfaces/                    SelectOption<T>, SelectOptionGroup<T>, TreeNode<T>, MenuItem, CubeSize ("sm" | "md" | "lg"), CubeVariant ("outlined" | "filled"), ...
  services/<name>.service.ts     root-provided services such as NotificationService (toast API)
  services/texts.service.ts      TextsService: language in use and its texts as a signal (use(), register())
  services/locale.service.ts     LocaleService: locale for dates and numbers as a signal, null follows the browser (use())
  services/diagnostics.*         logging stack: tokens, interceptor; LoggerService, log sinks and CubeErrorHandler live in services/ as well
packages/components/styles/      _tokens.scss (theme maps), _mixins.scss (theme() mixin, token() fn), theme.scss
apps/demo/src/app/pages/<name>/  name.page.ts|html: one showcase page per component, routed in app.routes.ts
```

## Conventions

- Standalone components only, `ChangeDetectionStrategy.OnPush`, zoneless. No `standalone: true` (it is the default).
- Signal APIs: `input()` / `input.required()`, `output()`, `computed()`, `signal()`, `viewChild()`. No decorator inputs/outputs.
- Strong typing everywhere: generics for option/value types (`SelectOption<T>`, `FormControlBase<T>`), no `any`, no `$any()` in templates, no `as unknown as`.
- Public inputs are `public readonly foo = input<T>(default)`. Private members are prefixed with `_` and use `inject()`.
- Host bindings go in the `host` metadata object, not `@HostBinding` / `@HostListener`.
- Member order (enforced by lint): `inject()` fields first, ordered public, protected, private, then the other fields, constructor, public methods, protected methods, private methods. Arrow-function fields count as methods.
- File naming: `name.component.ts|html|scss|spec.ts`, one folder per component under `src/lib/components/`. Always `templateUrl` + `styleUrl`.
- Component and directive files hold imports, then constants at the very top, the `let nextId = 0` counter and the class. Types go to `<folder>.types.ts` and functions to `<folder>.helpers.ts` in the same folder, also in the demo app. A constant used by a helper stays in the helpers file, so helpers never import from their component.
- Selectors use the `cube` prefix: elements `cube-foo`, attribute components/directives `cubeFoo` (e.g. `button[cubeButton], a[cubeButton]`). Attribute-selector components need `// eslint-disable-next-line @angular-eslint/component-selector`.
- Form components extend `FormControlBase<T>` or one of its specialisations above (`super(emptyValue)`), use `updateValue()` / `markTouched()`, and bind `isDisabled()` / `isInvalid` to host classes `cube-foo--disabled` / `cube-foo--invalid`. Emit a `valueChange`-style output only when it adds information beyond the form value (e.g. `selectionChange`). A component with another internal shape converts through `toFormValue()`. Overrides of `writeValue`, `setDisabledState`, `registerOnChange` and `registerOnTouched` must call `super`, which lint enforces.
- New form controls with a popup extend `PopupControlBase<T>` (the date picker predates it) (see select), which owns `overlay`, `openedChange`, `toggle()`, `close()` and closing on disable: implement `show()`, mark the panel `#panel`, open it with `openPanel(anchor)`, implement `onPanelRendered()` / `onPanelClosed()` and send Escape and Tab through `closeOnKey(event, focusAfterEscape)`. Other popups use `OverlayController` directly (see split-button). Both render the panel inside the component with `[style]="overlay.panelStyle()"`, the `cubeOverlayPanel` directive (native Popover API → top layer, so no clipping by overflow/transform ancestors) and `@include cube.overlay-surface(<component>);` in the panel's scss (`cube.overlay-panel` for panels with their own surface, as `&:where(.cube-overlay-panel)` when the panel also renders inline). Inline variants pass `[cubeOverlayPanel]="!inline()"`.
- Modal panels use `cube-dialog` (native `<dialog>` in the top layer; `[(open)]`, `busy`, `cubeDialogHeader` / `cubeDialogFooter` templates). Services that open UI from code create components with `helpers/dynamic-component.ts` (`attachComponent`, `createDetachedComponent`) instead of their own `createComponent` plumbing; `ConfirmService` opens through `DialogService`.
- No fixed text in the library, visible or for screen readers. A new text is a key in `CubeTexts` (the group of its component, `common` when several share it) with an English and a German entry in `helpers/texts.ts`. The key carries no comment: the English text is the reference. A component reads it through `protected readonly texts = inject(TextsService).texts` and `texts().group.key`, a `{token}` is filled by the `cubeText` pipe in a template and by `formatText()` in code. An input that carries a text is `input<string | null>(null)` and falls back with `??`, so `null` means the text of the language and an empty string stays empty. `helpers/texts.spec.ts` fails on a literal in a template.
- Accessibility: proper roles/aria attributes, full keyboard support, labels linked via `for`/`id` (module-level `let nextId = 0` counter).
- Styling: SCSS with `encapsulation: ViewEncapsulation.None` and BEM class names (`cube-foo` host class, `.cube-foo__part`, `.cube-foo--state`). Class names are public API.
- Every visual property reads a component token via `cube.token(<component>, <prop>, <fallback>)` (`@use "../../../../styles/mixins" as cube;`), falling back to the semantic/global `--cube-*` tokens in `styles/_tokens.scss` (`control-*` for inputs, `overlay-*` for panels, palette otherwise). No hard-coded colors. Do not add global tokens casually; component tokens are free.
- Comments only where the code cannot speak for itself: reasons, workarounds, non-obvious behaviour, complex concepts. No comments that restate a name, type or line, no section headings.
- The exception is the public API: every public `input()`, `model()` and `output()` of an exported class has a doc comment that says what it does and which values it expects, as far as that can be defined: units, ranges, formats, what `null`, empty or `0` mean, the meaning of each union member. An output says what it emits and what triggers it. Write it from the behaviour of this code, in our own words.
- No doc comment above a class, in the library, the demo or the specs. A fact worth keeping goes onto the member it concerns, next to the code as a reason, or into the README.
- No en or em dashes anywhere (code, strings, comments, docs). Use a hyphen, a colon or reword.
- TypeScript: double quotes, semicolons, explicit accessibility modifiers, explicit return types (also on arrow functions), `===` only, print width 160, `if` and loop bodies without braces on their own line (`tools/prettier-body-newline.mjs`), a blank line before and after every `if` and loop, before every `return` that is not the first statement of its block, after a group of variable declarations and after a multi-line statement, declarations grouped with `const` before `let` and `const` functions in their own group below, unless the order matters (see `eslint.config.mjs` / `.prettierrc`).
- `packages/components/src/index.ts` is the public API, grouped by kind (Base, Components, Directives, Helpers, Interfaces, Services). Add a symbol on purpose; tokens and helpers that only wire the library together stay out, and a file that holds both public and internal symbols uses named exports there.
- Shared API vocabulary (do not invent variants): `inputId` (id of the focusable element, generated fallback), `ariaLabel` / `ariaLabelledBy`, `size: CubeSize`, `variant: CubeVariant`, `block`, `clearable`, `emptyMessage` / `emptyFilterMessage`, `filterPlaceholder`, `openedChange`, `selectionChange`. Outputs never start with `on`.
- Reuse before writing: `cubePointerDrag` for pointer drags, `OptionListView` for filterable option lists, `@include cube.option-list-parts(...)` for their styles, `cube-check-indicator` for check marks in lists/trees, `@include cube.filter-box(<component>)` for panel search boxes, the mixins in `styles/_mixins.scss` for control roots, text fields, dropdown triggers, option rows, chips, check controls, tree items and dismiss buttons, `helpers/tree-model.ts` for tree logic, `helpers/option-list.ts` for option/group lists and select-all, `helpers/option-navigator.ts` for keyboard navigation of flat option lists, `helpers/math.ts` for clamp/snap. Duplicated markup or logic between components is a bug.
- Blur handling in components with several focusable parts (trigger + filter/clear/panel) goes through `markTouchedOnLeave(event)` so moving focus inside the component never marks the control touched.
- Popups on `OverlayController` directly open through `overlay.showAndMeasure(anchor, panel, injector)` so the real panel size is used for flipping and viewport clamping (`openPanel()` does this for `PopupControlBase`).
- Logging goes through `LoggerService` (`inject(LoggerService).scoped("<area>")`), never `console.*`. Log sinks must not call the logger, and context carries ids rather than personal data.
- Timers, observers and document listeners are always cleaned up through `destroyRef.onDestroy(...)`. No `ngDoCheck`.
- Add a Jest spec next to each component; test through a small host component with `await fixture.whenStable()` (no `detectChanges()` loops). Cover: value in/out via FormControl, disabled via control, invalid after touch, keyboard interaction.
- Every library file with logic has its own spec next to it, also helpers and services: `number-format.ts` is tested in `number-format.spec.ts`, never in the spec of a component that uses it. Only types, plain data and abstract base classes covered through their components need none.
- Test names have three parts: what is tested, the scenario, the expected behaviour. `describe("SliderComponent") > describe("keydown") > it("on a disabled handle: leaves the key to the browser")`.
  - What is tested: a `describe` per public entry point, written as it is used: `open()`, `[max]`, `keydown`, `pointer drag`, `form control`. A pure function is `describe("isSafeUrl()")`. Never a protected or private member.
  - Scenario, then `: `, then the expected behaviour in the present tense. The scenario names the state or input, `by default` when there is none. No `should`, `works` or `correctly`.
  - One setup and one action per test, however many results it has. Two tests with the same setup and the same action are one test, also across `describe`s. Separate tests need a different setup, a different action or a different input: `[inputId]` and `[ariaLabel]` stay apart even on the same render.
  - An output is a result of an action, so the test of that action checks it: `describe("click") > it("on an option: closes the panel and emits (selectionChange)")`. A `describe("(slideEnd)")` remains only for scenarios no action test covers.
  - Playwright specs: one file per component in `apps/demo-e2e/src/components/<name>.spec.ts`, whole flows in `apps/demo-e2e/src`, helpers used by several specs in `apps/demo-e2e/src/helpers.ts`.
  - Playwright uses the same form, with the feature or flow a user sees instead of the entry point: `test.describe("Orders with RxJS") > test.describe("status save") > test("server down: rolls back the row with its reference")`. A flow may check several steps.
- Commit messages follow Conventional Commits, checked by commitlint in the commit-msg hook and in CI (`commitlint.config.mjs`): `type(scope): subject`, type one of feat, fix, refactor, perf, test, docs, style, build, ci, chore, revert; scope the component or area in kebab-case (`table`, `date-picker`, `demo`, `ci`); subject in the imperative, lower-case, at least three words that name what changed and how (`feat(table): split column resize into a directive`). Filler such as `state`, `wip` or `more refactor` is rejected, as are en and em dashes. `nx release` builds the changelog from these messages.
- Only the author appears in the git log: no `Co-Authored-By` trailer and no "Generated with" line in a commit message or a pull request description (a squash merge copies the PR body into the commit). commitlint rejects both.
- Commits are the author's decision, always. Tooling and assistants never commit on their own, but push for it: when work is done, or a new feature starts while finished work is uncommitted, say so and propose a complete message in the format above before carrying on with the next instruction, and again on later instructions while that work stays uncommitted.
- Each component gets a demo page in `apps/demo/src/app/pages/<name>/` using the shared classes from `apps/demo/src/styles.scss` (`.page`, `.card`, `.row`, `.stack`, `.hint`, `.output`) and a hardcoded route in `appRoutes`. A route with `children` is a sidebar group, so the routes also drive the sidebar. `tools/generate-demo-sources.mjs` emits the git-ignored `<name>.page.sources.ts` per page, including other `.ts` files of the page folder as extra tabs, the route resolves it as `sources`, and `app.html` renders one `<cube-code-view>` with the sources of the active route.
