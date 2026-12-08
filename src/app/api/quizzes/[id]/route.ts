import { NextResponse } from 'next/server';
import { requireActiveUser } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireActiveUser(req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const supabase = getSupabaseAdmin();

  const { data: quiz, error: quizError } = await supabase
    .from('quizzes')
    .select('id, folder_id, title, description, time_limit_minutes, passing_score, shuffle_options, is_published, created_at')
    .eq('id', id)
    .single();

  if (quizError || !quiz) {
    return NextResponse.json({ error: 'Test topilmadi.' }, { status: 404 });
  }

  if (!quiz.is_published && auth.ctx.user.role === 'user') {
    return NextResponse.json(
      { error: 'Bu test hali nashr qilinmagan.' },
      { status: 403 }
    );
  }

  if (auth.ctx.user.role === 'user' && quiz.folder_id) {
    const { data: uf } = await supabase
      .from('user_folders')
      .select('folder_id')
      .eq('user_id', auth.ctx.user.id)
      .eq('folder_id', quiz.folder_id)
      .maybeSingle();

    if (!uf) {
      return NextResponse.json(
        { error: 'Sizda bu papkadagi testni ishlashga ruxsat yoʼq.' },
        { status: 403 }
      );
    }
  }

  const { data: questions, error: qError } = await supabase
    .from('questions')
    .select('id, quiz_id, question_text, options, correct_option_index, order_index')
    .eq('quiz_id', id)
    .order('order_index', { ascending: true });

  if (qError) {
    return NextResponse.json(
      { error: `Savollarni yuklashda xatolik: ${qError.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({
    quiz,
    questions: questions || [],
  });
}
