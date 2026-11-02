import { EnvironmentProviders, ErrorHandler, Provider, Type, inject, makeEnvironmentProviders } from "@angular/core";
import { NavigationError } from "@angular/router";
import { DiagnosticsOptions, LogSink } from "../interfaces/logging";
import { ConsoleLogSink } from "../services/console-log-sink.service";
import { DIAGNOSTICS_CONFIG, LOG_SINKS } from "../services/diagnostics.tokens";
import { CubeErrorHandler } from "../services/error-handler.service";
import { LoggerService } from "../services/logger.service";
import { resolveDiagnosticsConfig, stripUrlQuery } from "./diagnostics-utils";

const sinkProviders = (sink: Type<LogSink>): Provider[] => [sink, { provide: LOG_SINKS, useExisting: sink, multi: true }];

/**
 * Registers the logger, its sinks and `CubeErrorHandler`. Together with `diagnosticsInterceptor`,
 * `provideBrowserGlobalErrorListeners()` and `logNavigationError` every failure of an app ends up in one log:
 *
 *   provideBrowserGlobalErrorListeners(),
 *   provideRouter(routes, withNavigationErrorHandler(logNavigationError)),
 *   provideHttpClient(withInterceptors([diagnosticsInterceptor])),
 *   provideCubeDiagnostics({ errorToast: { summary: "Something went wrong" } }),
 */
export function provideCubeDiagnostics(options: DiagnosticsOptions = {}): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: DIAGNOSTICS_CONFIG, useValue: resolveDiagnosticsConfig(options) },
    { provide: ErrorHandler, useClass: CubeErrorHandler },
    ...(options.sinks ?? [ConsoleLogSink]).flatMap(sinkProviders),
  ]);
}

/** Handler for `withNavigationErrorHandler()`: logs failed navigations, e.g. a lazy chunk that could not be loaded. */
export function logNavigationError(event: NavigationError): void {
  inject(LoggerService)
    .scoped("router")
    .error("Navigation failed", event.error, { url: stripUrlQuery(event.url), navigationId: event.id });
}
