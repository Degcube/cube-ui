import { DOCUMENT, ErrorHandler, Injectable, inject } from "@angular/core";
import { formatText } from "../helpers/texts";
import { ErrorToastOptions } from "../interfaces/logging";
import { correlationIdOf } from "./diagnostics.interceptor";
import { CORRELATION_ID_FACTORY, DIAGNOSTICS_CONFIG, LOG_CLOCK } from "./diagnostics.tokens";
import { LoggerService } from "./logger.service";
import { NotificationService } from "./notification.service";
import { TextsService } from "./texts.service";

const ERROR_TOAST_INTERVAL_MS = 2000;

@Injectable()
export class CubeErrorHandler extends ErrorHandler {
  private readonly _logger = inject(LoggerService).scoped("error-handler");
  private readonly _config = inject(DIAGNOSTICS_CONFIG);
  private readonly _newId = inject(CORRELATION_ID_FACTORY);
  private readonly _notifications = inject(NotificationService);
  private readonly _document = inject(DOCUMENT);
  private readonly _now = inject(LOG_CLOCK);
  private readonly _texts = inject(TextsService).texts;

  private _lastToastAt = Number.NEGATIVE_INFINITY;

  public override handleError(error: unknown): void {
    // Throwing here would lose the original error.
    try {
      // HTTP errors keep their correlation id, so report, client log and server log point to the same request.
      const errorId = correlationIdOf(error) ?? this._newId();

      this._logger.error("Unhandled error", error, { errorId, path: this._document.location.pathname });

      if (this._config.errorToast)
        this._showToast(this._config.errorToast, errorId);
    } catch (failure) {
      console.error("Error handling failed", failure, error);
    }
  }

  /** An error thrown on every render or in a loop would bury the page under toasts, so they are spaced out. The log still has every error. */
  private _showToast({ summary, detail, ...options }: ErrorToastOptions, errorId: string): void {
    const now = this._now();

    if (now - this._lastToastAt < ERROR_TOAST_INTERVAL_MS)
      return;

    this._lastToastAt = now;
    this._notifications.error(summary, detail ? detail(errorId) : formatText(this._texts().errorHandler.errorId, { id: errorId }), options);
  }
}
