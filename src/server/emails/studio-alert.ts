import "server-only";

import { render } from "@react-email/render";
import { createElement } from "react";

import { siteConfig } from "@/config/site";
import { studioAlertText } from "@/lib/email/studio-alert-text";
import { type StudioAlert, StudioAlertEmail } from "@/lib/email/templates/studio-alert";

type Client = { name: string; email: string; phone?: string };

/** The "Client" block of a studio alert, with one-tap email and phone links. */
export function clientSection({ name, email, phone }: Client): StudioAlert["sections"][number] {
  return {
    title: "Client",
    rows: [
      { label: "Name", value: name },
      { label: "Email", value: email, href: `mailto:${email}` },
      ...(phone
        ? [{ label: "Phone", value: phone, href: `tel:${phone.replace(/[^+\d]/g, "")}` }]
        : []),
    ],
  };
}

/** HTML and plain-text bodies for a studio alert. */
export async function renderStudioAlert(alert: Omit<StudioAlert, "logoUrl">) {
  const props = { ...alert, logoUrl: new URL("/brand/logo-gold.png", siteConfig.url).toString() };
  return {
    html: await render(createElement(StudioAlertEmail, props)),
    text: studioAlertText(props),
  };
}
