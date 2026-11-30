# Home poster and package cover banner — design

Date: 2026-11-30 · Status: approved in chat ("Approve and build") · Owner input: show the poster on the home page beside a minimal package list, "View all" to the Christmas package page, and add a cover image option for the package page.

## Home seasonal section

- Heading unchanged. Below it, two columns from `lg`: poster left, compact list right; stacked on phones.
- Poster: from the first live seasonal package that has one; links to that package.
- Rows (one per package or option): name, price, struck regular price with an Offer badge, **Book**. The end date shows once when all rows share it.
- **View all:** the package's page when exactly one seasonal package is live, else `/seasonal`.
- Without a poster the list is centred alone. `/seasonal` keeps its full cards.

## Cover banner

- New optional `Package.coverImageId` (one of the package's images; no foreign key, like `PortfolioProject.coverId`). Migration adds the column.
- Admin → Packages → edit: **Use as cover** and **Remove cover** on marketing images. Removing the image from the package clears the cover.
- Package page: the cover is a wide banner (4:3 on phones, 21:9 wider, cropped) with the category and title over a dark gradient. Without a cover the page is unchanged.
- The poster is the first consented image that is not the cover. It is used in the grid, the home section and link previews.
- A cover id that no longer matches a consented package image is ignored.

## Testing

Unit: cover/poster split, view-all link. E2E: set and remove a cover; home poster, rows and view-all link.
