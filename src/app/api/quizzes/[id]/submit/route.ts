import { NextResponse } from 'next/server';
import { requireActiveUser } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase';
import type { AttemptAnswer } from '@/types';

interface SubmitBody {
  answers: Record<string, number>; // question_id -> selected_option_index
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireActiveUser(req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  let body: SubmitBody;
  try {
    body = (await req.json()) as SubmitBody;
  } catch {
    return NextResponse.json({ error: 'Notoʼgʼri soʼrov.' }, { status: 400 });
  }

  const supabase = getSupabaseAdmin();

  const { data: quiz, error: quizError } = await supabase
    .from('quizzes')
    .select('id, folder_id, title, passing_score, is_published')
    .eq('id', id)
    .single();

  if (quizError || !quiz) {
    return NextResponse.json({ error: 'Test topilmadi.' }, { status: 404 });
  }

  if (!quiz.is_published && auth.ctx.user.role === 'user') {
    return NextResponse.json({ error: 'Test yopiq.' }, { status: 403 });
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
    .select('id, correct_option_index')
    .eq('quiz_id', id)
    .order('order_index', { ascending: true });

  if (qError || !questions) {
    return NextResponse.json(
      { error: 'Savollarni tekshirishda xatolik.' },
      { status: 500 }
    );
  }

  const userAnswers = body.answers || {};
  let score = 0;
  const gradedAnswers: AttemptAnswer[] = questions.map((q) => {
    const selected =
      typeof userAnswers[q.id] === 'number' ? userAnswers[q.id] : -1;
    const isCorrect = selected === q.correct_option_index;
    if (isCorrect) score += 1;

    return {
      question_id: q.id,
      selected_index: selected,
      correct_index: q.correct_option_index,
      is_correct: isCorrect,
    };
  });

  const { data: attempt, error: insertError } = await supabase
    .from('quiz_attempts')
    .insert({
      quiz_id: id,
      user_id: auth.ctx.user.id,
      score,
      total_questions: questions.length,
      answers: gradedAnswers,
    })
    .select('*')
    .single();

  if (insertError || !attempt) {
    return NextResponse.json(
      { error: `Natijani saqlashda xatolik: ${insertError?.message}` },
      { status: 500 }
    );
  }

  const score100 = Math.round((score / Math.max(questions.length, 1)) * 100);
  const passingScore = quiz.passing_score ?? 60;

  return NextResponse.json({
    attempt,
    score,
    total_questions: questions.length,
    score_100: score100,
    passing_score: passingScore,
    passed: score100 >= passingScore,
    answers: gradedAnswers,
  });
}
