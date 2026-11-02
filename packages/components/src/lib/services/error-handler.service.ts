import { DOCUMENT, ErrorHandler, Injectable, inject } from "@angular/core";
import { ErrorToastOptions } from "../interfaces/logging";
import { correlationIdOf } from "./diagnostics.interceptor";
import { CORRELATION_ID_FACTORY, DIAGNOSTICS_CONFIG } from "./diagnostics.tokens";
import { LoggerService } from "./logger.service";
import { NotificationService } from "./notification.service";

@Injectable()
export class CubeErrorHandler extends ErrorHandler {
  private readonly _logger = inject(LoggerService).scoped("error-handler");
  private readonly _config = inject(DIAGNOSTICS_CONFIG);
  private readonly _newId = inject(CORRELATION_ID_FACTORY);
  private readonly _notifications = inject(NotificationService);
  private readonly _document = inject(DOCUMENT);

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

  private _showToast({ summary, detail, ...options }: ErrorToastOptions, errorId: string): void {
    this._notifications.error(summary, detail ? detail(errorId) : `Error ID: ${errorId}`, options);
  }
}
