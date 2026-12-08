import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/auth';
import { getSupabaseAdmin } from '@/lib/supabase';

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if (!auth.ok) return auth.response;

  const supabase = getSupabaseAdmin();

  const [{ data: users }, { data: quizzes }, { data: attempts }] =
    await Promise.all([
      supabase
        .from('users')
        .select('role, approval_status, is_active, is_banned, subscription_expires_at'),
      supabase.from('quizzes').select('id, is_published'),
      supabase.from('quiz_attempts').select('score, total_questions'),
    ]);

  const now = Date.now();
  const studentList = (users || []).filter((u) => u.role !== 'admin');
  const pendingCount = studentList.filter(
    (u) => u.approval_status === 'pending'
  ).length;
  const activeSubCount = studentList.filter(
    (u) =>
      !u.is_banned &&
      u.is_active &&
      u.approval_status === 'approved' &&
      u.subscription_expires_at &&
      new Date(u.subscription_expires_at).getTime() > now
  ).length;
  const bannedCount = studentList.filter((u) => u.is_banned).length;

  const attemptList = attempts || [];
  let avgPercent = 0;
  if (attemptList.length > 0) {
    const sum = attemptList.reduce(
      (acc, a) =>
        acc + (a.score / Math.max(a.total_questions, 1)) * 100,
      0
    );
    avgPercent = Math.round(sum / attemptList.length);
  }

  return NextResponse.json({
    stats: {
      totalStudents: studentList.length,
      pendingApprovals: pendingCount,
      activeSubscribers: activeSubCount,
      bannedUsers: bannedCount,
      totalQuizzes: (quizzes || []).length,
      publishedQuizzes: (quizzes || []).filter((q) => q.is_published).length,
      totalAttempts: attemptList.length,
      averageScorePercent: avgPercent,
    },
  });
}
