import { dictionaries, translate } from "@veyro/i18n";

import { navigationDestinations } from "./navigation-destinations";

describe("mobile shell translations", () => {
  it.each(["en", "es"] as const)(
    "provides visible shell copy in %s",
    (locale) => {
      const dictionary = dictionaries[locale];

      expect(translate(dictionary, "mobile.bootstrap.title")).not.toBe(
        "Mobile Bootstrap Title"
      );

      for (const destination of navigationDestinations) {
        const key = `mobile.destinations.${destination.key}`;
        expect(translate(dictionary, key)).not.toBe(destination.key);
      }
    }
  );
});
