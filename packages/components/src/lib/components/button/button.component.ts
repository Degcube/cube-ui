import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  HostAttributeToken,
  ViewEncapsulation,
  afterEveryRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from "@angular/core";
import { CubeIconName } from "../../helpers/icons";
import { CubeSize } from "../../interfaces/cube-size";
import { IconComponent } from "../icon/icon.component";
import { ButtonIconPosition, ButtonVariant } from "./button.types";

@Component({
  // Attribute component: it enhances native <button>/<a> elements instead of wrapping them.
  // eslint-disable-next-line @angular-eslint/component-selector
  selector: "button[cubeButton], a[cubeButton]",
  imports: [IconComponent],
  templateUrl: "./button.component.html",
  styleUrl: "./button.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    "[class]": "hostClasses()",
    "[class.cube-button--active]": "active()",
    "[class.cube-button--readonly]": "readonly() && !disabled()",
    "[class.cube-button--block]": "block()",
    "[class.cube-button--outlined]": "outlined()",
    "[class.cube-button--rounded]": "rounded()",
    "[class.cube-button--loading]": "loading()",
    "[class.cube-button--icon-only]": "iconOnly()",
    "[attr.disabled]": "disabled() || loading() ? '' : null",
    "[attr.aria-disabled]": "disabled() || readonly() || loading() || null",
    "[attr.aria-busy]": "loading() || null",
    "[attr.tabindex]": "disabled() ? -1 : hostTabindex",
    "[attr.type]": "type()",
  },
})
export class ButtonComponent {
  /** A `tabindex` the consumer wrote on the element, which the binding of the disabled state would otherwise remove. */
  protected readonly hostTabindex = inject(new HostAttributeToken("tabindex"), { optional: true });

  /** Native `type` attribute. `submit` and `reset` act on the surrounding form; the default `button` does not, unlike a plain `<button>`. */
  public readonly type = input<"button" | "submit" | "reset">("button");
  /**
   * Look of the button: `default` is the neutral outline, `primary`, `success`, `warning`, `info` and `danger` tint it with their palette colour,
   * `secondary` is a neutral fill, `ghost` and `text` are borderless with a fill only on hover, and `link` looks like an inline link.
   */
  public readonly variant = input<ButtonVariant>("default");
  /** Scale of font and padding: `sm` is smaller, `lg` larger than the base size `md`. */
  public readonly size = input<CubeSize>("md");
  /** Switches to the neutral disabled look, takes the button out of the tab order and blocks clicks, also on an `<a>` host. */
  public readonly disabled = input<boolean>(false);
  /** Blocks clicks and hover feedback but keeps the normal look and the tab stop. Sets `aria-disabled`. */
  public readonly readonly = input<boolean>(false);
  /** Keeps the highlighted look, for a toggle or a menu trigger that is on. Only visual, it sets no `aria-pressed`. */
  public readonly active = input<boolean>(false);
  /** Stretches the button to the full width of its container. */
  public readonly block = input<boolean>(false);
  /** Drops the fill and keeps the border. `default` only gets a stronger border, `ghost`, `text` and `link` do not change. */
  public readonly outlined = input<boolean>(false);
  /** Turns the corners into a pill shape. */
  public readonly rounded = input<boolean>(false);
  /** Shows a spinner in front of the label, hides `icon`, sets `aria-busy` and blocks clicks. A `<button>` host is disabled meanwhile. */
  public readonly loading = input<boolean>(false);
  /** Built-in icon next to the label, on the side set by `iconPos`. `null` shows none. */
  public readonly icon = input<CubeIconName | null>(null);
  /** Side of the label that `icon` sits on. The `loading` spinner ignores it and always comes first. */
  public readonly iconPos = input<ButtonIconPosition>("left");
  /** Text of a small pill after the label, such as a count. `null` or an empty string hides it. */
  public readonly badge = input<string | null>(null);

  /** True when the projected content has no text, so only an icon is shown (add an `aria-label`). */
  protected readonly iconOnly = signal<boolean>(false);
  protected readonly hostClasses = computed(() => `cube-button cube-button--${this.variant()} cube-button--${this.size()}`);

  private readonly _label = viewChild.required<ElementRef<HTMLElement>>("label");

  constructor() {
    // The projected content is only known once rendered (and can change), so measure it after every render.
    // Setting an unchanged value does not schedule another render, so this cannot loop.
    afterEveryRender({ read: (): void => this.iconOnly.set((this._label().nativeElement.textContent ?? "").trim() === "") });

    // Capture phase, because Angular merges all (click) listeners of an element into one DOM listener: a host binding
    // could not stop the consumer's handler on the same element.
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

    const destroyRef = inject(DestroyRef);

    // `auxclick` is the middle click, which opens the `href` of an <a> host in a new tab.
    for (const type of ["click", "auxclick"]) {
      host.addEventListener(type, this._blockClick, { capture: true });
      destroyRef.onDestroy(() => host.removeEventListener(type, this._blockClick, { capture: true }));
    }
  }

  private readonly _blockClick = (event: Event): void => {
    // <a> elements ignore the disabled property, so guard clicks for both host types.
    if (this.disabled() || this.readonly() || this.loading()) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  };
}
