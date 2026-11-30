import "server-only";

import { createTransport } from "nodemailer";

import { siteConfig } from "@/config/site";

export type EmailMessage = {
  to: string | string[];
  subject: string;
  text: string;
  /** Optional HTML version (rendered React Email). */
  html?: string;
  replyTo?: string;
  attachments?: EmailAttachment[];
};

/** `content` is base64. */
export type EmailAttachment = { filename: string; content: string; contentType: string };

export type SendResult = { sent: true; id: string } | { sent: false; reason: "not-configured" };

const GMAIL_HOST = "smtp.gmail.com";
/** TLS from the first byte; any other port must upgrade with STARTTLS. */
const IMPLICIT_TLS_PORT = 465;
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);

/** SMTP settings from the environment, or null while the mailbox isn't configured. */
function smtpSettings() {
  const host = process.env.SMTP_HOST || GMAIL_HOST;
  const user = process.env.SMTP_USER;
  const password = process.env.SMTP_PASSWORD;
  if (!user || !password) return null;
  const port = Number(process.env.SMTP_PORT) || IMPLICIT_TLS_PORT;
  const secure = port === IMPLICIT_TLS_PORT;
  return {
    host,
    port,
    secure,
    // Never send the password or client details unencrypted over a network.
    requireTLS: !secure && !LOCAL_HOSTS.has(host),
    auth: {
      user,
      // Google shows app passwords in groups of four; the spaces aren't part of it.
      pass: host === GMAIL_HOST ? password.replace(/\s/g, "") : password,
    },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  };
}

/**
 * Sends an email over SMTP, Gmail by default (AGENTS.md §2). Without SMTP_USER and
 * SMTP_PASSWORD the message is skipped in development and test (logged as a warning) but
 * throws in production, so a misconfigured deployment can't silently drop enquiries.
 */
export async function sendEmail(message: EmailMessage): Promise<SendResult> {
  const settings = smtpSettings();
  if (!settings) {
    if (process.env.VERCEL_ENV === "production") {
      throw new Error("SMTP_USER and SMTP_PASSWORD are not set");
    }
    console.warn(`[email] SMTP not configured — skipped "${message.subject}"`);
    return { sent: false, reason: "not-configured" };
  }

  const info = await createTransport(settings).sendMail({
    // Gmail only sends as the signed-in address or one of its verified aliases.
    from: process.env.EMAIL_FROM || `${siteConfig.name} <${settings.auth.user}>`,
    to: message.to,
    subject: message.subject,
    text: message.text,
    ...(message.html && { html: message.html }),
    ...(message.attachments && {
      attachments: message.attachments.map((file) => ({ ...file, encoding: "base64" })),
    }),
    replyTo: message.replyTo,
  });
  return { sent: true, id: info.messageId };
}

export function adminNotifyAddress(): string {
  return process.env.ADMIN_NOTIFY_EMAIL || siteConfig.contact.email;
}
