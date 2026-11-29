/**
 * Search title and description of /seasonal, taken from the live season so they say what is on
 * offer (e.g. "Christmas Photoshoots in Toronto") and change with it. Pure.
 */
import type { Locale } from "@/config/site";

type Service = {
  name: string;
  nameFr: string | null;
  description: string;
  descriptionFr: string | null;
};

// Public copy names the city only (owner decision). TODO(owner-fr): review the French wording.
const IN_CITY = { en: "in Toronto", fr: "à Toronto" } as const;

export function seasonalPageText(service: Service, locale: Locale) {
  const french = locale === "fr" ? service.nameFr?.trim() : "";
  const name = french || service.name.trim();
  // The suffix follows the language of the name actually shown, so titles never mix both.
  const suffix = IN_CITY[french ? "fr" : "en"];
  const description = (locale === "fr" && service.descriptionFr?.trim()) || service.description;
  return {
    title: /toronto/i.test(name) ? name : `${name} ${suffix}`,
    description: description.replace(/\s+/g, " ").trim(),
  };
}
