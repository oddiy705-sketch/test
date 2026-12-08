import { NextResponse } from 'next/server';
import { requireActiveUser } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function GET(req: Request) {
  const auth = await requireActiveUser(req);
  if (!auth.ok) return auth.response;

  const supabase = getSupabaseAdmin();

  let allowedFolderIds: Set<string> | null = null;
  if (auth.ctx.user.role === 'user') {
    const { data: uf } = await supabase
      .from('user_folders')
      .select('folder_id')
      .eq('user_id', auth.ctx.user.id);
    allowedFolderIds = new Set((uf || []).map((r) => r.folder_id as string));
  }

  const [{ data: quizzes, error }, { data: myAttempts }] = await Promise.all([
    supabase
      .from('quizzes')
      .select(
        'id, folder_id, title, description, time_limit_minutes, passing_score, shuffle_options, is_published, created_at, questions(count), quiz_folders(name)'
      )
      .eq('is_published', true)
      .order('created_at', { ascending: true }),
    supabase
      .from('quiz_attempts')
      .select('quiz_id, score, total_questions')
      .eq('user_id', auth.ctx.user.id)
      .order('completed_at', { ascending: false }),
  ]);

  if (error) {
    return NextResponse.json(
      { error: `Testlarni yuklashda xatolik: ${error.message}` },
      { status: 500 }
    );
  }

  const latestByQuiz = new Map<
    string,
    { score: number; total_questions: number; score_100: number }
  >();
  for (const a of myAttempts || []) {
    if (!latestByQuiz.has(a.quiz_id)) {
      latestByQuiz.set(a.quiz_id, {
        score: a.score,
        total_questions: a.total_questions,
        score_100: Math.round(
          (a.score / Math.max(a.total_questions, 1)) * 100
        ),
      });
    }
  }

  const formatted = (quizzes || [])
    .filter((q) => {
      if (!allowedFolderIds) return true; // admin / superadmin see all
      if (!q.folder_id) return true; // unassigned quizzes are visible to all
      return allowedFolderIds.has(q.folder_id as string);
    })
    .map((q) => {
      const countArr = q.questions as unknown as { count: number }[] | null;
      const folderObj = q.quiz_folders as unknown as { name: string } | null;
      return {
        id: q.id,
        folder_id: q.folder_id ?? null,
        folder_name: folderObj?.name ?? null,
        title: q.title,
        description: q.description,
        time_limit_minutes: q.time_limit_minutes,
        passing_score: q.passing_score ?? 60,
        shuffle_options: Boolean(q.shuffle_options),
        is_published: q.is_published,
        created_at: q.created_at,
        question_count: countArr?.[0]?.count ?? 0,
        last_attempt: latestByQuiz.get(q.id) ?? null,
      };
    });

  return NextResponse.json({ quizzes: formatted });
}
