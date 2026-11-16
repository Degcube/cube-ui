# @degcube/cube-ui

Standalone, signal-based Angular component library with a token-driven theme, written for modern Angular:
`input()` / `output()` signals, `OnPush`, zoneless-ready, reactive forms via `ControlValueAccessor`, full keyboard and ARIA support, BEM class names as public API.

- Demo: <https://degcube.github.io/cube-ui/>
- Docs and source: <https://github.com/Degcube/cube-ui>
- Changelog: [CHANGELOG.md](https://github.com/Degcube/cube-ui/blob/master/CHANGELOG.md)
- License: MIT, third-party notices in `THIRD-PARTY-NOTICES.txt`

## Install

Not published on npm yet. Build the package from the repository (`npx nx build components`), run `npm pack` in `dist/packages/components`
and install the resulting `degcube-cube-ui-<version>.tgz`.

Peer dependencies: `@angular/common`, `@angular/core`, `@angular/forms`, `@angular/router` (`^22`) and `rxjs` (`^7.8`).

## Theme

Components are unstyled until a theme is loaded; every visual property reads a `--cube-*` custom property.

```scss
// Default theme: dark on :root, switchable/nestable via data-cube-theme="light|dark"
@use "@degcube/cube-ui/styles/theme";
```

```css
/* Prebuilt CSS, no Sass required */
@import "@degcube/cube-ui/styles/theme.css";
```

```scss
// Build your own: token set, selector, overrides
@use "@degcube/cube-ui/styles" as cube;

@include cube.theme(); // dark on :root
@include cube.theme(cube.$light, $selector: "[data-cube-theme='light']");
@include cube.theme(
  $overrides: (
    "primary": #ff5a5f,
  )
);
```

Four override layers, no `::ng-deep`: a theme (`cube.theme()` with the dark or light map, or your own), global tokens
(`--cube-primary`), component tokens (`--cube-button-radius`) and plain CSS on the stable `.cube-*` class names.

## Usage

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

## Components

| Group    | Components                                                                                                                                                                                                                                                                                                    |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Form     | AutoComplete, CascadeSelect, Checkbox, ColorPicker, DatePicker, Editor, FloatLabel, InputGroup, InputMask, InputNumber, InputOtp, InputText, KeyFilter (directive), Knob, Listbox, MultiSelect, Password, RadioButton, Rating, Select, SelectButton, Slider, Textarea, ToggleButton, ToggleSwitch, TreeSelect |
| Button   | Button, SplitButton                                                                                                                                                                                                                                                                                           |
| Data     | Table, Tree, Paginator                                                                                                                                                                                                                                                                                        |
| Messages | Toast (`NotificationService`)                                                                                                                                                                                                                                                                                 |
| Misc     | Icon (`<cube-icon name="check" />`), `cubeOverlayPanel` directive                                                                                                                                                                                                                                             |

## Browser support

Evergreen browsers supported by Angular 22. Popups render in the browser top layer through the native Popover API
(Chrome/Edge 114+, Safari 17+, Firefox 125+) so they are never clipped by `overflow` or `transform` ancestors; older
engines fall back to plain `position: fixed` positioning.
