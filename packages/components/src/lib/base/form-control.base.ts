import { ChangeDetectorRef, DestroyRef, Directive, ElementRef, WritableSignal, computed, effect, inject, input, signal, untracked } from "@angular/core";
import { ControlValueAccessor, NgControl, ValueChangeEvent } from "@angular/forms";
import { Subscription } from "rxjs";

@Directive()
export abstract class FormControlBase<T> implements ControlValueAccessor {
  protected readonly ngControl = inject(NgControl, { optional: true, self: true });
  protected readonly destroyRef = inject(DestroyRef);
  protected readonly hostElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly _cdr = inject(ChangeDetectorRef);

  /** Disables the control whatever the form control says. `false` leaves the decision to the form control. */
  public readonly disabled = input<boolean>(false);
  /**
   * Forces the invalid state. `false` leaves it to the form control, which shows as invalid once it fails validation and is touched or changed.
   * A `[formField]` sets it by itself, and there it counts like the state of a form control.
   */
  public readonly invalid = input<boolean>(false);

  /** Written by the form (writeValue) and by the component (updateValue). */
  public readonly value: WritableSignal<T>;

  /** True when either the `disabled` input or the form control disables the component. */
  public readonly isDisabled = computed(() => this.disabled() || this._controlDisabled());
  /**
   * Set by components whose instances share one control (radios, checkbox arrays): Angular writes a new value only to the
   * accessor that emitted it, so the sibling instances have to follow the control themselves.
   */
  protected readonly followsControlValue: boolean = false;

  private readonly _controlDisabled = signal<boolean>(false);
  private readonly _attachedControls = signal<number>(0);
  private readonly _emptyValue: T;
  private _onChange?: (value: unknown) => void;
  private _onTouched?: () => void;

  /** @param emptyValue Value used when the form writes null/undefined (e.g. "" for text, null for selections, false for toggles). */
  // eslint-disable-next-line @angular-eslint/prefer-inject -- plain value passed by the subclass, not a DI token
  constructor(emptyValue: T) {
    this._emptyValue = emptyValue;
    this.value = signal<T>(emptyValue);

    // Registering here instead of providing NG_VALUE_ACCESSOR gives the component the validity and touched state of its control.
    if (this.ngControl) {
      this.ngControl.valueAccessor = this;
    }

    // Angular calls registerOnChange for every control it attaches, so a swapped control gets followed and the old one let go.
    effect((onCleanup) => {
      this._attachedControls();

      const subscription = untracked(() => this._followControlEvents());

      onCleanup(() => subscription?.unsubscribe());
    });

    // The `disabled` input never reaches setDisabledState, so only `isDisabled` sees both sources.
    effect(() => {
      if (this.isDisabled())
        untracked(() => this.onDisabled());
    });
  }

  public writeValue(value: T | null | undefined): void {
    this.value.set(value === null || value === undefined ? this._emptyValue : value);
  }

  public registerOnChange(fn: (value: unknown) => void): void {
    this._onChange = fn;
    this._attachedControls.update((count) => count + 1);
  }

  public registerOnTouched(fn: () => void): void {
    this._onTouched = fn;
  }

  public setDisabledState(isDisabled: boolean): void {
    this._controlDisabled.set(isDisabled);
  }

  /** True when the `invalid` input is set, or the attached form control is invalid and has been touched or changed. */
  public get isInvalid(): boolean {
    const control = this.ngControl;
    const forced = this.invalid() && !this._hasSignalField();

    return forced || (!!control && !!control.invalid && (!!control.touched || !!control.dirty));
  }

  /** Runs when the `disabled` input or the form control disables the component. End what is in progress here, such as an open panel or a running timer. */
  protected onDisabled(): void {
    // Most controls have nothing in progress.
  }

  /** Turns a value into what the form receives, for components that work with another shape internally. */
  protected toFormValue(value: T): unknown {
    return value;
  }

  /** Sets the value from user interaction and propagates it to the form. */
  protected updateValue(value: T): void {
    this.value.set(value);
    this._onChange?.(this.toFormValue(value));
  }

  protected markTouched(): void {
    this._onTouched?.();
  }

  /**
   * Blur handler for components with several focusable parts (trigger + filter input, clear button, panel):
   * only reports a touch when focus actually leaves the component, not when it moves between its parts.
   *
   * @returns True when focus left the component.
   */
  protected markTouchedOnLeave(event: FocusEvent): boolean {
    const next = event.relatedTarget;

    if (next instanceof Node && this.hostElement.contains(next))
      return false;

    this.markTouched();

    return true;
  }

  /** The control of a `[formField]` has no `events`. */
  private _hasSignalField(): boolean {
    const control = this.ngControl?.control;

    return !!control && !control.events;
  }

  private _followControlEvents(): Subscription | undefined {
    // Status/touched changes can happen outside of this component (e.g. markAllAsTouched), so re-render on control events.
    // The control of a `[formField]` has no `events`: it renders through its signals.
    return this.ngControl?.control?.events?.subscribe((event) => {
      if (this.followsControlValue && event instanceof ValueChangeEvent)
        this.writeValue(event.value as T);

      this._cdr.markForCheck();
    });
  }
}
