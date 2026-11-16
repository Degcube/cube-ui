import { HttpErrorResponse, HttpEvent, HttpInterceptorFn, HttpResponse } from "@angular/common/http";
import { DOCUMENT, inject } from "@angular/core";
import { tap } from "rxjs";
import { httpErrorLevel, sendsCorrelationId, stripUrlQuery } from "../helpers/diagnostics-utils";
import { LogContext } from "../interfaces/logging";
import { CORRELATION_ID_FACTORY, DIAGNOSTICS_CONFIG, LOG_CLOCK } from "./diagnostics.tokens";
import { LoggerService } from "./logger.service";

const correlationIds = new WeakMap<object, string>();

/** Lets error handling quote the id that also appears in the server log. */
export function correlationIdOf(error: unknown): string | undefined {
  return typeof error === "object" && error !== null ? correlationIds.get(error) : undefined;
}

/**
 * The correlation id header is added for same-origin and `correlationOrigins` requests only. Errors are only observed and
 * reach the caller unchanged.
 *
 *   provideHttpClient(withInterceptors([diagnosticsInterceptor]))
 */
export const diagnosticsInterceptor: HttpInterceptorFn = (request, next) => {
  const logger = inject(LoggerService).scoped("http");
  const config = inject(DIAGNOSTICS_CONFIG);
  const now = inject(LOG_CLOCK);
  const newId = inject(CORRELATION_ID_FACTORY);
  const { origin } = new URL(inject(DOCUMENT).baseURI);
  const header = config.correlationHeader;
  const correlationId = request.headers.get(header) ?? newId();
  const attachId = !request.headers.has(header) && sendsCorrelationId(request.url, origin, config.correlationOrigins);
  const traced = attachId ? request.clone({ setHeaders: { [header]: correlationId } }) : request;
  const startedAt = now();

  const details = (status: number): LogContext => ({
    correlationId,
    method: request.method,
    url: stripUrlQuery(request.url),
    status,
    durationMs: now() - startedAt,
  });

  const onResponse = (event: HttpEvent<unknown>): void => {
    if (!(event instanceof HttpResponse))
      return;

    const context = details(event.status);

    if (now() - startedAt >= config.slowRequestMs)
      logger.warn("Slow request", context);
    else
      logger.debug("Request succeeded", context);
  };

  // Not every failure is an HttpErrorResponse: a later interceptor or a timeout may throw anything, also a primitive, which no WeakMap takes as key.
  const onError = (error: unknown): void => {
    const status = error instanceof HttpErrorResponse ? error.status : 0;

    if (typeof error === "object" && error !== null)
      correlationIds.set(error, correlationId);

    logger.log(httpErrorLevel(status), "Request failed", { error, context: details(status) });
  };

  return next(traced).pipe(tap({ next: onResponse, error: onError }));
};
