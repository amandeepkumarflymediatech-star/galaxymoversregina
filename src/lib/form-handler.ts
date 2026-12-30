import { NextRequest, NextResponse } from 'next/server';
import { saveLeadSubmission, updateLeadEmailStatus } from '@/lib/lead-repository';
import { sendLeadEmail } from '@/lib/mailer';

async function parsePayload(req: NextRequest): Promise<Record<string, string>> {
  const contentType = req.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const json = (await req.json()) as Record<string, unknown>;
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(json || {})) {
      out[k] = typeof v === 'string' ? v : String(v ?? '');
    }
    return out;
  }

  const formData = await req.formData();
  const out: Record<string, string> = {};
  for (const [k, v] of formData.entries()) {
    out[k] = typeof v === 'string' ? v : v.name;
  }
  return out;
}

export async function handleLeadSubmission(req: NextRequest, formType: 'quote' | 'contact') {
  try {
    const data = await parsePayload(req);

    // Honeypot check
    if (data.form_website_url || data.business_tax_id || data.extra_notes_empty) {
      return NextResponse.json(
        { success: false, message: 'Submission rejected by spam filter.' },
        { status: 400 }
      );
    }

    const name = (data.full_name || data.name || '').trim();
    const email = (data.email || '').trim();
    const phone = (data.mobile || data.phone || '').trim();

    if (!name || (!email && !phone)) {
      return NextResponse.json(
        { success: false, message: 'Please provide your name and at least an email or phone number.' },
        { status: 400 }
      );
    }

    const forwardedFor = req.headers.get('x-forwarded-for');
    const ipAddress = forwardedFor ? forwardedFor.split(',')[0].trim() : req.headers.get('x-real-ip');
    const userAgent = req.headers.get('user-agent');

    // Optional server-side Turnstile verification if secret key is configured
    const tsSecret = process.env.TURNSTILE_SECRET_KEY;
    if (tsSecret) {
      const token = (data['cf-turnstile-response'] || '').trim();
      if (!token) {
        return NextResponse.json(
          { success: false, turnstile_reset: true, message: 'Please complete the security check above.' },
          { status: 400 }
        );
      }

      const verifyBody = new URLSearchParams({
        secret: tsSecret,
        response: token,
      });
      if (ipAddress) {
        verifyBody.set('remoteip', ipAddress);
      }
      const verifyRes = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        body: verifyBody,
      });
      const verifyJson = (await verifyRes.json()) as { success?: boolean; 'error-codes'?: string[] };
      if (!verifyJson.success) {
        console.warn('[Turnstile] Verification failed:', verifyJson['error-codes'] || 'unknown');
        return NextResponse.json(
          { success: false, turnstile_reset: true, message: 'Security verification failed. Please try again.' },
          { status: 400 }
        );
      }
    }

    // 1. Save submission to MySQL (when configured)
    const submissionId = await saveLeadSubmission(formType, data, { ipAddress, userAgent });

    // 2. Send email notification (and optional auto-reply) via Nodemailer
    let emailResult: { sent: boolean; skipped?: boolean } = { sent: false, skipped: true };
    let emailErrorMsg = '';
    try {
      emailResult = await sendLeadEmail(formType, data);
      await updateLeadEmailStatus(
        submissionId,
        emailResult.sent,
        emailResult.sent ? 'sent' : 'skipped_smtp_not_configured'
      );
    } catch (mailErr) {
      emailErrorMsg = mailErr instanceof Error ? mailErr.message : 'Email send failed';
      console.error(`[Mailer] Lead #${submissionId ?? 'unsaved'} email failed:`, emailErrorMsg);
      await updateLeadEmailStatus(submissionId, false, `error: ${emailErrorMsg}`);
    }

    // 3. Optional webhook forwarding (e.g., Zapier, Make, CRM)
    let webhookSent = false;
    const webhookUrl = process.env.FORM_WEBHOOK_URL;
    if (webhookUrl) {
      try {
        const whRes = await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            formType,
            submissionId,
            submittedAt: new Date().toISOString(),
            data,
          }),
        });
        webhookSent = whRes.ok;
      } catch (whErr) {
        console.error('[Webhook] Forwarding failed:', whErr);
      }
    }

    // Only fail the request if the lead could not be saved OR delivered anywhere
    if (!submissionId && !emailResult.sent && !webhookSent) {
      throw new Error(emailErrorMsg || 'Unable to store or send submission.');
    }

    return NextResponse.json({
      success: true,
      submissionId,
      emailSent: emailResult.sent,
      message:
        formType === 'quote'
          ? 'Thank you! Your moving quote request has been received. Our coordinator will contact you shortly.'
          : 'Thank you for contacting Galaxy Movers Regina! We will reply shortly.',
    });
  } catch (err) {
    console.error(`Error handling ${formType} submission:`, err);
    return NextResponse.json(
      { success: false, message: 'Unable to process your request right now. Please call 306 450 0708.' },
      { status: 500 }
    );
  }
}
