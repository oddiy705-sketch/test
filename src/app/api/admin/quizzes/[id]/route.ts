import { NextResponse } from 'next/server';
import { requireAdmin, requireSuperadmin } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase';

interface QuestionInput {
  question_text: string;
  options: string[];
  correct_option_index: number;
}

interface UpdateQuizBody {
  title?: string;
  description?: string;
  folder_id?: string | null;
  time_limit_minutes?: number | null;
  passing_score?: number;
  shuffle_options?: boolean;
  is_published?: boolean;
  questions?: QuestionInput[];
}

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const supabase = getSupabaseAdmin();

  const { data: quiz, error } = await supabase
    .from('quizzes')
    .select('*')
    .eq('id', id)
    .single();

  if (error || !quiz) {
    return NextResponse.json({ error: 'Test topilmadi.' }, { status: 404 });
  }

  const { data: questions } = await supabase
    .from('questions')
    .select('*')
    .eq('quiz_id', id)
    .order('order_index', { ascending: true });

  return NextResponse.json({ quiz, questions: questions || [] });
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  let body: UpdateQuizBody;
  try {
    body = (await req.json()) as UpdateQuizBody;
  } catch {
    return NextResponse.json({ error: 'Notoʼgʼri JSON.' }, { status: 400 });
  }

  const updates: Record<string, unknown> = {};
  if (typeof body.title === 'string' && body.title.trim()) {
    updates.title = body.title.trim();
  }
  if (typeof body.description === 'string') {
    updates.description = body.description.trim();
  }
  if (body.folder_id !== undefined) {
    updates.folder_id = body.folder_id || null;
  }
  if (body.time_limit_minutes !== undefined) {
    updates.time_limit_minutes =
      body.time_limit_minutes && body.time_limit_minutes > 0
        ? body.time_limit_minutes
        : null;
  }
  if (
    typeof body.passing_score === 'number' &&
    body.passing_score >= 0 &&
    body.passing_score <= 100
  ) {
    updates.passing_score = Math.round(body.passing_score);
  }
  if (typeof body.shuffle_options === 'boolean') {
    updates.shuffle_options = body.shuffle_options;
  }
  if (typeof body.is_published === 'boolean') {
    updates.is_published = body.is_published;
  }

  const supabase = getSupabaseAdmin();
  let quiz = null;

  if (Object.keys(updates).length > 0) {
    const { data, error } = await supabase
      .from('quizzes')
      .update(updates)
      .eq('id', id)
      .select('*')
      .single();

    if (error || !data) {
      return NextResponse.json(
        { error: `Testni yangilashda xatolik: ${error?.message}` },
        { status: 500 }
      );
    }
    quiz = data;
  } else {
    const { data, error } = await supabase
      .from('quizzes')
      .select('*')
      .eq('id', id)
      .single();
    if (error || !data) {
      return NextResponse.json({ error: 'Test topilmadi.' }, { status: 404 });
    }
    quiz = data;
  }

  if (Array.isArray(body.questions)) {
    if (body.questions.length === 0) {
      return NextResponse.json(
        { error: 'Kamida 1 ta savol boʼlishi kerak.' },
        { status: 400 }
      );
    }

    if (auth.ctx.user.role !== 'superadmin') {
      const { count: existingCount } = await supabase
        .from('questions')
        .select('id', { count: 'exact', head: true })
        .eq('quiz_id', id);

      if (
        typeof existingCount === 'number' &&
        body.questions.length > existingCount
      ) {
        return NextResponse.json(
          {
            error:
              'Admin yangi savol qoʼsha olmaydi, faqat mavjud savollarni tahrirlashi yoki oʼchirishi mumkin.',
          },
          { status: 403 }
        );
      }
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

    await supabase.from('questions').delete().eq('quiz_id', id);
    const rows = body.questions.map((q, idx) => ({
      quiz_id: id,
      question_text: q.question_text.trim(),
      options: q.options.map((o) => o.trim()),
      correct_option_index: q.correct_option_index,
      order_index: idx,
    }));
    const { error: qErr } = await supabase.from('questions').insert(rows);
    if (qErr) {
      return NextResponse.json(
        { error: `Savollarni yangilashda xatolik: ${qErr.message}` },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({ quiz });
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireSuperadmin(req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const supabase = getSupabaseAdmin();

  const { error } = await supabase.from('quizzes').delete().eq('id', id);
  if (error) {
    return NextResponse.json(
      { error: `Testni oʼchirishda xatolik: ${error.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
