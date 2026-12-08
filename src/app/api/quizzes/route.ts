import { NextResponse } from 'next/server';
import { requireActiveUser } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function GET(req: Request) {
  const auth = await requireActiveUser(req);
  if (!auth.ok) return auth.response;

  const supabase = getSupabaseAdmin();

  const { data: quizzes, error } = await supabase
    .from('quizzes')
    .select('id, title, description, time_limit_minutes, passing_score, is_published, created_at, questions(count)')
    .eq('is_published', true)
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json(
      { error: `Testlarni yuklashda xatolik: ${error.message}` },
      { status: 500 }
    );
  }

  const formatted = (quizzes || []).map((q) => {
    const countArr = q.questions as unknown as { count: number }[] | null;
    return {
      id: q.id,
      title: q.title,
      description: q.description,
      time_limit_minutes: q.time_limit_minutes,
      passing_score: q.passing_score ?? 60,
      is_published: q.is_published,
      created_at: q.created_at,
      question_count: countArr?.[0]?.count ?? 0,
    };
  });

  return NextResponse.json({ quizzes: formatted });
}
