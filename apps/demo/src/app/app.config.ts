import { provideHttpClient, withInterceptors } from "@angular/common/http";
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from "@angular/core";
import { TitleStrategy, provideRouter, withInMemoryScrolling, withNavigationErrorHandler } from "@angular/router";
import { ConsoleLogSink, MemoryLogSink, diagnosticsInterceptor, logNavigationError, provideCubeDiagnostics } from "@cube-ui/components";
import { appRoutes } from "./app.routes";
import { demoApiInterceptor } from "./shared/demo-api.interceptor";
import { demoOrdersApiInterceptor } from "./shared/demo-orders-api.interceptor";
import { DemoTitleStrategy } from "./shared/demo-title-strategy";

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(appRoutes, withInMemoryScrolling({ scrollPositionRestoration: "top" }), withNavigationErrorHandler(logNavigationError)),
    { provide: TitleStrategy, useClass: DemoTitleStrategy },
    provideHttpClient(withInterceptors([diagnosticsInterceptor, demoApiInterceptor, demoOrdersApiInterceptor])),
    provideCubeDiagnostics({
      minLevel: "debug",
      sinks: [ConsoleLogSink, MemoryLogSink],
      errorToast: { key: "diagnostics", summary: "Something went wrong", sticky: true },
    }),
  ],
};
