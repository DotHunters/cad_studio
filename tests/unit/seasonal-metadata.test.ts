import { describe, expect, it } from "vitest";

import { seasonalPageText } from "@/lib/seasonal/metadata";

const service = {
  name: "Christmas Photoshoots",
  nameFr: "Séances photo de Noël" as string | null,
  description: "Mini sessions for couples and families.",
  descriptionFr: "Mini séances pour couples et familles." as string | null,
};

describe("seasonalPageText", () => {
  it("titles the page with the season's name and the city", () => {
    expect(seasonalPageText(service, "en")).toEqual({
      title: "Christmas Photoshoots in Toronto",
      description: "Mini sessions for couples and families.",
    });
  });

  it("writes both in French", () => {
    expect(seasonalPageText(service, "fr")).toEqual({
      title: "Séances photo de Noël à Toronto",
      description: "Mini séances pour couples et familles.",
    });
  });

  it("does not repeat a city already in the name", () => {
    const named = { ...service, name: "Christmas Photoshoots in TORONTO" };
    expect(seasonalPageText(named, "en").title).toBe("Christmas Photoshoots in TORONTO");
  });

  it("keeps the title in one language when French is missing", () => {
    const untranslated = { ...service, nameFr: null, descriptionFr: "" };
    expect(seasonalPageText(untranslated, "fr")).toEqual({
      title: "Christmas Photoshoots in Toronto",
      description: "Mini sessions for couples and families.",
    });
  });

  it("flattens line breaks in the description", () => {
    const multiline = { ...service, description: " Mini sessions.\n\nIndoor and outdoor. " };
    expect(seasonalPageText(multiline, "en").description).toBe(
      "Mini sessions. Indoor and outdoor.",
    );
  });
});
