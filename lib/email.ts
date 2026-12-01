import "server-only";

/**
 * Transactional email through Resend's HTTP API (https://resend.com).
 * Set RESEND_API_KEY and EMAIL_FROM (e.g. "Mobile Homes and Beyond <no-reply@mobilehomesandbeyond.com>",
 * from a domain verified in Resend). Without them, emails are logged instead of sent.
 */
export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);

export async function sendEmail({ to, subject, text }: { to: string; subject: string; text: string }) {
  if (!emailConfigured()) {
    console.warn(`[email] RESEND_API_KEY/EMAIL_FROM not set; not sending "${subject}" to ${to}`);
    return { sent: false };
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject, text }),
  });
  if (!res.ok) throw new Error(`Email failed: ${res.status} ${await res.text()}`);
  return { sent: true };
}
