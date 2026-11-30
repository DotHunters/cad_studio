import { describe, expect, it } from "vitest";

import { splitCover } from "@/lib/package-images";
import { seasonViewAllHref, sharedEndDate } from "@/lib/seasonal/home";

const images = [{ id: "a" }, { id: "b" }, { id: "c" }];

describe("splitCover", () => {
  it("takes the cover out of the images, so it is never also the poster", () => {
    expect(splitCover(images, "a")).toEqual({
      cover: { id: "a" },
      others: [{ id: "b" }, { id: "c" }],
    });
    expect(splitCover(images, "b").others[0]).toEqual({ id: "a" });
  });

  it("has no cover when none is chosen", () => {
    expect(splitCover(images, null)).toEqual({ cover: null, others: images });
  });

  it("ignores a cover that is no longer one of the images", () => {
    expect(splitCover(images, "removed")).toEqual({ cover: null, others: images });
  });
});

describe("seasonViewAllHref", () => {
  it("opens the package's page when it is the only seasonal one", () => {
    expect(seasonViewAllHref([{ slug: "christmas-seasonal" }])).toBe(
      "/packages/christmas-seasonal",
    );
  });

  it("opens the season page when there are several", () => {
    expect(seasonViewAllHref([{ slug: "mini" }, { slug: "classic" }])).toBe("/seasonal");
  });
});

describe("sharedEndDate", () => {
  const end = "2027-01-01T04:59:59.999Z";

  it("gives the date once when every offer ends together", () => {
    expect(sharedEndDate([{ offerEndsAt: end }, { offerEndsAt: new Date(end) }])).toBe(end);
  });

  it("gives nothing when they differ or any is open-ended", () => {
    expect(
      sharedEndDate([{ offerEndsAt: end }, { offerEndsAt: "2026-12-20T00:00:00Z" }]),
    ).toBeNull();
    expect(sharedEndDate([{ offerEndsAt: end }, { offerEndsAt: null }])).toBeNull();
    expect(sharedEndDate([])).toBeNull();
  });
});
