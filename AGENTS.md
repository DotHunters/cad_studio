# AGENTS.md — CAD Studio Photography Website

> Instructions for AI coding agents (Claude Code, Cursor, Copilot, Codex, etc.) building and maintaining the CAD Studio Photography website.
> Read this file fully before writing code. When this file and a user instruction conflict, the user instruction wins; update this file afterwards if the change is permanent.

---

## 1. Project overview

**Client:** CAD Studio Photography — professional photography studio based in Canada.
**Owner / Lead photographer:** I. Rukshan — 10+ years of photography experience, plus event management experience.
**Studio facts (owner-supplied):** established **2014** in Sri Lanka; **2,000+** weddings, birthdays, events, promotional projects and special occasions photographed and filmed; now serves **Canada and Sri Lanka** with a creative team (photography, videography, editing, creative direction, event experience). Owner slogans: "Your Story. Our Lens. Timeless Memories." and "Capturing Moments, Creating Relationships, Building Memories."
**Clients:** Local Canadian clients through to international/global clients.

**Goal of the site:** Turn visitors into booked clients. Every page should make it easy to (1) see the work, (2) understand packages and price, (3) get a quote, and (4) book a date.

### Services / package categories
Services are admin-managed (`Service` table, Admin → Services: create, edit EN/FR, reorder, tile photo, archive, delete when unused). The six below are the launch set; a slug never changes once created. Archived services are hidden from the site and from new quotes/bookings/reviews; old records keep their name.

| Slug | Name |
|---|---|
| `corporate` | Corporate Events (conferences, launches, galas, headshots on site) |
| `wedding` | Weddings (engagement, ceremony, reception) |
| `family` | Family Events (birthdays, anniversaries, baby showers, milestones) |
| `gathering` | Gatherings (community, cultural, religious, social events) |
| `professional` | Professional Photoshoots (portraits, headshots, branding, model portfolios) |
| `product` | Product Photography (e-commerce, catalogue, lifestyle, flat-lay) |

### Required features (MVP)
1. **Packages** — browse all packages with full details, inclusions, starting prices.
2. **Booking** — pick an available date/time for an event and submit a booking request.
3. **Portfolio** — curated case studies (per client/project), filterable by category and by Local vs Global.
4. **Gallery** — large, fast, filterable image grid with lightbox.
5. **Quote generator** — instant price estimate from event type, duration, number of photographers, add-ons, location, etc.
6. **Reviews & recommendations** — customer reviews (with star ratings) and client recommendations/testimonials (longer, from businesses/notable clients), moderated by admin.
7. **About** — owner profile (I. Rukshan, 10+ years, event management background).
8. **Contact** — form, email, phone, service area map.
9. **Events by CAD** — showcase of event management, décor, catering and lights & sound, with an event enquiry form (emails only; no pricing or booking).
10. **Seasonal offers** — admin-managed seasonal packages (service slug `seasonal`) with an optional regular price and end date, a booking strip on the home page right after the hero (hidden when no offer is live) and a `/seasonal` page.
11. **Admin dashboard** — manage packages, pricing rules, availability, bookings, quotes, portfolio, gallery, reviews.

---

## 2. Tech stack (default — do not change without asking)

| Concern | Choice |
|---|---|
| Framework | **Next.js 15 (App Router)**, React Server Components by default |
| Language | **TypeScript** (`strict: true`) |
| Styling | **Tailwind CSS v4** + `shadcn/ui` components |
| Database | **PostgreSQL** via **Prisma ORM** |
| Auth (admin only) | **Auth.js (NextAuth v5)** database sessions — email + password (scrypt); a **super admin** from `.env` (`SUPER_ADMIN_EMAIL`/`SUPER_ADMIN_PASSWORD`), who with other admins creates users in Admin → Team; roles `ADMIN`, `STAFF` |
| Images | **Vercel Blob** for admin uploads (owner decision 2026-10-03, replaces Cloudinary): the browser uploads straight to Blob, `next/image` resizes and serves AVIF/WebP, the image id is the Blob URL. Owner-supplied launch photos: originals in git-ignored `assets/`, optimized to WebP by `pnpm photos` into `public/photos/` (owner decision 2026-10-03) — never commit the originals |
| Email | **Gmail SMTP** via `nodemailer` (owner decision 2026-11-30, replaces Resend) + React Email templates |
| Payments (phase 2) | **Stripe** — booking deposits in CAD |
| Validation | **Zod** (shared between client and server) |
| Forms | React Hook Form + Zod resolver |
| Dates | `date-fns` + `date-fns-tz`; store UTC, display in studio time zone |
| Calendar UI | `react-day-picker` |
| Testing | **Vitest** (unit), **Playwright** (e2e) |
| Lint/format | ESLint (next config) + Prettier |
| Hosting | Vercel (app) + managed Postgres (Neon / Supabase), region **Canada** where available |

Package manager: **pnpm**.

---

## 3. Commands

```bash
pnpm install          # install deps
pnpm dev              # local dev server at http://localhost:3000
pnpm build            # production build — must pass before any PR
pnpm lint             # ESLint
pnpm typecheck        # tsc --noEmit
pnpm test             # Vitest unit tests
pnpm test:e2e         # Playwright e2e
pnpm db:migrate       # prisma migrate dev
pnpm db:seed          # seed packages, pricing, sample content
pnpm db:studio        # Prisma Studio
pnpm photos           # assets/ originals → compressed WebP in public/photos + src/data/photos.json (config: scripts/photos.config.mjs); then pnpm db:seed
```

**Definition of done for every task:** `pnpm lint && pnpm typecheck && pnpm test && pnpm build` all pass.

