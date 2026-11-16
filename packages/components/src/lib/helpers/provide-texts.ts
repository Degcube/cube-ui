import { EnvironmentProviders, inject, makeEnvironmentProviders, provideEnvironmentInitializer } from "@angular/core";
import { CubeTextsOptions } from "../interfaces/texts";
import { TextsService } from "../services/texts.service";

/**
 * Sets the language of the built-in texts at start and adds or changes texts. Optional: without it the components speak English.
 *
 *   provideCubeTexts({ language: "de", texts: { de: { common: { clear: "Zurücksetzen" } }, fr: frenchTexts } }),
 *
 * At runtime `TextsService.use()` and `register()` do the same.
 */
export function provideCubeTexts(options: CubeTextsOptions = {}): EnvironmentProviders {
  return makeEnvironmentProviders([
    provideEnvironmentInitializer(() => {
      const service = inject(TextsService);

      for (const [language, texts] of Object.entries(options.texts ?? {}))
        service.register(language, texts);

      if (options.language !== undefined)
        service.use(options.language);
    }),
  ]);
}
