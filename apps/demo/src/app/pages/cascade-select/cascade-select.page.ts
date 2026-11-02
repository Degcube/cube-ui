import { JsonPipe } from "@angular/common";
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from "@angular/core";
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from "@angular/forms";
import { ButtonComponent, CascadeOption, CascadeSelectComponent, CascadeSelectOptionTemplateDirective, IconComponent } from "@cube-ui/components";
import { formValueSignal } from "../../shared/form-demo";
import { City } from "./cascade-select.types";

@Component({
  selector: "cube-cascade-select-page",
  imports: [JsonPipe, ReactiveFormsModule, ButtonComponent, CascadeSelectComponent, CascadeSelectOptionTemplateDirective, IconComponent],
  templateUrl: "./cascade-select.page.html",
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CascadeSelectPage {
  protected readonly lastGroup = signal<string>("none");
  protected readonly lastCity = signal<City | null>(null);
  protected readonly opened = signal<boolean>(false);
  protected readonly loading = signal<boolean>(true);

  protected readonly cities: CascadeOption<City>[] = [
    {
      label: "Germany",
      items: [
        {
          label: "Bavaria",
          items: [
            { label: "Munich", value: { code: "muc", name: "Munich" } },
            { label: "Nuremberg", value: { code: "nue", name: "Nuremberg" } },
            { label: "Augsburg", value: { code: "agb", name: "Augsburg" } },
          ],
        },
        {
          label: "Hesse",
          items: [
            { label: "Frankfurt", value: { code: "fra", name: "Frankfurt" } },
            { label: "Kassel", value: { code: "ksf", name: "Kassel" } },
          ],
        },
      ],
    },
    {
      label: "Austria",
      items: [
        {
          label: "Tyrol",
          items: [
            { label: "Innsbruck", value: { code: "inn", name: "Innsbruck" } },
            { label: "Kufstein", value: { code: "kuf", name: "Kufstein" } },
          ],
        },
        {
          label: "Styria",
          items: [
            { label: "Graz", value: { code: "grz", name: "Graz" } },
            { label: "Leoben", value: { code: "leo", name: "Leoben" } },
          ],
        },
      ],
    },
    {
      label: "Switzerland",
      items: [
        {
          label: "Zurich",
          items: [
            { label: "Zurich", value: { code: "zrh", name: "Zurich" } },
            { label: "Winterthur", value: { code: "win", name: "Winterthur" } },
          ],
        },
        {
          label: "Bern",
          items: [
            { label: "Bern", value: { code: "brn", name: "Bern" } },
            { label: "Thun", value: { code: "thu", name: "Thun" } },
            { label: "Biel", value: { code: "bie", name: "Biel" }, disabled: true },
          ],
        },
        {
          label: "Grisons",
          items: [
            { label: "Chur", value: { code: "chr", name: "Chur" } },
            { label: "Davos", value: { code: "dav", name: "Davos" } },
          ],
        },
      ],
    },
    { label: "Liechtenstein", disabled: true, items: [{ label: "Vaduz", value: { code: "vdz", name: "Vaduz" } }] },
  ];

  protected readonly files: CascadeOption<string>[] = [
    {
      label: "Projects",
      icon: "folder",
      items: [
        { label: "Website", icon: "folder", items: [{ label: "index.html", icon: "file", value: "/projects/website/index.html" }] },
        { label: "roadmap.md", icon: "file", value: "/projects/roadmap.md" },
      ],
    },
    {
      label: "Replays",
      icon: "folder",
      items: [
        { label: "semifinal.rofl", icon: "file", value: "/replays/semifinal.rofl" },
        { label: "final.rofl", icon: "file", value: "/replays/final.rofl" },
      ],
    },
    { label: "notes.txt", icon: "file", value: "/notes.txt" },
  ];

  protected readonly form = new FormGroup({
    city: new FormControl<City | null>(null, { validators: [Validators.required] }),
    file: new FormControl<string | null>("/replays/final.rofl"),
  });

  protected readonly formValue = formValueSignal(this.form);

  /** Simulates a server round trip: the options arrive 1.5 s after the page opened. */
  protected readonly loadedCities = signal<CascadeOption<City>[]>([]);

  constructor() {
    const timer = setTimeout(() => {
      this.loadedCities.set(this.cities);
      this.loading.set(false);
    }, 1500);

    inject(DestroyRef).onDestroy(() => clearTimeout(timer));
  }

  protected readonly compareCity = (a: City, b: City): boolean => a.code === b.code;

  protected submit(): void {
    this.form.markAllAsTouched();
  }

  protected reset(): void {
    this.form.reset({ file: "/replays/final.rofl" });
  }
}
