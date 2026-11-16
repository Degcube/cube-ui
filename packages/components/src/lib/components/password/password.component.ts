import { ChangeDetectionStrategy, Component, ElementRef, Injector, ViewEncapsulation, computed, inject, input, signal, viewChild } from "@angular/core";
import { TextFieldBase } from "../../base/text-field.base";
import { OverlayPanelDirective } from "../../directives/overlay-panel/overlay-panel.directive";
import { OverlayController } from "../../helpers/overlay";
import { TextsService } from "../../services/texts.service";
import { IconComponent } from "../icon/icon.component";
import { PasswordStrength } from "./password.types";

/** Default "medium" rule: at least 6 characters and two of lower case, upper case and digit, in any script. */
export const PASSWORD_MEDIUM_REGEX = /^(?:(?=.*\p{Ll})(?=.*[\p{Lu}\p{Nd}])|(?=.*\p{Lu})(?=.*\p{Nd})).{6,}/u;
/** Default "strong" rule: at least 8 characters with lower case, upper case and a digit, in any script. */
export const PASSWORD_STRONG_REGEX = /^(?=.*\p{Ll})(?=.*\p{Lu})(?=.*\p{Nd}).{8,}/u;

@Component({
  selector: "cube-password",
  imports: [IconComponent, OverlayPanelDirective],
  templateUrl: "./password.component.html",
  styleUrl: "./password.component.scss",
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  host: {
    class: "cube-password",
    "[class.cube-password--disabled]": "isDisabled()",
    "[class.cube-password--invalid]": "isInvalid",
    "[class.cube-password--block]": "block()",
    "[class.cube-password--unmasked]": "!masked()",
    "[class.cube-password--open]": "overlay.open()",
    "[class.cube-password--sm]": "size() === 'sm'",
    "[class.cube-password--lg]": "size() === 'lg'",
    "[class.cube-password--variant-filled]": "variant() === 'filled'",
    "[class.cube-password--filled]": "value() !== ''",
  },
})
export class PasswordComponent extends TextFieldBase<string> {
  protected readonly texts = inject(TextsService).texts;
  private readonly _injector = inject(Injector);

  /** Token for the native `autocomplete` attribute. Keep `current-password` for a login and use `new-password` for a sign-up form. */
  public readonly autocomplete = input<string>("current-password");
  /** Character limit for typing and pasting, set as native `maxlength`. `null` sets none. Values from the form are not cut. */
  public readonly maxlength = input<number | null>(null);
  /** Shows an eye button that reveals/hides the typed characters. */
  public readonly toggleMask = input<boolean>(false);
  /** Adds a button that empties the value and focuses the field. Visible while there is a value and the field is editable. */
  public readonly clearable = input<boolean>(false);
  /** Shows the strength meter: in an overlay while the field has focus, or always below it with `inline`. A read-only or disabled field opens no overlay. */
  public readonly feedback = input<boolean>(true);
  /** Renders the meter permanently below the field instead of in an overlay on focus, also while read-only or disabled. Only used with `feedback`. */
  public readonly inline = input<boolean>(false);
  /** Prompt in the meter while the field is empty. `null` takes the text of the current language from `TextsService`. */
  public readonly promptLabel = input<string | null>(null);
  /** Rating text for a value that matches neither `mediumRegex` nor `strongRegex`. `null` takes the text of the current language from `TextsService`. */
  public readonly weakLabel = input<string | null>(null);
  /** Shown for a value that matches `mediumRegex` but not `strongRegex`. `null` takes the text of the current language from `TextsService`. */
  public readonly mediumLabel = input<string | null>(null);
  /** Appears once the value matches `strongRegex`, which outranks `mediumRegex`. `null` takes the text of the current language from `TextsService`. */
  public readonly strongLabel = input<string | null>(null);
  /**
   * Rates a value as medium when it matches and `strongRegex` does not. Defaults to `PASSWORD_MEDIUM_REGEX`: at least 6 characters and two of lower case,
   * upper case and digit, where letters and digits of every script count. Only the meter reads it, it does not validate the form value.
   */
  public readonly mediumRegex = input<RegExp>(PASSWORD_MEDIUM_REGEX);
  /**
   * Rates a value as strong when it matches. Defaults to `PASSWORD_STRONG_REGEX`: at least 8 characters with lower case, upper case and a digit.
   * Only the meter reads it, it does not validate the form value.
   */
  public readonly strongRegex = input<RegExp>(PASSWORD_STRONG_REGEX);

  /** Strength of the current value according to `mediumRegex` / `strongRegex`; "" while empty. */
  public readonly strength = computed<PasswordStrength>(() => {
    const value = this.value();

    if (!value)
      return "";

    if (this._matches(this.strongRegex(), value))
      return "strong";

    if (this._matches(this.mediumRegex(), value))
      return "medium";

    return "weak";
  });

  protected readonly masked = signal<boolean>(true);
  protected readonly overlay = new OverlayController({ host: this.hostElement, destroyRef: this.destroyRef, estimatedHeight: 80 });
  protected readonly strengthLabel = computed<string>(() => {
    switch (this.strength()) {
      case "weak":
        return this.weakLabel() ?? this.texts().password.weak;
      case "medium":
        return this.mediumLabel() ?? this.texts().password.medium;
      case "strong":
        return this.strongLabel() ?? this.texts().password.strong;
      default:
        return this.promptLabel() ?? this.texts().password.prompt;
    }
  });
  /** Meter fill as a fraction of three segments. */
  protected readonly meterLevel = computed<number>(() => ["", "weak", "medium", "strong"].indexOf(this.strength()));
  protected readonly meterId = computed(() => `${this.resolvedId()}-meter`);
  protected readonly showsMeter = computed(() => this.feedback() && (this.inline() || this.overlay.open()));

  private readonly _panel = viewChild<ElementRef<HTMLElement>>("panel");

  constructor() {
    super("");
  }

  public clear(): void {
    if (this.isDisabled() || this.readonly() || !this.value())
      return;

    this.updateValue("");
    this.focus();
  }

  protected override onDisabled(): void {
    this.overlay.close();
  }

  protected toggleMasked(): void {
    this.masked.update((masked) => !masked);
  }

  protected onInput(event: Event): void {
    this.updateValue((event.target as HTMLInputElement).value);
    this._showMeter();
  }

  protected onFocus(): void {
    this._showMeter();
  }

  protected onBlur(): void {
    this.overlay.close();
    this.markTouched();
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === "Escape" && this.overlay.open()) {
      event.preventDefault();
      this.overlay.close();
    }
  }

  protected onButtonPointerDown(event: Event): void {
    // Keep the focus (and the strength overlay) on the input while the eye/clear button is clicked.
    event.preventDefault();
  }

  /** Opens the strength overlay; a readonly or disabled field has nothing to rate, and the inline meter is always visible. */
  private _showMeter(): void {
    if (!this.feedback() || this.inline() || this.readonly() || this.isDisabled() || this.overlay.open())
      return;

    this.overlay.showAndMeasure(this.fieldRef().nativeElement, this._panel, this._injector);
  }

  /** A `g` or `y` regex starts at the position its previous `test` ended, so it gets sent back to the start of the text. */
  private _matches(regex: RegExp, value: string): boolean {
    regex.lastIndex = 0;

    return regex.test(value);
  }
}