---

## 4. Directory structure

```
/
├── AGENTS.md
├── prisma/
│   ├── schema.prisma
│   └── seed.ts
├── public/                   # logo, favicons, og images only (no client photos)
├── src/
│   ├── app/
│   │   ├── [locale]/(site)/              # locale = en | fr
│   │   │   ├── page.tsx                  # Home
│   │   │   ├── packages/page.tsx         # All packages
│   │   │   ├── packages/[slug]/page.tsx  # Package detail
│   │   │   ├── portfolio/page.tsx
│   │   │   ├── portfolio/[slug]/page.tsx # Case study
│   │   │   ├── gallery/page.tsx
│   │   │   ├── quote/page.tsx            # Quote generator
│   │   │   ├── book/page.tsx             # Booking flow
│   │   │   ├── reviews/page.tsx
│   │   │   ├── about/page.tsx
│   │   │   ├── contact/page.tsx
│   │   │   ├── events/page.tsx           # Events by CAD
│   │   │   ├── privacy/page.tsx
│   │   │   ├── terms/page.tsx
│   │   │   └── cancellation-policy/page.tsx  # full policy; admin CANCELLATION_POLICY = short summary
│   │   ├── admin/                        # protected
│   │   │   ├── page.tsx                  # dashboard
│   │   │   ├── bookings/ quotes/ packages/ pricing/
│   │   │   ├── availability/ portfolio/ gallery/ reviews/
│   │   ├── api/                          # route handlers (webhooks, uploads)
│   │   ├── sitemap.ts
│   │   └── robots.ts
│   ├── components/
│   │   ├── ui/          # shadcn primitives
│   │   ├── site/        # header, footer, hero, cards
│   │   ├── booking/     # calendar, booking form, stepper
│   │   ├── quote/       # quote form, price breakdown
│   │   ├── gallery/     # masonry grid, lightbox, filters
│   │   └── events/      # event services, enquiry form
│   ├── lib/
│   │   ├── pricing/     # quote engine (pure functions, fully unit tested)
│   │   ├── booking/     # availability logic
│   │   ├── tax.ts       # Canadian sales tax by province
│   │   ├── db.ts        # Prisma client singleton
│   │   ├── email/       # React Email templates + send helpers
│   │   └── validators/  # Zod schemas
│   ├── server/actions/  # Server Actions (createBooking, createQuote, submitReview…)
│   └── config/site.ts   # name, contact, socials, studio timezone
└── tests/
    ├── unit/
    └── e2e/
```

---

## 5. Brand & design

- **Name:** always **"CAD Studio Photography"** (owner decision 2026-10-03, replaces the earlier "Cad Studio"). "CAD Studio" is allowed only where space is tight (eyebrows, admin chrome, `.ics` PRODID). Never "Cad Studio", "CAD Studios" or "Cad Studios". The logo wordmark still reads "Cad ♡ Studio" — ask the owner for an updated logo. Tagline: "Collection Art Design" (CAD = Collection Art Design).
- **Logo:** owner-supplied source files in `assets/` — `gold.png` (primary), `black.png` (light backgrounds), `white.png` (dark backgrounds); transparent PNG, 2014×814. Logo wordmark reads "Cad ♡ Studio" with tagline "· COLLECTION ART DESIGN ·" (CAD = Collection Art Design). Copy to `public/brand/` (`logo-gold.png`, `logo-black.png`, `logo-white.png`) and render via `next/image` with `alt="CAD Studio Photography"`. Header: black logo in light theme, white logo in dark theme; gold for hero/footer/OG. Derive favicon from the camera-heart mark. Ask the owner for an SVG version for crispness. Logo gold gradient: `#C79856` → `#FAD983`.
- **Tone:** confident, warm, premium, never salesy. Short sentences. Canadian English spelling (colour, centre, cheque) in copy; code identifiers stay US English.
- **Visual direction:** editorial and photo-first. Images are the hero — UI chrome is minimal.
  - Palette (CSS variables in `globals.css`, prefixed `--brand-*` so they don't clash with shadcn's semantic `--accent`/`--muted`; shadcn tokens are mapped onto them):
    - `--brand-ink` near-black `#111111` → Tailwind `ink`
    - `--brand-paper` off-white `#FAF8F5` → `paper`
    - `--brand-gold` warm gold `#C79856` (matched to logo) → `gold`, also shadcn `--primary` with ink text (7.2:1). CTAs/highlights only — **2.5:1 as text on paper, never use for text in light mode**
    - `--brand-gold-light` `#FAD983` (logo highlight; gradients, dark-theme accents) → `gold-light`
    - `--brand-gold-text` `#8A6430` (gold for text/links on light backgrounds, 5.0:1) → `text-gold-text` (auto-switches to `#C79856` in dark mode)
    - `--brand-muted` `#6B6B6B` → shadcn `--muted-foreground` (5.0:1 on paper)
    - Dark theme via `.dark` class on `<html>`.
    - **Gold gradient (owner-supplied)** in `--brand-gold-gradient`: two radial gradients (`#FEDB37 → #FDB931 → #9F7928 → #8A6E2F` from bottom-right over `#FFFFFF → #FFFFAC → #D1B464 → #5D4A1F` from top-left). Utilities: `bg-gold-gradient` = exact gradient for lines, rules and decorative accents (never put text on it — worst case 2.9:1 with ink); `bg-gold-button` = same gradient under a 25% white tint with `--brand-ink` text (worst case 5.1:1, AA) for all primary buttons (shadcn `Button` default variant).
  - **Design patterns** (owner shared chanthans.com as a reference — borrow layout ideas only, never its copy, photos or branding): transparent header over the home hero that turns solid on scroll; small uppercase letter-spaced nav and labels; centred hero (no trust pill — owner decision 2026-10-06), serif headline with one italic gold accent word, pill CTAs (`Button size="cta"`), slide indicators and a scroll cue; `SectionHeading` (eyebrow + gold rule + serif title with `<Accent>` word + intro) on every section; split intro statement with owner signature; dark "why us" band with icon cards and stats (no inline "ready to book" bar — owner decision 2026-10-31); portfolio grid with "view all"; reviews carousel; split image + enquiry form on contact.
  - Typography: serif display (e.g. *Cormorant Garamond* / *Playfair Display*) for headings, clean sans (*Inter*) for body, via `next/font`.
  - Generous white space, full-bleed imagery, subtle motion (fade/slide ≤ 300 ms; respect `prefers-reduced-motion`).
