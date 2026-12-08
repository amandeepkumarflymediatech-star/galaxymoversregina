import type { ResultSetHeader } from 'mysql2/promise';
import { ensureLeadSubmissionsTable, getPool, isMySqlConfigured } from '@/lib/db';

export interface LeadMeta {
  ipAddress?: string | null;
  userAgent?: string | null;
}

export async function saveLeadSubmission(
  formType: 'quote' | 'contact',
  data: Record<string, string>,
  meta: LeadMeta = {}
): Promise<number | null> {
  if (!isMySqlConfigured()) {
    return null;
  }

  await ensureLeadSubmissionsTable();
  const pool = getPool();

  const fullName = (data.full_name || data.name || '').trim().slice(0, 255);
  const email = (data.email || '').trim().slice(0, 255) || null;
  const phone = (data.mobile || data.phone || '').trim().slice(0, 64) || null;
  const subject = (data.subject || '').trim().slice(0, 255) || null;
  const serviceName = (data.service_name || '').trim().slice(0, 255) || null;
  const moveType = (data.move_type || '').trim().slice(0, 128) || null;
  const pickupAddress = (data.pickup_address || '').trim().slice(0, 512) || null;
  const dropoffAddress = (data.dropoff_address || '').trim().slice(0, 512) || null;
  const movingDate = (data.moving_date || '').trim().slice(0, 64) || null;
  const comments = (data.comments || data.message || '').trim() || null;

  const cleanPayload: Record<string, string> = {};
  for (const [k, v] of Object.entries(data)) {
    if (
      k === 'cf-turnstile-response' ||
      k === 'sp_token' ||
      k === 'form_website_url' ||
      k === 'business_tax_id' ||
      k === 'extra_notes_empty'
    ) {
      continue;
    }
    cleanPayload[k] = v;
  }

  const [result] = await pool.execute<ResultSetHeader>(
    `INSERT INTO lead_submissions (
      form_type, full_name, email, phone, subject, service_name, move_type,
      pickup_address, dropoff_address, moving_date, comments, payload_json,
      ip_address, user_agent
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      formType,
      fullName,
      email,
      phone,
      subject,
      serviceName,
      moveType,
      pickupAddress,
      dropoffAddress,
      movingDate,
      comments,
      JSON.stringify(cleanPayload),
      meta.ipAddress ? meta.ipAddress.slice(0, 64) : null,
      meta.userAgent ? meta.userAgent.slice(0, 512) : null,
    ]
  );

  return result.insertId;
}

export async function updateLeadEmailStatus(
  submissionId: number | null,
  emailSent: boolean,
  emailStatus: string
): Promise<void> {
  if (!submissionId || !isMySqlConfigured()) return;
  const pool = getPool();
  await pool.execute(
    'UPDATE lead_submissions SET email_sent = ?, email_status = ? WHERE id = ?',
    [emailSent ? 1 : 0, emailStatus.slice(0, 255), submissionId]
  );
}
