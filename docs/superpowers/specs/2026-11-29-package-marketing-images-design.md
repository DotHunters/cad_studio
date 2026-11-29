# Package marketing images and direct upload — design

Date: 2026-11-29 · Status: approved in chat ("Approve and build") · Owner input: add marketing images to a package page, share them in link previews, and upload images directly in Admin → Images.

## Decisions

| Topic | Decision |
|---|---|
| Data | Existing `Image.packageId`, `sortOrder`, `consentToPublish`, `inGallery`. No migration. |
| Poster | The package's first image (lowest `sortOrder`). |
| Package page | All consented images near the top, uncropped; the poster full width, the rest in a grid; one lightbox. |
| Share image | `/og/packages/<slug>/<imageId>.jpg`: the poster fitted whole into 1200×630 on a dark background. |
| `/seasonal` | Shares the poster of the first live seasonal package that has one. |
| Gallery | Direct and package uploads are not in the gallery unless "Show in the gallery" is ticked. |
| Upload | Same browser → Vercel Blob → WebP pipeline as portfolio photos. |

## Admin

- **Images:** "Upload images" (several files, description, consent, optional service and package, gallery tick off by default). Each image card shows its package.
- **Edit image:** a **Package** select attaches or detaches an image. Consent is required while it is attached.
- **Edit package:** "Marketing images" lists the images with **Make poster** and **Remove** (detaches; the file stays in the library), plus the uploader. A new package must be saved first.

## Public

- `getPackageBySlug` returns consented images only, ordered by `sortOrder`, then upload time.
- `pageMetadata` takes an optional share image; without one the default site image is used.
- The share route serves only images of a live package, so ended offers and detached images return 404 (CDN copies may live for a day).

## Testing

Unit: upload and image validators, upload path rule, share image metadata, 1200×630 rendering without cropping. E2E: attach in admin, page order, share tags and share image, make poster, remove, hidden from gallery. Real Blob uploads cannot run locally (no token) and need one check on the live site.
