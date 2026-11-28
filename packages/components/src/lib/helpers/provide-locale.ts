import { EnvironmentProviders, inject, makeEnvironmentProviders, provideEnvironmentInitializer } from "@angular/core";
import { LocaleService } from "../services/locale.service";

/**
 * Sets the locale that dates and numbers are formatted with at start, such as `provideCubeLocale("de-CH")`. Optional: without it they
 * follow the browser. At runtime `LocaleService.use()` does the same.
 */
export function provideCubeLocale(locale: string): EnvironmentProviders {
  return makeEnvironmentProviders([provideEnvironmentInitializer(() => inject(LocaleService).use(locale))]);
}
