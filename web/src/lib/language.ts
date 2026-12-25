import { LANGUAGE_COLOURS, LANGUAGE_COLOUR_FALLBACK } from "$lib/language-colors";

export function languageColour(name: string) {
  return LANGUAGE_COLOURS[name] ?? LANGUAGE_COLOURS[name.toLowerCase()] ?? LANGUAGE_COLOUR_FALLBACK;
}