- Support **light and dark** themes.
- Mobile-first. Test at 360 px, 768 px, 1280 px, 1920 px.

---

## 6. Pages & acceptance criteria

### 6.1 Home `/`
- Full-bleed hero (rotating 3–5 best images, chosen in Admin → Hero slides; launch photos until then) + headline + two CTAs: **Book a Date** (primary, gold) and **Get a Quote** (outline) — owner decision 2026-10-31.
- Service category tiles (6) linking to packages.
- "Trusted locally and globally" strip — client logos (with permission) + stats (years, events, countries).
- Featured portfolio (3–6 case studies).
- Owner intro snippet → About.
- Reviews carousel (approved, featured only) with average rating.
- Final CTA band.

### 6.2 Packages `/packages`, `/packages/[slug]`
- Filter tabs by category.
- Each card: name, category, "from $X CAD", hours included, photographers included, key inclusions, CTA buttons **Customize quote** (prefills quote form) and **Book**.
- Detail page: full inclusions/exclusions, deliverables (no. of edited images, turnaround, online gallery, prints/album), package images, FAQs, add-ons available, terms summary.
- Optional **cover** (`Package.coverImageId`, one of the package's images): a wide cropped banner with the title, set with **Use as cover** in admin; never used as the poster.
- Package images (`Image.packageId`, consented only): shown near the top, uncropped; the first one besides the cover is the **poster** (full width) and the page's link-preview picture, served fitted into 1200×630 by `/og/packages/<slug>/<imageId>.jpg`. `/seasonal` shares the first live offer's poster. Admins upload or attach them on the package's edit page or in Admin → Images (direct upload, no project needed; "Show in the gallery" is off by default).
- Packages are DB-driven (admin-editable). No hardcoded prices in components.

### 6.3 Portfolio `/portfolio`, `/portfolio/[slug]`
- Case-study cards: cover image, title, client (or "Private client"), category, location (city, country), **Local / Global** badge.
- Filter: category only (owner decision 2026-10-31 — Local/Global and year filters removed; the badge stays on cards).
- Detail page is images first (owner decision 2026-10-31): cover, image set, then story, facts, recommendation and CTA.
- Detail page: story/brief, challenge & approach, image set, optional client recommendation quote, CTA.

### 6.4 Gallery `/gallery`
- Masonry/justified grid, lazy loaded, infinite scroll or "load more".
- Filters by category and tags.
- Only consented images marked "Show in the gallery" appear. Photos linked to a portfolio project appear only while it is published; deleting a pending project takes its photos out of the gallery.
- Accessible lightbox: keyboard (←, →, Esc), swipe on mobile, focus trap, alt text shown on demand.
- Use responsive images (`next/image`, Cloudinary transformations, AVIF/WebP, blur placeholders).
- Right-click/save deterrence is optional and must not break accessibility; watermarking is done at upload time, not in the browser.

### 6.5 Quote generator `/quote`
- Multi-step form (or single form with live summary on desktop):
  1. Event type (category) and optional base package
  2. Event date + start time
  3. Duration (hours)
  4. Number of photographers
  5. Guest count (informational; may suggest more photographers)
  6. Location: province + city, distance from studio (km) or "outside Canada"
  7. Add-ons (see pricing)
  8. Contact details
- **Live price breakdown** updates as the user edits (computed client-side with the same pure function used on the server).
- On submit: server recomputes the price (never trust the client total), saves a `Quote` with a reference `CAD-Q-YYYY-####`, emails the client a summary with the quote attached as a PDF (client's locale; also on admin re-send; the email still goes if the PDF fails), and emails the studio an alert with a link to the quote in admin.
- The private quote page offers **Download PDF** (`/api/quotes/[reference]/pdf`, same signature as the page, in the page's language), also for expired or cancelled quotes (the PDF says so).
- Quote valid for **14 days** (configurable).
- CTA on result: **Book this quote** → booking flow prefilled.
- Show clearly: "Estimate only. Final price confirmed by CAD Studio Photography."

### 6.6 Booking `/book`
- Step 1: choose service/package (or arrive from a quote).
- Step 2: calendar showing availability — fully booked and blocked dates disabled; partially booked dates show remaining slots.
- Step 3: event details (venue, start/end time, guest count, notes).
- Step 4: contact details + consent checkboxes (terms, privacy, optional marketing).
- Step 5: review & submit → status `PENDING`. Client chooses deposit payment method: **bank transfer** or **cash**.
- **Payment (MVP, offline, admin-driven):** no online checkout on the site. The automatic confirmation email shows the deposit amount and says payment details will follow by email. Admin then uses **Send payment request** on the booking: an email (client's locale) prefilled from the admin-editable `SiteSetting` `PAYMENT_INSTRUCTIONS` (bank details — never hardcoded), with an optional **payment link** URL field the admin pastes in. Sets `paymentRequestedAt`. Admin records the deposit (method, amount, date) → status `CONFIRMED`. (Phase 2: Stripe deposit → `CONFIRMED` automatically.)
- Booking reference `CAD-B-YYYY-####`. Confirmation email to client + admin (with `.ics`). The client's email body lists the booking: date/time, event type, package, venue, photographers, guests, total, deposit, payment method and notes (no PDF). The studio alert links to the booking in admin and is sent even if the client's email fails (same for quotes). Both studio alerts are one designed, English-only HTML email with a plain-text copy (`StudioAlertEmail`): "Open in dashboard" button, totals, event, client (email/phone links), reply goes to the client; subject `New booking|quote: client · date|total · reference`.
- Prevent double booking with a DB transaction and capacity check (see §8).
- Clients can request reschedule/cancel via a signed link in the email (no client accounts needed in MVP).

### 6.7 Reviews `/reviews`
- Two sections:
  - **Customer reviews** — name (first name + last initial by default), rating 1–5, event type, date, text, optional photo.
  - **Client recommendations** — longer testimonials from businesses/organizations, with person's name, title, company, optional logo.
- Average rating + count, filter by category, sort by newest/highest.
- **Submit a review** form: allowed for anyone, but reviews linked to a completed booking (via email link with token) get a "Verified client" badge.
- All submissions are `PENDING` until an admin approves. Never auto-publish.
- Emit `schema.org` `AggregateRating` + `Review` JSON-LD for approved reviews only.

### 6.8 About `/about`
- Owner profile: **I. Rukshan**, founder & lead photographer, **10+ years** in photography, **event management experience** (planning, coordination, run-of-show — explain how this benefits clients).
- Studio story (began in Sri Lanka in 2014, 2,000+ events, now Canada + Sri Lanka), approach, team skills, equipment highlights, areas served (GTA, Canada-wide, Sri Lanka, travel worldwide).
- Use only facts provided by the owner. Placeholder text must be marked `{/* TODO(owner): confirm */}`.

### 6.9 Contact `/contact`
- Form (name, email, phone, enquiry type, message) with spam protection (honeypot + Cloudflare Turnstile).
- Email, phone, socials, business hours, service area ("Based in Toronto — serving the GTA, Canada-wide, Sri Lanka and worldwide"). **No public street address and no map embed** (owner decision).

### 6.10 Admin `/admin`
- Dashboard: upcoming bookings, new quotes, pending reviews, monthly revenue estimate.
- CRUD: hero slides, services, packages (with marketing images), add-ons, pricing rules, tax rates, portfolio projects, gallery images (bulk upload — direct or per project/package —, tagging, reorder), reviews (approve/reject/feature), blocked dates & capacity.
- Bookings: list + calendar view, status changes (`PENDING → CONFIRMED → COMPLETED` / `CANCELLED`), assign photographers, export CSV, `.ics` download.
- Quotes: list, convert to booking, adjust and re-send.
- Audit log of admin changes.

### 6.11 Events by CAD `/events`
- Sub-brand inside the site ("Events by CAD"), same visual system; nav item **Events** and a home teaser after the service tiles. The desktop nav shows from `xl` (1280 px); below that, the menu button (the Get a Quote CTA stays visible from `lg`).
- Sections: hero with **Plan your event** CTA → 4 services (event management, décor, catering, lights & sound) → dark "one team" band linking packages and portfolio → 5-step process → split image + enquiry form (`#enquire`).
- Enquiry form: name, email, phone?, event type, date? (today or later), guests? (1–5000), city, services (≥ 1 of management, décor, catering, lights & sound, photography, videography), budget range?, message. Honeypot + Turnstile + rate limit (`eventEnquiry`).
- Emails only, nothing stored: studio notification must succeed (else the client sees an error with the studio email); the client's localized copy is best effort.
- No prices, packages or booking for event services. Copy uses only owner-confirmed facts; open items in `docs/loop/OPEN_QUESTIONS.md`.

### 6.12 Seasonal offers `/seasonal`
- One service with slug `seasonal` (created in Admin → Services; rename it each season). Its packages are the offers. Optional `Package.regularPriceCents` (struck through on cards, display only — clients are charged the starting price) and `Package.offerEndsAt` (entered as a date; live until the end of that day, Toronto time).
- An offer is **live** when the package is active, its service is not archived and `offerEndsAt` is empty or not yet past (`src/lib/seasonal/offer.ts`). Applied after the cached reads in `getActivePackages`, `getPackageBySlug` and `getPricingContext`, so ended offers disappear from the site and cannot be priced or booked.
- Home: `SeasonalBookingStrip` directly after the hero: the poster of the first live package that has one, beside a short list (name, price, Book); **View all** opens the package page when there is only one seasonal package, else `/seasonal`. It renders nothing when no offer is live. `/seasonal` returns 404 and leaves the sitemap in that case. Both revalidate hourly.
- The `/seasonal` search title is the service name plus "in Toronto" (unless the name already says Toronto) and its meta description is the service description, in the page's language.
- A seasonal package with options shows one card per option (home and `/seasonal`), each booking `/book?package=<slug>&tier=<key>`. Options have no regular price: for a struck-through price, make each offer its own package.
- Booking uses the normal wizard (`/book?package=<slug>`), availability and deposit rules.
- The seasonal service itself is hidden from tiles and forms while no offer is live, so it needs no archiving between seasons.
- Flyer content (Christmas 2026) is available as `pnpm db:seed:seasonal` (create-only); it is not part of `pnpm db:seed`.

---

## 7. Data model (Prisma, summary)

> **Source of truth: `prisma/schema.prisma`** (Prisma 7, `prisma-client` generator → `src/generated/prisma`, `@prisma/adapter-pg`). The schema adds to this summary: relations, `*Fr` columns, `Package.faqs`, `AddOnUnit` enum, `Locale` enum, consent flags on `PortfolioProject`/`Image`, `Review.logoPermission`/`flagged`/`locale`, `ReferenceCounter` for `CAD-Q/B-YYYY-####`, `Customer.marketingConsentAt`, timestamps and indexes. Auth.js tables come with task 7.1, `AuditLog` with 7.9.

```prisma
enum BookingStatus { PENDING CONFIRMED COMPLETED CANCELLED }
enum QuoteStatus { DRAFT SENT ACCEPTED EXPIRED }
enum ReviewStatus { PENDING APPROVED REJECTED }
enum ReviewType { CUSTOMER RECOMMENDATION }
enum Reach { LOCAL GLOBAL }
enum Role { ADMIN STAFF }
enum PaymentMethod { BANK_TRANSFER CASH PAYMENT_LINK STRIPE }   // PAYMENT_LINK = external link sent by admin; STRIPE = phase 2

model Service {               // admin-managed; replaces the old Category enum
  slug          String  @id    // e.g. "wedding"; never changes
  name          String
  nameFr        String?
  description   String
  descriptionFr String?
  sortOrder     Int     @default(0)
  archivedAt    DateTime?      // hidden from site and new quotes/bookings
  tileImageId   String?        // home tile photo
}

model Package {
  id               String   @id @default(cuid())
  slug             String   @unique
  name             String
  category         String    // FK → Service.slug
  summary          String
  description      String   // markdown
  basePriceCents   Int      // CAD cents
  includedHours    Int
  includedShooters Int      @default(1)
  editedImages     Int?
  turnaroundDays   Int?
  inclusions       String[]
  exclusions       String[]
  isActive         Boolean  @default(true)
  sortOrder        Int      @default(0)
  images           Image[]
  addOns           AddOn[]
}

model AddOn {
  id          String  @id @default(cuid())
  code        String  @unique   // e.g. VIDEO, DRONE, ALBUM, RUSH
  name        String
  priceCents  Int
  unit        String            // "flat" | "per_hour" | "per_item"
  services  Service[]   // many-to-many
  isActive    Boolean @default(true)
  packages    Package[]
}

model PricingRule {            // admin-editable knobs for the quote engine
  key   String @id             // e.g. EXTRA_HOUR_RATE, EXTRA_SHOOTER_HOURLY
  value Json
}

model SiteSetting {            // admin-editable content/config, e.g. CANCELLATION_POLICY, PAYMENT_INSTRUCTIONS
  key   String @id
  value Json                   // localized text stored as { en, fr }
}

model TaxRate {
  province String @id          // ON, BC, QC, ... + "INTL"
  gst      Decimal
  pst      Decimal
  hst      Decimal
  label    String
}

model Quote {
  id            String   @id @default(cuid())
  reference     String   @unique
  category      String    // FK → Service.slug
  packageId     String?
  eventDate     DateTime
  durationHours Decimal
  photographers Int
  guestCount    Int?
  province      String
  city          String?
  distanceKm    Int?
  isInternational Boolean @default(false)
  addOns        Json      // [{code, qty}]
  breakdown     Json      // line items as computed by the engine
  subtotalCents Int
  taxCents      Int
  totalCents    Int
  status        QuoteStatus @default(SENT)
  expiresAt     DateTime
  customerId    String
  customer      Customer @relation(fields: [customerId], references: [id])
  booking       Booking?
  createdAt     DateTime @default(now())
}

model Booking {
  id            String   @id @default(cuid())
  reference     String   @unique
  category      String    // FK → Service.slug
  packageId     String?
  quoteId       String?  @unique
  startAt       DateTime // UTC
  endAt         DateTime // UTC
  photographers Int
  venue         String?
  notes         String?
  status        BookingStatus @default(PENDING)
  depositCents  Int?
  paymentMethod PaymentMethod?
  paymentRequestedAt DateTime?  // admin sent payment request email
  paymentLinkUrl     String?    // optional link included in that email
  depositPaidAt DateTime?   // set by admin when payment received
  customerId    String
  customer      Customer @relation(fields: [customerId], references: [id])
  createdAt     DateTime @default(now())
}

model BlockedDate { id String @id @default(cuid()) date DateTime @db.Date reason String? }

model Customer {
  id              String @id @default(cuid())
  name            String
  email           String @unique
  phone           String?
  locale          String  @default("en")   // "en" | "fr" — used for emails
  marketingOptIn  Boolean @default(false)
  consentAt       DateTime?
  quotes          Quote[]
  bookings        Booking[]
}

model PortfolioProject {
  id          String   @id @default(cuid())
  slug        String   @unique
  title       String
  clientName  String?  // null => "Private client"
  category    String    // FK → Service.slug
  reach       Reach
  city        String?
  country     String
  year        Int
  story       String   // markdown
  coverId     String?
  images      Image[]
  featured    Boolean  @default(false)
  isSample    Boolean  @default(false)
  publishedAt DateTime?
}

model Image {
  id         String @id @default(cuid())
  publicId   String @unique   // Cloudinary id
  width      Int
  height     Int
  alt        String           // REQUIRED, descriptive
  category   String?   // FK → Service.slug
  tags       String[]
  inGallery  Boolean @default(true)
  sortOrder  Int @default(0)
  projectId  String?
  packageId  String?
}

model Review {
  id          String   @id @default(cuid())
  type        ReviewType
  authorName  String
  authorTitle String?   // recommendations
  company     String?   // recommendations
  rating      Int?      // 1–5, required for CUSTOMER
  category    String?   // FK → Service.slug
  body        String
  verified    Boolean  @default(false)
  bookingId   String?
  status      ReviewStatus @default(PENDING)
  featured    Boolean  @default(false)
  consentToPublish Boolean
  isSample    Boolean  @default(false)
  createdAt   DateTime @default(now())
}
```

All money is stored as **integer cents in CAD**. Never use floats for money.

**Bilingual content:** translatable DB text (package name/summary/description/inclusions/exclusions, add-on name, portfolio title/story, image alt, FAQs) has French companion columns with an `Fr` suffix (e.g. `nameFr`, `descriptionFr`, `altFr`). They are nullable; when empty, fall back to English. Admin forms edit both languages side by side.

---

## 8. Business logic

### 8.1 Quote engine (`src/lib/pricing/`)
Pure, deterministic, side-effect free: `calculateQuote(input, rules, taxRates) => QuoteResult`. Same function runs in the browser (live preview) and on the server (source of truth).

**Formula**
```
base          = package.basePrice  (or category minimum if no package)
extraHours    = max(0, duration - package.includedHours) × EXTRA_HOUR_RATE
extraShooters = max(0, photographers - package.includedShooters) × duration × EXTRA_SHOOTER_HOURLY
addOns        = Σ addOn.price × qty   (per_hour add-ons × duration)
travel        = distanceKm > FREE_TRAVEL_KM ? (distanceKm - FREE_TRAVEL_KM) × 2 × TRAVEL_PER_KM : 0
                international / >300 km → flag "custom travel quote" (no auto price)
surcharges    = weekend/holiday % (WEEKEND_SURCHARGE_PCT, STAT_HOLIDAY_SURCHARGE_PCT) on (base + extraHours + extraShooters)
               + rush delivery if selected
discounts     = multi-day / off-season % if configured
subtotal      = base + extraHours + extraShooters + addOns + travel + surcharges − discounts
tax           = by province (see 8.2)
total         = subtotal + tax
deposit       = round(total × DEPOSIT_PCT)
```
Implemented in `src/lib/pricing/calculate-quote.ts` (+ `holidays.ts` for Ontario statutory holidays). Interpretations of the formula — **owner to confirm**:
- Weekend and stat-holiday surcharges don't stack; the higher applies.
- Surcharges and discounts apply to the service (base + extra hours + extra shooters), not add-ons or travel.
- Per-hour add-ons (e.g. videographer) are charged for the full event duration.
- Duration is in half-hour steps; travel beyond the free radius is charged for the round trip.
- Sales tax is charged on the whole subtotal, including travel.

Return an itemized `lineItems[]` so the UI can render the breakdown. Round each line to whole cents using banker-safe integer math.

**All prices, rules and the deposit % are owner-managed from the admin dashboard** (`Package`, `AddOn`, `PricingRule`, `SiteSetting`). The cancellation policy is the `/cancellation-policy` page (`content/legal/cancellation.{en,fr}.md`); package pages and the booking consent link to it. Seeds are only starting values; nothing pricing-related may be hardcoded.

**Seed values (starting values — owner edits in admin):**

| Key | Placeholder |
|---|---|
| Package base prices | Corporate $1,200 (4 h) · Wedding $2,800 (8 h, 2 shooters) · Family $600 (2 h) · Gathering $750 (3 h) · Professional $350 (1 h) · Product $400 (10 products) |
| `EXTRA_HOUR_RATE` | $200/h |
| `EXTRA_SHOOTER_HOURLY` | $120/h |
| `FREE_TRAVEL_KM` | 40 km (owner confirmed; measured from Scarborough, ON) |
| `TRAVEL_PER_KM` | $0.70 (owner confirmed) |
| `WEEKEND_SURCHARGE_PCT` | 10% |
| `STAT_HOLIDAY_SURCHARGE_PCT` | 25% |
| `DEPOSIT_PCT` | 30% |
| `QUOTE_VALID_DAYS` | 14 |
| Add-ons | Videographer $150/h · Drone $300 flat · Photo booth $450 flat · Printed album $450 · Rush 72 h delivery $250 · Extra product image $25/item · Additional edited images pack $150 |

Guest-count hint: suggest +1 photographer per ~100 guests (UI hint only, not forced).

**Must have unit tests** for: base only, extra hours, extra shooters, each add-on unit type, travel threshold, weekend, stat holiday, each tax regime, international flag, rounding.

### 8.2 Canadian sales tax (`src/lib/tax.ts`)
Rates live in the `TaxRate` table (admin-editable) and are seeded with current rates. **Agents must not hardcode tax rates in components.** Seed:

| Province | Tax |
|---|---|
| AB, NT, NU, YT | GST 5% |
| BC, MB, SK | GST 5% (+ PST where applicable to the service — owner/accountant to confirm) |
| QC | GST 5% + QST 9.975% |
| ON | HST 13% |
| NS | HST 14% |
| NB, NL, PE | HST 15% |
| INTL (outside Canada) | 0% (verify place-of-supply rules) |

Add a comment in the seed file: `// Verify current rates and service applicability with the studio's accountant before launch.`

### 8.3 Availability & booking
- Studio is in **Scarborough, Toronto, ON**, but public copy says **"Toronto"** only (owner decision 2026-10-03); Scarborough stays internal (travel distance origin). Time zone in `config/site.ts`: `America/Toronto` (confirmed). Default tax province for the studio: ON.
- `MAX_PHOTOGRAPHERS_PER_DAY` (rule, default **3**, owner confirmed) defines daily capacity.
- A date is **unavailable** if it's in `BlockedDate`, in the past, within `MIN_LEAD_DAYS` (default 3), or the sum of photographers on `PENDING`+`CONFIRMED` bookings that day ≥ capacity.
- `createBooking` runs inside a **serializable transaction**: re-check capacity, then insert. Return a friendly error if the slot was taken.
- `PENDING` bookings expire `PENDING_HOLD_HOURS` (default 48) **after the payment request was sent** if no deposit is recorded — use a cron (Vercel Cron) to release them. Bookings with no payment request after 24 h are highlighted on the admin dashboard (never auto-expired). Implemented as `GET /api/cron/release-holds` (`Authorization: Bearer $CRON_SECRET`), scheduled in `vercel.json` daily at 13:00 UTC (9 AM Toronto in summer) because Vercel Hobby allows one run per day; on Vercel Pro switch to hourly (`0 * * * *`). Released bookings become CANCELLED and the client gets a polite email.
- Generate `.ics` attachment for confirmation emails.
- Public availability endpoint returns only `{date, status: available|limited|full}` — never other clients' details.

### 8.4 Reviews
- Moderation required; reject profanity/spam automatically to `PENDING` with a flag.
- Store explicit `consentToPublish`.
- Recommendations from companies may display logos only with written permission (admin checkbox).

---

## 9. Canadian compliance (mandatory)

- **Privacy (PIPEDA; Québec Law 25 for QC residents):** privacy policy page; collect only needed data; state purpose at collection; allow deletion requests via contact form; store data in Canada where possible.
- **Anti-spam (CASL):** marketing opt-in checkbox **unchecked by default**; store consent timestamp; every marketing email has unsubscribe. Transactional emails (quote, booking) are allowed without opt-in.
- **Accessibility:** WCAG 2.1 AA (aligns with AODA in Ontario) — alt text on every image, keyboard navigable, visible focus, contrast ≥ 4.5:1, form labels and error messages announced.
- **Currency:** display as `$1,250.00 CAD` using `Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' })`.
- **Language:** **bilingual at launch — English (`en-CA`) and French (`fr-CA`)** via `next-intl` with locale-prefixed routes (`/en/...`, `/fr/...`), a language switcher in the header, `hreflang` alternates, and localized emails (client's chosen locale stored on `Customer`). French copy drafted by agents must be marked `TODO(owner-fr): review` until a fluent speaker approves it.
- **Photo rights & model releases:** gallery/portfolio uploads require an admin checkbox "Client consent to publish obtained".
- Cookie banner only if non-essential cookies/analytics are added (prefer privacy-friendly analytics like Plausible).

---

## 10. SEO & performance

- Per-page `generateMetadata` (title, description, Open Graph, Twitter cards). Title pattern: `{Page} | CAD Studio Photography`.
- JSON-LD: `LocalBusiness`/`ProfessionalService` (home), `Service` (packages), `AggregateRating` (reviews), `Person` (owner on About), `ImageGallery`.
- `sitemap.ts` and `robots.ts` generated from DB content; admin routes `noindex`.
- Targets: Lighthouse ≥ 90 on all categories (mobile), LCP < 2.5 s, CLS < 0.1.
- Images: always `next/image` with `sizes`, priority only on hero, blur placeholders, AVIF/WebP.
- ISR / `revalidateTag` for packages, portfolio, gallery, reviews when admin edits them.

---

## 11. Security

- All mutations via Server Actions or route handlers validated with Zod on the server.
- Rate-limit public forms (quote, booking, review, contact) — e.g. Upstash Ratelimit.
- Cloudflare Turnstile on public forms.
- Admin routes protected by middleware + role check in every action.
- Signed, expiring tokens for reschedule/cancel/review links.
- Secrets only in env vars; never commit `.env*`. Keep `.env.example` updated.
- Stripe webhooks verified with signing secret; idempotent handlers.

### Environment variables (`.env.example`)
See `.env.example` (source of truth, with comments). Summary:
```
DATABASE_URL=
AUTH_SECRET=
SUPER_ADMIN_EMAIL=                   # super admin: signs in with the password below, creates other users
SUPER_ADMIN_PASSWORD=                # ≥ 12 characters; never stored in the database
SMTP_USER=                           # Gmail address that sends
SMTP_PASSWORD=                       # Google app password, never the account password
SMTP_HOST=                           # optional, default smtp.gmail.com
SMTP_PORT=                           # optional, default 465
EMAIL_FROM=                          # optional sender; Gmail allows SMTP_USER or its verified aliases
ADMIN_NOTIFY_EMAIL=
BLOB_READ_WRITE_TOKEN=               # Vercel Blob: admin photo uploads
NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME=   # optional (older Cloudinary ids only)
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
NEXT_PUBLIC_TURNSTILE_SITE_KEY=      # public: rendered in the browser widget
TURNSTILE_SECRET_KEY=
UPSTASH_REDIS_REST_URL=              # rate limiting
UPSTASH_REDIS_REST_TOKEN=
LINK_TOKEN_SECRET=                   # signs reschedule/cancel/review links
CRON_SECRET=                         # authorizes Vercel Cron requests
STRIPE_SECRET_KEY=                   # phase 2
STRIPE_WEBHOOK_SECRET=               # phase 2
NEXT_PUBLIC_SITE_URL=                # real address in production, inlined at build time (src/lib/site-url.ts)
STUDIO_TIMEZONE=America/Toronto
SHOW_SAMPLE_CONTENT=true             # false in production
PRICING_CONFIRMED=false
```

---

## 12. Coding conventions

- Server Components by default; add `"use client"` only for interactivity (calendar, quote form, lightbox).
- Business logic lives in `src/lib/**` as pure functions — components stay thin.
- Named exports; one component per file; `PascalCase` components, `camelCase` functions, `kebab-case` filenames for routes.
- No `any`. No unused exports. No `console.log` in committed code (use a logger).
- Money helpers: `formatCAD(cents)`, `toCents()`. Dates: `formatInStudioTz()`.
- Every form: loading state, success state, inline field errors, server error toast.
- Every list page: empty state and skeleton loading state.
- Write tests alongside features; quote engine and availability logic need ≥ 90% coverage.
- Conventional Commits (`feat:`, `fix:`, `chore:` …). Small, focused PRs.

---

## 13. Content rules for agents (important)

- **Do not invent facts** about CAD Studio Photography, I. Rukshan, past clients, awards, or numbers. Use clearly marked placeholders: `TODO(owner): …`.
- **Do not fabricate reviews or testimonials** and present them as real. Seed data for reviews must be obviously sample (e.g. author "Sample Client", body prefixed "[SAMPLE]"), `isSample = true`, and gated by `SHOW_SAMPLE_CONTENT` so it never appears in production.
- **Dummy clients (owner-approved for development):** seed fictional sample clients for portfolio projects, client logos and recommendations so pages look complete. Rules: clearly fictional names (e.g. "Maple & Co. Events (Sample)", "Northwind Corp (Sample)") — never real companies or people; `isSample = true` on `PortfolioProject` and `Review`; placeholder images only; sample content renders only when `SHOW_SAMPLE_CONTENT=true` (default `true` in dev/preview, `false` in production) and shows a small "Sample" badge. Owner replaces them with real clients before launch.
- **Dummy domain:** use `cadstudio.example` (reserved, non-routable) for site URL and email addresses until the owner provides a real domain. Production builds never use it as the site URL (see `NEXT_PUBLIC_SITE_URL`).
- Do not use stock photos of real identifiable people as "portfolio". Use neutral placeholders (e.g. `https://placehold.co`) until the owner uploads real work.
- Client names/logos appear only when `consentToPublish` is true.
- Prices in the seed are placeholders — show a "Pricing pending owner confirmation" banner in non-production environments until `PRICING_CONFIRMED=true`.

---

## 14. Build order (milestones)

1. **Foundation** — scaffold Next.js + Tailwind + shadcn, Prisma schema, seed, layout (header/footer), theme, `config/site.ts`.
2. **Content pages** — Home, About, Contact, Packages list/detail (DB-driven).
3. **Portfolio & Gallery** — Cloudinary integration, grid, filters, lightbox, case-study pages.
4. **Quote engine** — `lib/pricing` + tests → `/quote` UI with live breakdown → save + email.
5. **Booking** — availability logic + tests → `/book` flow → transaction-safe create → emails + `.ics`.
6. **Reviews** — public list, submission, verified tokens, JSON-LD.
7. **Admin** — auth, dashboard, CRUD screens, moderation, calendar, CSV export.
8. **Hardening** — a11y audit, SEO, rate limiting, Turnstile, Lighthouse, e2e tests for quote → book path.
9. **Phase 2** — Stripe deposits, client portal for gallery delivery, WhatsApp/SMS reminders. (French moved into MVP — bilingual at launch.)

At the end of each milestone: update the checklist below and summarize what changed.

### Progress checklist
- [x] 1 Foundation
- [x] 2 Content pages
- [x] 3 Portfolio & Gallery
- [x] 4 Quote engine
- [x] 5 Booking
- [x] 6 Reviews
- [ ] 7 Admin
- [ ] 8 Hardening
- [ ] 9 Phase 2

---

## 15. Key e2e scenarios (Playwright)

1. Visitor opens a package → "Customize quote" → form prefilled → changes hours/photographers → total updates → submits → sees reference `CAD-Q-…`.
2. Visitor clicks "Book this quote" → selects available date → submits → sees `CAD-B-…`; that date's capacity decreases.
3. Two concurrent bookings for the last slot → exactly one succeeds.
4. Blocked date is not selectable.
5. Review submitted → not visible publicly → admin approves → visible with correct average.
6. Gallery lightbox fully operable by keyboard.
7. Admin route redirects unauthenticated users to sign-in.

---

## 16. Open questions for the owner (ask before finalizing)

Live tracker: `docs/loop/OPEN_QUESTIONS.md`. Answered so far: studio in Scarborough, ON (`America/Toronto`); prices/deposit managed in admin (the cancellation policy is a page in `content/legal/`); travel 40 km free + $0.70/km; capacity 3 photographers/day; logo file exists; bilingual EN/FR at launch; deposits by bank transfer or cash (offline).

Also answered: brand name is **"CAD Studio Photography"** (2026-10-03; was "Cad Studio"); studio story and stats (est. 2014, 2,000+ events, Canada + Sri Lanka); no public street address; dummy domain and dummy (clearly sample) clients for now; PST in BC/MB/SK unknown → GST only until confirmed; admin emails bank details or a payment link manually; agents write the French, a tester reviews it before launch.

Still open:
- Events by CAD: catering in-house or partners; décor and AV equipment owned or hired; event photos; enquiry response time; service area for event services.
- Real domain (contact email cadstudio01@gmail.com, phones and socials are in `config/site.ts`).
- Real past clients that can be named publicly.
- SVG logo versions (nice-to-have).
- PST applicability in BC/MB/SK (accountant).
- Reach (Local/Global), city, country and (where photos have no EXIF date) year for the 11 portfolio projects seeded from the owner's photos.