import { ChangeDetectionStrategy, Component } from "@angular/core";
import { RouterLink } from "@angular/router";
import { appRoutes } from "../../app.routes";

@Component({
  selector: "cube-getting-started-page",
  imports: [RouterLink],
  templateUrl: "./getting-started.page.html",
  styleUrl: "./getting-started.page.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GettingStartedPage {
  protected readonly install = `git clone https://github.com/Degcube/cube-ui.git
cd cube-ui
npm ci
npx nx build components
cd dist/packages/components
npm pack`;

  protected readonly peerDeps = ["@angular/common ^22", "@angular/core ^22", "@angular/forms ^22", "@angular/router ^22", "rxjs ^7.8"];

  protected readonly themeDefault = `// styles.scss - default theme (dark on :root, switchable via data-cube-theme)
@use "@degcube/cube-ui/styles/theme";`;

  protected readonly themePrebuilt = `/* styles.css - prebuilt CSS, no Sass needed */
@import "@degcube/cube-ui/styles/theme.css";`;

  protected readonly themeMixin = `// styles.scss - build your own: pick a token set, a selector, overrides
@use "@degcube/cube-ui/styles" as cube;

@include cube.theme(); // dark on :root
@include cube.theme(cube.$light, $selector: "[data-cube-theme='light']");
@include cube.theme($overrides: ("primary": #ff5a5f));`;

  protected readonly usageTs = `import { Component, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ButtonComponent, InputTextComponent, SelectComponent, SelectOption } from "@degcube/cube-ui";

@Component({
  selector: "app-hello",
  imports: [FormsModule, ButtonComponent, InputTextComponent, SelectComponent],
  template: \`
    <cube-input-text label="Name" [(ngModel)]="name" />
    <cube-select label="Role" [options]="roles" [(ngModel)]="role" />
    <button cubeButton variant="primary">Save</button>
  \`,
})
export class HelloComponent {
  protected name = "";
  protected role: string | null = null;
  protected readonly roles: SelectOption<string>[] = [
    { label: "Admin", value: "admin" },
    { label: "User", value: "user" },
  ];
}`;

  protected readonly groups = appRoutes.filter((route) => route.children && route.title !== "Getting started");
}
