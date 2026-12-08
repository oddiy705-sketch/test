import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;

  const supabase = getSupabaseAdmin();
  const { searchParams } = new URL(req.url);
  const search = searchParams.get('search')?.trim() || '';

  let query = supabase
    .from('users')
    .select('*')
    .neq('role', 'superadmin')
    .order('created_at', { ascending: false });

  if (auth.ctx.user.role !== 'superadmin') {
    query = query.eq('role', 'user');
  }

  if (search) {
    query = query.or(
      `first_name.ilike.%${search}%,last_name.ilike.%${search}%,username.ilike.%${search}%,phone_number.ilike.%${search}%`
    );
  }

  const { data: users, error } = await query;

  if (error) {
    return NextResponse.json(
      { error: `Foydalanuvchilarni yuklashda xatolik: ${error.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({ users: users || [] });
}
