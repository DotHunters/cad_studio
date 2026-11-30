import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Img,
  Link,
  Preview,
  Section,
  Text,
} from "@react-email/components";
import type { CSSProperties } from "react";

export type StudioAlertRow = {
  label: string;
  value: string;
  href?: string;
  strong?: boolean;
};

export type StudioAlert = {
  logoUrl: string;
  preview: string;
  /** What happened, e.g. "New booking request". */
  eyebrow: string;
  /** Who it's from. */
  title: string;
  subtitle: string;
  reference: string;
  status?: string;
  dashboardUrl: string;
  warning?: string;
  amounts: Array<{ label: string; value: string; note?: string }>;
  nextStep?: string;
  sections: Array<{ title: string; rows: StudioAlertRow[]; alignRight?: boolean }>;
  notes?: string;
  clientViewUrl: string;
};

const ink = "#111111";
const paper = "#faf8f5";
const muted = "#6b6b6b";
const gold = "#c79856";
const goldText = "#8a6430";
const line = "#e5e0d8";
const serif = "Georgia, serif";

const label: CSSProperties = {
  margin: 0,
  fontSize: 11,
  letterSpacing: 2,
  textTransform: "uppercase",
  color: muted,
};

const card: CSSProperties = {
  backgroundColor: "#ffffff",
  border: `1px solid ${line}`,
  borderRadius: 12,
  padding: "20px 24px",
  marginTop: 16,
};

/** Studio notification for a new quote or booking. Internal, English only. */
export function StudioAlertEmail(props: StudioAlert) {
  return (
    <Html lang="en-CA">
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </Head>
      <Preview>{props.preview}</Preview>
      <Body
        style={{
          backgroundColor: paper,
          color: ink,
          fontFamily: "Helvetica, Arial, sans-serif",
          margin: 0,
        }}
      >
        <Container style={{ maxWidth: 560, margin: "0 auto", padding: "24px 16px" }}>
          <Section
            style={{
              backgroundColor: ink,
              borderRadius: 12,
              padding: "20px 24px",
              textAlign: "center",
            }}
          >
            <Img
              src={props.logoUrl}
              alt="CAD Studio Photography"
              width={150}
              style={{ margin: "0 auto" }}
            />
          </Section>

          <Section style={{ ...card, textAlign: "center" }}>
            <Text style={{ ...label, color: goldText, fontWeight: 600 }}>{props.eyebrow}</Text>
            <Heading
              as="h1"
              style={{ fontFamily: serif, fontWeight: 400, fontSize: 30, margin: "10px 0 4px" }}
            >
              {props.title}
            </Heading>
            <Text style={{ margin: 0, fontSize: 15 }}>{props.subtitle}</Text>
            <Text style={{ margin: "6px 0 0", fontSize: 13, color: muted }}>{props.reference}</Text>
            {props.status && (
              <Text style={{ margin: "14px 0 0" }}>
                <span
                  style={{
                    display: "inline-block",
                    backgroundColor: "#fdf0cf",
                    color: "#5d4a1f",
                    borderRadius: 999,
                    padding: "4px 12px",
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  {props.status}
                </span>
              </Text>
            )}
            <Button
              href={props.dashboardUrl}
              style={{
                backgroundColor: gold,
                color: ink,
                borderRadius: 999,
                padding: "13px 28px",
                marginTop: 20,
                fontSize: 13,
                fontWeight: 600,
                letterSpacing: 1.5,
                textTransform: "uppercase",
              }}
            >
              Open in dashboard
            </Button>
          </Section>

          {props.warning && (
            <Section
              style={{
                ...card,
                backgroundColor: "#fdecea",
                border: "1px solid #f3c1bb",
                padding: "12px 24px",
              }}
            >
              <Text style={{ margin: 0, fontSize: 14, color: "#8c1d12", fontWeight: 600 }}>
                {props.warning}
              </Text>
            </Section>
          )}

          <Section style={card}>
            <table width="100%" cellPadding={0} cellSpacing={0} role="presentation">
              <tbody>
                <tr>
                  {props.amounts.map((amount) => (
                    <td
                      key={amount.label}
                      align="center"
                      valign="top"
                      width={`${Math.floor(100 / props.amounts.length)}%`}
                    >
                      <Text style={label}>{amount.label}</Text>
                      <Text style={{ margin: "4px 0 0", fontFamily: serif, fontSize: 22 }}>
                        {amount.value}
                      </Text>
                      {amount.note && (
                        <Text style={{ margin: 0, fontSize: 12, color: muted }}>{amount.note}</Text>
                      )}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </Section>

          {props.nextStep && (
            <Section
              style={{
                marginTop: 16,
                borderLeft: `4px solid ${gold}`,
                backgroundColor: "#f4ede1",
                padding: "12px 20px",
              }}
            >
              <Text style={{ ...label, color: goldText }}>Next step</Text>
              <Text style={{ margin: "4px 0 0", fontSize: 14 }}>{props.nextStep}</Text>
            </Section>
          )}

          {props.sections.map((section) => (
            <Section key={section.title} style={card}>
              <Text style={{ ...label, marginBottom: 8 }}>{section.title}</Text>
              <table width="100%" cellPadding={0} cellSpacing={0} role="presentation">
                <tbody>
                  {section.rows.map((row, index) => {
                    const cell: CSSProperties = {
                      fontSize: 14,
                      padding: "7px 0",
                      borderTop: index ? `1px solid ${line}` : undefined,
                      fontWeight: row.strong ? 700 : 400,
                    };
                    return (
                      <tr key={`${row.label}-${index}`}>
                        <td
                          valign="top"
                          width={section.alignRight ? undefined : "34%"}
                          style={{ ...cell, color: row.strong ? ink : muted, paddingRight: 12 }}
                        >
                          {row.label}
                        </td>
                        <td
                          valign="top"
                          align={section.alignRight ? "right" : "left"}
                          style={{
                            ...cell,
                            color: ink,
                            // Prices stay on one line on narrow phones.
                            whiteSpace: section.alignRight ? "nowrap" : undefined,
                          }}
                        >
                          {row.href ? (
                            <Link href={row.href} style={{ color: goldText }}>
                              {row.value}
                            </Link>
                          ) : (
                            row.value
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Section>
          ))}

          {props.notes && (
            <Section style={card}>
              <Text style={{ ...label, marginBottom: 8 }}>Notes from the client</Text>
              <Text style={{ margin: 0, fontSize: 14, whiteSpace: "pre-line" }}>{props.notes}</Text>
            </Section>
          )}

          <Text style={{ fontSize: 12, color: muted, textAlign: "center", marginTop: 24 }}>
            Reply to this email to answer the client.
            <br />
            <Link href={props.clientViewUrl} style={{ color: goldText }}>
              See what the client sees
            </Link>
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
