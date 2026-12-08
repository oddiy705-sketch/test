import { NextResponse } from 'next/server';
import { requireActiveUser } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase';

interface CheckBody {
  question_id: string;
  selected_index: number;
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireActiveUser(req);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  let body: CheckBody;
  try {
    body = (await req.json()) as CheckBody;
  } catch {
    return NextResponse.json({ error: 'Notoʼgʼri soʼrov.' }, { status: 400 });
  }

  if (!body.question_id || typeof body.selected_index !== 'number') {
    return NextResponse.json(
      { error: 'question_id va selected_index majburiy.' },
      { status: 400 }
    );
  }

  const supabase = getSupabaseAdmin();
  const { data: question, error } = await supabase
    .from('questions')
    .select('id, correct_option_index')
    .eq('id', body.question_id)
    .eq('quiz_id', id)
    .single();

  if (error || !question) {
    return NextResponse.json({ error: 'Savol topilmadi.' }, { status: 404 });
  }

  return NextResponse.json({
    question_id: question.id,
    selected_index: body.selected_index,
    correct_index: question.correct_option_index,
    is_correct: body.selected_index === question.correct_option_index,
  });
}
