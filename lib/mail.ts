import nodemailer from 'nodemailer';

// Optional real e-mail delivery (free with a Gmail app password). Without SMTP_USER and
// SMTP_PASS the app works exactly the same and e-mails are only simulated in the inbox/portal.
export const mailEnabled = !!(process.env.SMTP_USER && process.env.SMTP_PASS);

export async function sendMail(to: string, subject: string, text: string): Promise<void> {
  if (!mailEnabled || !to) return;
  try {
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
    await Promise.race([
      transport.sendMail({ from: `Vault Demo <${process.env.SMTP_USER}>`, to, subject, text }),
      new Promise((_, reject) => setTimeout(() => reject(new Error('mail timeout')), 8000)),
    ]);
  } catch (e) {
    console.error('mail failed', e);
  }
}
