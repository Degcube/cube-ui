import { ILogger } from "../../interfaces/logging";
import { TableState, TableStateStorage } from "./table.types";

export interface TableStateStoreOptions {
  /** Storage key, `null` turns persistence off. */
  key: () => string | null;
  storage: () => TableStateStorage;
  logger: Pick<ILogger, "warn">;
}

export class TableStateStore<T extends object> {
  private readonly _config: TableStateStoreOptions;

  constructor(config: TableStateStoreOptions) {
    this._config = config;
  }

  /** The saved state, `null` without a key, a storage or a saved entry. An entry that is not valid JSON is logged and ignored. */
  public load(): TableState<T> | null {
    const storage = this._storage();
    const key = this._config.key();

    if (!storage || key === null)
      return null;

    try {
      const raw = storage.getItem(key);

      return raw === null ? null : (JSON.parse(raw) as TableState<T>);
    } catch {
      this._config.logger.warn("Saved state ignored", { stateKey: key });

      return null;
    }
  }

  /** Writes the state. Returns `false` without a key or a storage, and when the storage refused the write, which is logged. */
  public save(state: TableState<T>): boolean {
    const storage = this._storage();
    const key = this._config.key();

    if (!storage || key === null)
      return false;

    try {
      storage.setItem(key, JSON.stringify(state));
    } catch {
      // Storage full or blocked: the table keeps working without persistence.
      this._config.logger.warn("State not saved", { stateKey: key });

      return false;
    }

    return true;
  }

  public clear(): void {
    const key = this._config.key();

    if (key !== null)
      this._storage()?.removeItem(key);
  }

  private _storage(): Storage | null {
    if (typeof window === "undefined")
      return null;

    try {
      return this._config.storage() === "local" ? window.localStorage : window.sessionStorage;
    } catch {
      return null;
    }
  }
}
