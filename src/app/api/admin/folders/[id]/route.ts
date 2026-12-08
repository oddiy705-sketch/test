import { NextResponse } from 'next/server';
import { requireSuperadmin } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSuperadmin(req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  let body: { name?: string };
  try {
    body = (await req.json()) as { name?: string };
  } catch {
    return NextResponse.json({ error: 'Notoʼgʼri JSON.' }, { status: 400 });
  }

  const name = body.name?.trim();
  if (!name) {
    return NextResponse.json(
      { error: 'Papka nomi boʼsh boʼlmasligi kerak.' },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdmin();
  const { data: folder, error } = await supabase
    .from('quiz_folders')
    .update({ name })
    .eq('id', id)
    .select('*')
    .single();

  if (error || !folder) {
    return NextResponse.json(
      { error: `Papkani yangilashda xatolik: ${error?.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({ folder });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSuperadmin(req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const supabase = getSupabaseAdmin();

  const { error } = await supabase.from('quiz_folders').delete().eq('id', id);
  if (error) {
    return NextResponse.json(
      { error: `Papkani oʼchirishda xatolik: ${error.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
