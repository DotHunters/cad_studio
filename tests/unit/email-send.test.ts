import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sendMail = vi.fn();
const createTransport = vi.fn((options: Record<string, unknown>) => {
  void options;
  return { sendMail };
});
vi.mock("nodemailer", () => ({
  createTransport: (options: Record<string, unknown>) => createTransport(options),
}));

const { sendEmail } = await import("@/lib/email/send");

const message = { to: "alex@example.com", subject: "Hello", text: "Hi there" };
const transport = () => createTransport.mock.calls[0][0];
const sent = () => sendMail.mock.calls[0][0];

beforeEach(() => {
  createTransport.mockClear();
  sendMail.mockReset();
  sendMail.mockResolvedValue({ messageId: "<abc@mail>" });
  vi.stubEnv("SMTP_HOST", "");
  vi.stubEnv("SMTP_PORT", "");
  vi.stubEnv("SMTP_USER", "studio@gmail.com");
  vi.stubEnv("SMTP_PASSWORD", "abcd efgh ijkl mnop");
  vi.stubEnv("EMAIL_FROM", "");
  vi.stubEnv("VERCEL_ENV", "");
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("sendEmail", () => {
  it("signs in to Gmail over TLS by default", async () => {
    await sendEmail(message);
    expect(transport()).toMatchObject({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      // Google shows app passwords in groups of four; the spaces aren't part of it.
      auth: { user: "studio@gmail.com", pass: "abcdefghijklmnop" },
    });
  });

  it("requires STARTTLS on other ports", async () => {
    vi.stubEnv("SMTP_PORT", "587");
    await sendEmail(message);
    expect(transport()).toMatchObject({ port: 587, secure: false, requireTLS: true });
  });

  it("keeps the password as typed for other mail servers", async () => {
    vi.stubEnv("SMTP_HOST", "mail.example.com");
    await sendEmail(message);
    expect(transport()).toMatchObject({
      host: "mail.example.com",
      auth: { pass: "abcd efgh ijkl mnop" },
    });
  });

  it("gives up on an unresponsive server instead of hanging the form", async () => {
    await sendEmail(message);
    expect(transport()).toMatchObject({
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    });
  });

  it("sends from the studio name and the signed-in address", async () => {
    await sendEmail(message);
    expect(sent().from).toBe("CAD Studio Photography <studio@gmail.com>");
  });

  it("uses EMAIL_FROM when set", async () => {
    vi.stubEnv("EMAIL_FROM", "Bookings <bookings@studio.ca>");
    await sendEmail(message);
    expect(sent().from).toBe("Bookings <bookings@studio.ca>");
  });

  it("passes the content, reply address and base64 attachments", async () => {
    await sendEmail({
      ...message,
      html: "<p>Hi</p>",
      replyTo: "client@example.com",
      attachments: [{ filename: "q.pdf", content: "JVBERg==", contentType: "application/pdf" }],
    });
    expect(sent()).toMatchObject({
      to: "alex@example.com",
      subject: "Hello",
      text: "Hi there",
      html: "<p>Hi</p>",
      replyTo: "client@example.com",
      attachments: [
        {
          filename: "q.pdf",
          content: "JVBERg==",
          encoding: "base64",
          contentType: "application/pdf",
        },
      ],
    });
  });

  it("returns the message id", async () => {
    await expect(sendEmail(message)).resolves.toEqual({ sent: true, id: "<abc@mail>" });
  });

  it("passes on a sending error", async () => {
    sendMail.mockRejectedValue(new Error("Invalid login"));
    await expect(sendEmail(message)).rejects.toThrow("Invalid login");
  });

  it.each(["SMTP_USER", "SMTP_PASSWORD"])("skips sending locally without %s", async (name) => {
    vi.stubEnv(name, "");
    await expect(sendEmail(message)).resolves.toEqual({ sent: false, reason: "not-configured" });
    expect(createTransport).not.toHaveBeenCalled();
    expect(console.warn).toHaveBeenCalled();
  });

  it("fails loudly in production when not configured", async () => {
    vi.stubEnv("SMTP_PASSWORD", "");
    vi.stubEnv("VERCEL_ENV", "production");
    await expect(sendEmail(message)).rejects.toThrow("SMTP_USER and SMTP_PASSWORD");
  });
});
