import { NextResponse } from 'next/server';
import { authenticateRequest } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function GET(req: Request) {
  const auth = await authenticateRequest(req);
  if (!auth.ok) return auth.response;

  const supabase = getSupabaseAdmin();

  const { data: attempts, error } = await supabase
    .from('quiz_attempts')
    .select('id, quiz_id, score, total_questions, completed_at, quizzes(title)')
    .eq('user_id', auth.ctx.user.id)
    .order('completed_at', { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json(
      { error: `Natijalarni yuklashda xatolik: ${error.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({ attempts: attempts || [] });
}
