import nodemailer from 'nodemailer';

export interface EmailPayload {
  subject: string;
  text: string;
}

function cleanEmailEnv(value: string | undefined): string {
  return (value || '').trim().replace(/\u00a0/g, '').replace(/\s+/g, '');
}

/**
 * Sends a notification email via Resend HTTP API if configured,
 * otherwise falls back to Gmail SMTP using nodemailer.
 * Never throws so callers can fire-and-forget safely.
 */
export async function sendEmailNotification(
  strapiLog: { info: (msg: string) => void; warn: (msg: string) => void; error: (msg: string) => void },
  { subject, text }: EmailPayload
): Promise<void> {
  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  const receiverRaw = cleanEmailEnv(process.env.EMAIL_RECEIVER);
  const fromHeader = process.env.EMAIL_FROM?.trim() || 'Portfolio <onboarding@resend.dev>';

  // 1. Prefer Resend HTTP API (works on cloud hosts without SMTP egress)
  if (resendApiKey) {
    if (!receiverRaw) {
      strapiLog.warn('RESEND_API_KEY is set, but EMAIL_RECEIVER is empty. Skipping email.');
      return;
    }

    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromHeader,
          to: [receiverRaw],
          subject,
          text,
        }),
      });

      if (response.ok) {
        strapiLog.info(`Notification email sent via Resend: ${subject}`);
      } else {
        const errorText = await response.text();
        strapiLog.error(`Resend API error ${response.status}: ${errorText}`);
      }
    } catch (err) {
      strapiLog.error(`Failed to send email via Resend: ${String(err)}`);
    }
    return;
  }

  // 2. Fallback: Gmail SMTP
  const senderEmail = cleanEmailEnv(process.env.EMAIL_HOST_USER);
  const senderPassword = cleanEmailEnv(process.env.EMAIL_HOST_PASSWORD);
  if (!senderEmail || !senderPassword) {
    strapiLog.info('No RESEND_API_KEY or SMTP credentials configured. Skipping notification email.');
    return;
  }

  const toEmail = receiverRaw || senderEmail;

  try {
    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 587,
      secure: false,
      auth: {
        user: senderEmail,
        pass: senderPassword,
      },
    });

    await transporter.sendMail({
      from: senderEmail,
      to: toEmail,
      subject,
      text,
    });
    strapiLog.info(`Notification email sent via SMTP: ${subject}`);
  } catch (err) {
    strapiLog.error(`Failed to send email via SMTP: ${String(err)}`);
  }
}

