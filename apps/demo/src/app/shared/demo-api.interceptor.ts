import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from "@angular/common/http";
import { of, switchMap, throwError, timer } from "rxjs";

const DEMO_URL = /^\/demo-api\/(\d{3})/;
const DEFAULT_DELAY_MS = 120;

/**
 * Stands in for a backend on the diagnostics page: `/demo-api/<status>` answers with that status, `?delay=<ms>` sets the
 * response time. Registered behind `diagnosticsInterceptor`, so the requests are logged like real ones.
 */
export const demoApiInterceptor: HttpInterceptorFn = (request, next) => {
  const match = DEMO_URL.exec(request.url);

  if (!match)
    return next(request);

  const status = Number(match[1]);
  const delay = Number(request.params.get("delay") ?? DEFAULT_DELAY_MS);
  const url = request.urlWithParams;

  return timer(delay).pipe(
    switchMap(() => {
      if (status < 400)
        return of(new HttpResponse({ status, url, body: { ok: true } }));

      return throwError(() => new HttpErrorResponse({ status, url }));
    }),
  );
};
