import { Injectable, inject } from "@angular/core";
import { Title } from "@angular/platform-browser";
import { RouterStateSnapshot, TitleStrategy } from "@angular/router";

@Injectable()
export class DemoTitleStrategy extends TitleStrategy {
  private readonly _title = inject(Title);

  public override updateTitle(snapshot: RouterStateSnapshot): void {
    const title = this.buildTitle(snapshot);

    if (title)
      this._title.setTitle(`${title} · Cube UI`);
  }
}
