import { NextResponse } from 'next/server';
import { requireAdmin, requireSuperadmin } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase';

interface CreateQuestionInput {
  question_text: string;
  options: string[];
  correct_option_index: number;
}

interface CreateQuizBody {
  title: string;
  description?: string;
  folder_id?: string | null;
  time_limit_minutes?: number | null;
  passing_score?: number;
  shuffle_options?: boolean;
  is_published?: boolean;
  questions: CreateQuestionInput[];
}

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;

  const supabase = getSupabaseAdmin();
  const { data: quizzes, error } = await supabase
    .from('quizzes')
    .select('id, folder_id, title, description, time_limit_minutes, passing_score, shuffle_options, is_published, created_at, updated_at, questions(count), quiz_folders(name)')
    .order('created_at', { ascending: false });

  if (error) {
    return NextResponse.json(
      { error: `Testlarni yuklashda xatolik: ${error.message}` },
      { status: 500 }
    );
  }

  const formatted = (quizzes || []).map((q) => {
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
      updated_at: q.updated_at,
      question_count: countArr?.[0]?.count ?? 0,
    };
  });

  return NextResponse.json({ quizzes: formatted });
}

export async function POST(req: Request) {
  const auth = await requireSuperadmin(req);
  if (!auth.ok) return auth.response;

  let body: CreateQuizBody;
  try {
    body = (await req.json()) as CreateQuizBody;
  } catch {
    return NextResponse.json({ error: 'Notoʼgʼri JSON.' }, { status: 400 });
  }

  const title = body.title?.trim();
  if (!title) {
    return NextResponse.json(
      { error: 'Test sarlavhasi kiritilishi shart.' },
      { status: 400 }
    );
  }

  if (!Array.isArray(body.questions) || body.questions.length === 0) {
    return NextResponse.json(
      { error: 'Kamida 1 ta savol qoʼshilishi kerak.' },
      { status: 400 }
    );
  }

  for (let i = 0; i < body.questions.length; i++) {
    const q = body.questions[i];
    if (!q.question_text?.trim()) {
      return NextResponse.json(
        { error: `${i + 1}-savol matni boʼsh boʼlmasligi kerak.` },
        { status: 400 }
      );
    }
    if (!Array.isArray(q.options) || q.options.length < 2) {
      return NextResponse.json(
        { error: `${i + 1}-savolda kamida 2 ta variant boʼlishi kerak.` },
        { status: 400 }
      );
    }
    if (
      typeof q.correct_option_index !== 'number' ||
      q.correct_option_index < 0 ||
      q.correct_option_index >= q.options.length
    ) {
      return NextResponse.json(
        { error: `${i + 1}-savolda toʼgʼri javob indeksi notoʼgʼri.` },
        { status: 400 }
      );
    }
  }

  const supabase = getSupabaseAdmin();

  const { data: quiz, error: quizError } = await supabase
    .from('quizzes')
    .insert({
      title,
      description: body.description?.trim() || '',
      folder_id: body.folder_id || null,
      time_limit_minutes:
        body.time_limit_minutes && body.time_limit_minutes > 0
          ? body.time_limit_minutes
          : null,
      passing_score:
        typeof body.passing_score === 'number' &&
        body.passing_score >= 0 &&
        body.passing_score <= 100
          ? Math.round(body.passing_score)
          : 60,
      shuffle_options: Boolean(body.shuffle_options),
      is_published: body.is_published ?? true,
      created_by: auth.ctx.user.id,
    })
    .select('*')
    .single();

  if (quizError || !quiz) {
    return NextResponse.json(
      { error: `Test yaratishda xatolik: ${quizError?.message}` },
      { status: 500 }
    );
  }

  const questionRows = body.questions.map((q, idx) => ({
    quiz_id: quiz.id,
    question_text: q.question_text.trim(),
    options: q.options.map((o) => o.trim()),
    correct_option_index: q.correct_option_index,
    order_index: idx,
  }));

  const { error: qInsertError } = await supabase
    .from('questions')
    .insert(questionRows);

  if (qInsertError) {
    await supabase.from('quizzes').delete().eq('id', quiz.id);
    return NextResponse.json(
      { error: `Savollarni saqlashda xatolik: ${qInsertError.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({ quiz }, { status: 201 });
}
