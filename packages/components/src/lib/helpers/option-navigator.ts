import { ElementRef, computed, linkedSignal } from "@angular/core";
import { nextEnabledIndex } from "./option-list";

export interface OptionNavigatorOptions<T> {
  /** Prefix of the option ids: `<id>-option-<index>`. */
  id: string;
  /** The flat list in rendered order. */
  options: () => readonly T[];
  /** The rendered option elements, in the same order. */
  elements: () => readonly ElementRef<HTMLElement>[];
  /** Whether the list is on screen; `activeId` stays null while it is not. Default: always. */
  visible?: () => boolean;
  /** Decides if a new entry replaces an old one, so the highlight survives options rebuilt as new objects. Default: only the identical object. */
  same?: (a: T, b: T) => boolean;
}

export class OptionNavigator<T extends { disabled?: boolean }> {
  /** Index of the highlighted entry, -1 for none. Follows the entry when the options change, and is cleared when the entry is gone. */
  public readonly active = linkedSignal<readonly T[], number>({
    source: () => this._config.options(),
    computation: (options, previous) => {
      const entry = previous?.source[previous.value];

      return entry === undefined ? -1 : this._follow(options, entry);
    },
  });
  public readonly activeId = computed<string | null>(() => {
    const visible = this._config.visible?.() ?? true;

    return visible && this.active() >= 0 ? this.optionId(this.active()) : null;
  });

  private readonly _config: OptionNavigatorOptions<T>;

  constructor(config: OptionNavigatorOptions<T>) {
    this._config = config;
  }

  public optionId(index: number): string {
    return `${this._config.id}-option-${index}`;
  }

  public firstEnabled(): number {
    return this._nextEnabled(-1, 1);
  }

  public lastEnabled(): number {
    return this._nextEnabled(this._config.options().length, -1);
  }

  public setActive(index: number): void {
    this.active.set(index);
    this.scrollToActive();
  }

  /** Highlights the entry under the pointer. Pass `disabled` when a component greys out more than the entries with `disabled` set. */
  public hover(index: number, disabled: boolean | undefined = this._config.options()[index]?.disabled): void {
    if (!disabled)
      this.active.set(index);
  }

  /** Skips only entries with `disabled` set, so anything else a component greys out stays reachable. */
  public move(direction: 1 | -1): void {
    const next = this._nextEnabled(this.active(), direction);

    if (next >= 0)
      this.setActive(next);
  }

  public scrollToActive(): void {
    this._config.elements()[this.active()]?.nativeElement.scrollIntoView?.({ block: "nearest" });
  }

  /** The identical entry wins, so equal neighbours keep their highlight. An equal entry only counts while the keys could reach it. */
  private _follow(options: readonly T[], entry: T): number {
    const same = this._config.same;
    const index = options.indexOf(entry);

    return index >= 0 || !same ? index : options.findIndex((option) => !option.disabled && same(option, entry));
  }

  private _nextEnabled(from: number, direction: 1 | -1): number {
    return nextEnabledIndex(this._config.options(), from, direction, (item) => !!item.disabled);
  }
}
