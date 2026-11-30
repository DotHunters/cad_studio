import { siteConfig } from "@/config/site";

/**
 * Full address of a quote or booking in the admin dashboard, for studio alert emails.
 * Signed-out admins are sent to sign-in first and then back here (src/middleware.ts).
 */
export function adminRecordUrl(section: "quotes" | "bookings", reference: string): string {
  return new URL(`/admin/${section}/${reference}`, siteConfig.url).toString();
}
