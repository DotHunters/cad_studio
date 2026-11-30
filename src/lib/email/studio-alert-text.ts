import type { StudioAlert } from "@/lib/email/templates/studio-alert";

/** Plain-text version of a studio alert, written by hand so labels and values stay readable. */
export function studioAlertText(alert: StudioAlert): string {
  const blocks = [
    [`Open in dashboard: ${alert.dashboardUrl}`],
    [
      `${alert.eyebrow}: ${alert.title}`,
      alert.subtitle,
      `Reference: ${alert.reference}`,
      alert.status && `Status: ${alert.status}`,
      alert.warning,
      ...alert.amounts.map(
        ({ label, value, note }) => `${label}: ${value}${note ? ` (${note})` : ""}`,
      ),
      alert.nextStep && `Next step: ${alert.nextStep}`,
    ],
    ...alert.sections.map((section) => [
      section.title.toUpperCase(),
      ...section.rows.map((row) => `${row.label}: ${row.value}`),
    ]),
    alert.notes ? ["NOTES FROM THE CLIENT", alert.notes] : [],
    ["Reply to this email to answer the client.", `Client view: ${alert.clientViewUrl}`],
  ];
  return blocks
    .map((block) => block.filter(Boolean).join("\n"))
    .filter(Boolean)
    .join("\n\n");
}
