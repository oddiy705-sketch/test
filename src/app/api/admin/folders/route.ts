import { NextResponse } from 'next/server';
import { requireAdmin, requireSuperadmin } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;

  const supabase = getSupabaseAdmin();
  const { data: folders, error } = await supabase
    .from('quiz_folders')
    .select('*')
    .order('created_at', { ascending: true });

  if (error) {
    return NextResponse.json(
      { error: `Papkalarni yuklashda xatolik: ${error.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({ folders: folders || [] });
}

export async function POST(req: Request) {
  const auth = await requireSuperadmin(req);
  if (!auth.ok) return auth.response;

  let body: { name?: string };
  try {
    body = (await req.json()) as { name?: string };
  } catch {
    return NextResponse.json({ error: 'Notoʼgʼri JSON.' }, { status: 400 });
  }

  const name = body.name?.trim();
  if (!name) {
    return NextResponse.json(
      { error: 'Papka nomi kiritilishi shart.' },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdmin();
  const { data: folder, error } = await supabase
    .from('quiz_folders')
    .insert({ name })
    .select('*')
    .single();

  if (error || !folder) {
    return NextResponse.json(
      { error: `Papka yaratishda xatolik: ${error?.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({ folder }, { status: 201 });
}
