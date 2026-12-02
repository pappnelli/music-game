import nodemailer from "nodemailer";

/**
 * Account mail goes out through SMTP (`PLAYER_SMTP_URL`, e.g. a Gmail app password) or, when that is
 * not set, through Resend (`RESEND_API_KEY`). `PLAYER_MAIL_FROM` is the sender in both cases.
 */
export function playerMailConfigured() {
  return Boolean(process.env.PLAYER_MAIL_FROM && (process.env.PLAYER_SMTP_URL || process.env.RESEND_API_KEY));
}

let transport: ReturnType<typeof nodemailer.createTransport> | undefined;

export async function sendPlayerMail(to: string, subject: string, text: string) {
  if (!playerMailConfigured()) throw new Error("Player mail is not configured.");
  const from = process.env.PLAYER_MAIL_FROM;

  if (process.env.PLAYER_SMTP_URL) {
    transport ??= nodemailer.createTransport(process.env.PLAYER_SMTP_URL, {
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 8000,
    });
    await transport.sendMail({ from, to, subject, text });
    return;
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from, to: [to], subject, text }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`Player mail delivery failed (${response.status}).`);
}
