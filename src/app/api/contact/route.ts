import { NextRequest } from 'next/server';
import { handleLeadSubmission } from '@/lib/form-handler';

export async function POST(req: NextRequest) {
  return handleLeadSubmission(req, 'contact');
}
