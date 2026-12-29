import dns from 'node:dns/promises';
import net from 'node:net';
import nodemailer from 'nodemailer';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const FIELD_LABELS: Record<string, string> = {
  full_name: 'Full Name',
  name: 'Full Name',
  email: 'Email',
  mobile: 'Phone / Mobile',
  phone: 'Phone / Mobile',
  subject: 'Subject',
  service_name: 'Service',
  move_type: 'Move Type',
  pickup_address: 'Pickup Address',
  dropoff_address: 'Drop-off Address',
  moving_date: 'Moving Date',
  comments: 'Comments / Details',
};

const HIDDEN_KEYS = new Set([
  'cf-turnstile-response',
  'sp_token',
  'form_website_url',
  'business_tax_id',
  'extra_notes_empty',
]);

let cachedTransporter: nodemailer.Transporter | null = null;

async function getTransporter(): Promise<nodemailer.Transporter | null> {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    return null;
  }

  if (!cachedTransporter) {
    const port = Number(process.env.SMTP_PORT || 587);
    const secure = process.env.SMTP_SECURE === 'true' || port === 465;

    let resolvedHost = host;
    if (!net.isIP(host)) {
      try {
        const lookup = await dns.lookup(host, { family: 4 });
        if (lookup?.address) {
          resolvedHost = lookup.address;
        }
      } catch {
        resolvedHost = host;
      }
    }

    cachedTransporter = nodemailer.createTransport({
      host: resolvedHost,
      port,
      secure,
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 12000,
      tls: { servername: host },
      auth: { user, pass },
    });
  }

  return cachedTransporter;
}

export async function sendLeadEmail(
  formType: 'quote' | 'contact',
  data: Record<string, string>
): Promise<{ sent: boolean; skipped?: boolean }> {
  const transporter = await getTransporter();
  if (!transporter) {
    console.warn(
      `[Mailer] SMTP_HOST/SMTP_USER/SMTP_PASS not configured. Skipping email for ${formType} submission.`
    );
    return { sent: false, skipped: true };
  }

  const from = process.env.MAIL_FROM || process.env.SMTP_USER || 'galaxymoversregina@outlook.com';
  const to = process.env.MAIL_TO || 'galaxymoversregina@outlook.com';

  const customerName = (data.full_name || data.name || 'Customer').trim();
  const customerEmail = (data.email || '').trim();
  const serviceLabel = (data.service_name || data.move_type || data.subject || '').trim();

  const subjectLine =
    formType === 'quote'
      ? `New Moving Quote Request${serviceLabel ? ` (${serviceLabel})` : ''} - ${customerName}`
      : `New Contact Inquiry${serviceLabel ? ` (${serviceLabel})` : ''} - ${customerName}`;

  const entries = Object.entries(data).filter(
    ([key, val]) => !HIDDEN_KEYS.has(key) && val !== undefined && val !== ''
  );

  const textLines = entries.map(([key, val]) => {
    const label = FIELD_LABELS[key] || key.replace(/_/g, ' ');
    return `${label}: ${val}`;
  });

  const rowsHtml = entries
    .map(([key, val]) => {
      const label = escapeHtml(FIELD_LABELS[key] || key.replace(/_/g, ' '));
      const safeVal = escapeHtml(val).replace(/\r?\n/g, '<br />');
      return `
        <tr>
          <td style="padding:10px 14px;border-bottom:1px solid #e5e7eb;font-weight:600;color:#374151;width:180px;vertical-align:top;">${label}</td>
          <td style="padding:10px 14px;border-bottom:1px solid #e5e7eb;color:#111827;">${safeVal}</td>
        </tr>`;
    })
    .join('');

  const htmlBody = `
    <div style="font-family:Arial,Helvetica,sans-serif;max-width:640px;margin:0 auto;border:1px solid #e5e7eb;border-radius:10px;overflow:hidden;">
      <div style="background:#11100e;color:#ffffff;padding:20px 24px;">
        <h2 style="margin:0;font-size:20px;">Galaxy Movers Regina</h2>
        <p style="margin:6px 0 0;font-size:13px;color:#d1d5db;">${
          formType === 'quote' ? 'New Quote / Booking Request' : 'New Contact Form Submission'
        }</p>
      </div>
      <table style="width:100%;border-collapse:collapse;font-size:14px;">
        ${rowsHtml}
      </table>
      <div style="background:#f9fafb;padding:12px 20px;font-size:12px;color:#6b7280;">
        Submitted via galaxymoversregina.ca on ${new Date().toISOString()}
      </div>
    </div>
  `;

  await transporter.sendMail({
    from,
    to,
    replyTo: customerEmail || undefined,
    subject: subjectLine,
    text: textLines.join('\n'),
    html: htmlBody,
  });

  if (process.env.MAIL_SEND_AUTO_REPLY === 'true' && customerEmail) {
    await transporter.sendMail({
      from,
      to: customerEmail,
      subject:
        formType === 'quote'
          ? 'We received your moving quote request | Galaxy Movers Regina'
          : 'Thank you for contacting Galaxy Movers Regina',
      text: `Hello ${customerName},\n\nThank you for reaching out to Galaxy Movers Regina. Our team has received your ${
        formType === 'quote' ? 'quote request' : 'message'
      } and will contact you shortly.\n\nIf you need immediate assistance, please call us at 306 450 0708.\n\nBest regards,\nGalaxy Movers Regina\n2601 14 Ave unit 8, Regina, SK S4P 2V2`,
      html: `
        <div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;color:#1f2937;line-height:1.6;">
          <h2 style="color:#c93632;margin-bottom:12px;">Thank you, ${escapeHtml(customerName)}!</h2>
          <p>We have received your ${
            formType === 'quote' ? 'moving quote request' : 'contact inquiry'
          } and our moving coordinator will get back to you shortly.</p>
          <p>For urgent assistance, call us directly at <a href="tel:3064500708" style="color:#c93632;font-weight:600;">306 450 0708</a>.</p>
          <hr style="border:none;border-top:1px solid #e5e7eb;margin:20px 0;" />
          <p style="font-size:13px;color:#6b7280;margin:0;">
            <strong>Galaxy Movers Regina</strong><br />
            2601 14 Ave unit 8, Regina, SK S4P 2V2<br />
            Mon - Sun: 7:00 AM - 9:00 PM
          </p>
        </div>
      `,
    });
  }

  return { sent: true };
}
