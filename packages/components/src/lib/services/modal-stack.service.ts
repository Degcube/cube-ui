import { Injectable, Signal, computed, signal } from "@angular/core";

@Injectable({ providedIn: "root" })
export class ModalStack {
  private readonly _dialogs = signal<readonly HTMLElement[]>([]);

  /** The modal dialog element that opened last: everything outside it is inert and lies below it. `null` while no modal dialog is open. */
  public readonly top: Signal<HTMLElement | null> = computed(() => this._dialogs().at(-1) ?? null);

  /** A dialog that is already on the stack moves to the top. */
  public add(dialog: HTMLElement): void {
    this._dialogs.update((dialogs) => [...dialogs.filter((candidate) => candidate !== dialog), dialog]);
  }

  public remove(dialog: HTMLElement): void {
    this._dialogs.update((dialogs) => dialogs.filter((candidate) => candidate !== dialog));
  }
}
