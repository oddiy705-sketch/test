import { NextResponse } from 'next/server';
import { authenticateRequest } from '@/lib/auth';

export async function POST(req: Request) {
  const auth = await authenticateRequest(req);
  if (!auth.ok) return auth.response;

  return NextResponse.json({
    user: auth.ctx.user,
    accessStatus: auth.ctx.accessStatus,
    groupChecked: auth.ctx.groupChecked,
  });
}
