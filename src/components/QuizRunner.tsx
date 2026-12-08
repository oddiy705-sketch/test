'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Clock,
  ChevronRight,
  ChevronLeft,
  Trophy,
  Loader2,
  Send,
  Sparkles,
  SkipForward,
  Eye,
  EyeOff,
  RotateCcw,
  Play,
  Sun,
  Moon,
} from 'lucide-react';
import { apiFetch } from '@/lib/api-client';
import type { AttemptAnswer, Question, Quiz } from '@/types';

interface QuizRunnerProps {
  quizId: string;
  darkMode?: boolean;
  onToggleTheme?: () => void;
  onExit: () => void;
}

interface QuizDetailResponse {
  quiz: Quiz;
  questions: Question[];
}

interface CheckResponse {
  question_id: string;
  selected_index: number;
  correct_index: number;
  is_correct: boolean;
}

interface SubmitResponse {
  score: number;
  total_questions: number;
  score_100: number;
  passing_score: number;
  passed: boolean;
  answers: AttemptAnswer[];
}

interface SavedQuizProgress {
  currentIndex: number;
  answers: Record<string, number>;
  checkedMap: Record<string, CheckResponse>;
  secondsLeft: number | null;
  optionOrders?: Record<string, number[]>;
}

function buildOptionOrders(
  qs: Question[],
  shuffle: boolean
): Record<string, number[]> {
  const orders: Record<string, number[]> = {};
  for (const q of qs) {
    const arr = q.options.map((_, i) => i);
    if (shuffle) {
      for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
      }
    }
    orders[q.id] = arr;
  }
  return orders;
}

export function QuizRunner({
  quizId,
  darkMode = false,
  onToggleTheme,
  onExit,
}: QuizRunnerProps) {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [checkingQId, setCheckingQId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [checkedMap, setCheckedMap] = useState<Record<string, CheckResponse>>({});
  const [optionOrders, setOptionOrders] = useState<Record<string, number[]>>({});
  const [result, setResult] = useState<SubmitResponse | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [resumePrompt, setResumePrompt] = useState<SavedQuizProgress | null>(null);
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);
  const [fontSize, setFontSize] = useState<'sm' | 'md' | 'lg'>('md');
  const [navExpanded, setNavExpanded] = useState(false);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const storageKey = `quiz_progress_${quizId}`;

  useEffect(() => {
    const t = setTimeout(() => {
      try {
        const saved = localStorage.getItem('quiz_font_size');
        if (saved === 'sm' || saved === 'md' || saved === 'lg') {
          setFontSize(saved);
        }
      } catch {
        // ignore
      }
    }, 0);
    return () => clearTimeout(t);
  }, []);

  const changeFontSize = (dir: -1 | 1) => {
    const order: ('sm' | 'md' | 'lg')[] = ['sm', 'md', 'lg'];
    const idx = order.indexOf(fontSize);
    const next = order[Math.min(order.length - 1, Math.max(0, idx + dir))];
    setFontSize(next);
    try {
      localStorage.setItem('quiz_font_size', next);
    } catch {
      // ignore
    }
  };

  const showToast = useCallback((text: string, ok: boolean) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ text, ok });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
    }, 1800);
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await apiFetch<QuizDetailResponse>(`/api/quizzes/${quizId}`);
        if (!active) return;
        setQuiz(data.quiz);
        setQuestions(data.questions);

        let foundSaved: SavedQuizProgress | null = null;
        try {
          const raw = localStorage.getItem(storageKey);
          if (raw) {
            const parsed = JSON.parse(raw) as SavedQuizProgress;
            const hasProgress =
              Object.keys(parsed.answers || {}).length > 0 ||
              (parsed.currentIndex ?? 0) > 0;
            const hasTime =
              parsed.secondsLeft === null || parsed.secondsLeft > 0;
            if (hasProgress && hasTime) {
              foundSaved = parsed;
            }
          }
        } catch {
          foundSaved = null;
        }

        if (foundSaved) {
          setResumePrompt(foundSaved);
        } else {
          setOptionOrders(
            buildOptionOrders(data.questions, Boolean(data.quiz.shuffle_options))
          );
          if (data.quiz.time_limit_minutes) {
            setSecondsLeft(data.quiz.time_limit_minutes * 60);
          }
        }
      } catch (err) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Testni yuklashda xatolik');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [quizId, storageKey]);

  // Save progress to localStorage whenever state changes
  useEffect(() => {
    if (loading || resumePrompt || result || questions.length === 0) return;
    const hasAny =
      Object.keys(answers).length > 0 || currentIndex > 0;
    if (!hasAny) return;
    try {
      const payload: SavedQuizProgress = {
        currentIndex,
        answers,
        checkedMap,
        secondsLeft,
        optionOrders,
      };
      localStorage.setItem(storageKey, JSON.stringify(payload));
    } catch {
      // ignore storage errors
    }
  }, [
    answers,
    checkedMap,
    currentIndex,
    loading,
    optionOrders,
    questions.length,
    result,
    resumePrompt,
    secondsLeft,
    storageKey,
  ]);

  const handleSubmit = useCallback(
    async (force = false) => {
      if (submitting || result) return;
      if (!force && Object.keys(answers).length < questions.length) {
        const firstUnanswered = questions.findIndex(
          (q) => answers[q.id] === undefined
        );
        if (firstUnanswered >= 0) {
          setCurrentIndex(firstUnanswered);
          showToast('Avval barcha savollarga javob bering!', false);
        }
        return;
      }

      setSubmitting(true);
      try {
        const data = await apiFetch<SubmitResponse>(
          `/api/quizzes/${quizId}/submit`,
          {
            method: 'POST',
            body: JSON.stringify({ answers }),
          }
        );
        setResult(data);
        try {
          localStorage.removeItem(storageKey);
        } catch {
          // ignore
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Yuborishda xatolik');
      } finally {
        setSubmitting(false);
      }
    },
    [answers, questions, quizId, result, showToast, storageKey, submitting]
  );

  useEffect(() => {
    if (secondsLeft === null || result || resumePrompt) return;
    if (secondsLeft <= 0) {
      const timeout = setTimeout(() => {
        void handleSubmit(true);
      }, 0);
      return () => clearTimeout(timeout);
    }
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsLeft, result, resumePrompt, handleSubmit]);

  const handleSelectOption = async (question: Question, optIdx: number) => {
    // Lock if already answered or currently checking
    if (checkedMap[question.id] || checkingQId === question.id) return;

    // Instant client-side check when correct_option_index is preloaded (0ms!)
    if (typeof question.correct_option_index === 'number') {
      const isCorrect = optIdx === question.correct_option_index;
      const res: CheckResponse = {
        question_id: question.id,
        selected_index: optIdx,
        correct_index: question.correct_option_index,
        is_correct: isCorrect,
      };
      setAnswers((prev) => ({ ...prev, [question.id]: optIdx }));
      setCheckedMap((prev) => ({ ...prev, [question.id]: res }));
      showToast(
        isCorrect ? '✅ Toʼgʼri javob!' : '❌ Notoʼgʼri javob!',
        isCorrect
      );
      return;
    }

    setCheckingQId(question.id);
    try {
      const res = await apiFetch<CheckResponse>(
        `/api/quizzes/${quizId}/check`,
        {
          method: 'POST',
          body: JSON.stringify({
            question_id: question.id,
            selected_index: optIdx,
          }),
        }
      );
      setAnswers((prev) => ({ ...prev, [question.id]: optIdx }));
      setCheckedMap((prev) => ({ ...prev, [question.id]: res }));
      showToast(
        res.is_correct ? '✅ Toʼgʼri javob!' : '❌ Notoʼgʼri javob!',
        res.is_correct
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Tekshirishda xatolik');
    } finally {
      setCheckingQId(null);
    }
  };

  const findNextUnansweredIndex = (fromIdx: number): number => {
    if (questions.length === 0) return -1;
    for (let offset = 1; offset <= questions.length; offset++) {
      const idx = (fromIdx + offset) % questions.length;
      if (answers[questions[idx].id] === undefined) {
        return idx;
      }
    }
    return -1;
  };

  const handleSkipOrNext = (isSkip: boolean) => {
    if (isSkip) {
      const nextUnanswered = findNextUnansweredIndex(currentIndex);
      if (nextUnanswered >= 0) {
        setCurrentIndex(nextUnanswered);
      }
      return;
    }

    if (currentIndex < questions.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      const nextUnanswered = findNextUnansweredIndex(currentIndex);
      if (nextUnanswered >= 0) {
        setCurrentIndex(nextUnanswered);
      }
    }
  };

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-3 p-8">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
        <p className="text-xs text-slate-500">Savollar yuklanmoqda...</p>
      </div>
    );
  }

  if (error || !quiz) {
    return (
      <div className="p-4 space-y-4">
        <button
          onClick={onExit}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 dark:text-indigo-400 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Orqaga
        </button>
        <div className="rounded-2xl bg-red-500/10 border border-red-500/20 p-4 text-sm text-red-600 dark:text-red-400">
          {error || 'Test topilmadi'}
        </div>
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="p-4 space-y-4">
        <button
          onClick={onExit}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 dark:text-indigo-400 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Orqaga
        </button>
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-8 text-center text-sm text-slate-500">
          Bu testda hozircha savollar mavjud emas.
        </div>
      </div>
    );
  }

  // Resume Prompt Screen
  if (resumePrompt) {
    const savedAnsweredCount = Object.keys(resumePrompt.answers || {}).length;
    return (
      <div className="flex-1 flex items-center justify-center p-5">
        <div className="w-full max-w-md rounded-3xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-900 p-6 text-center shadow-xl space-y-5">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
            <Clock className="w-8 h-8" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-lg font-bold">Davom ettirasizmi?</h2>
            <p className="text-xs text-slate-500 leading-relaxed">
              Siz <b>{quiz.title}</b> testini avvalroq boshlagansiz (
              <b>
                {savedAnsweredCount} / {questions.length}
              </b>{' '}
              ta savol ishlangan). Kelgan joyidan davom ettirishni xohlaysizmi?
            </p>
          </div>

          <div className="space-y-2.5 pt-1">
            <button
              onClick={() => {
                setAnswers(resumePrompt.answers || {});
                setCheckedMap(resumePrompt.checkedMap || {});
                setOptionOrders(
                  resumePrompt.optionOrders ||
                    buildOptionOrders(questions, Boolean(quiz.shuffle_options))
                );
                setCurrentIndex(
                  Math.min(
                    Math.max(0, resumePrompt.currentIndex || 0),
                    questions.length - 1
                  )
                );
                if (resumePrompt.secondsLeft !== null) {
                  setSecondsLeft(resumePrompt.secondsLeft);
                } else if (quiz.time_limit_minutes) {
                  setSecondsLeft(quiz.time_limit_minutes * 60);
                }
                setResumePrompt(null);
              }}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 text-white py-3.5 text-sm font-bold shadow-md shadow-indigo-500/20 hover:opacity-95 transition cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" /> Ha, davom etish
            </button>

            <button
              onClick={() => {
                try {
                  localStorage.removeItem(storageKey);
                } catch {
                  // ignore
                }
                setAnswers({});
                setCheckedMap({});
                setOptionOrders(
                  buildOptionOrders(questions, Boolean(quiz.shuffle_options))
                );
                setCurrentIndex(0);
                setSecondsLeft(
                  quiz.time_limit_minutes ? quiz.time_limit_minutes * 60 : null
                );
                setResumePrompt(null);
              }}
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-3 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" /> Yoʼq, yangidan boshlash
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Result Screen
  if (result) {
    const score100 =
      result.score_100 ??
      Math.round((result.score / Math.max(result.total_questions, 1)) * 100);
    const passingScore = result.passing_score ?? quiz.passing_score ?? 60;
    const passed = result.passed ?? score100 >= passingScore;
    const circumference = 2 * Math.PI * 44;
    const strokeDashoffset = circumference - (score100 / 100) * circumference;

    return (
      <div className="p-4 space-y-4 pb-24">
        <div
          className={`relative overflow-hidden rounded-3xl p-6 text-white text-center shadow-xl ${
            passed
              ? 'bg-gradient-to-br from-emerald-600 via-teal-600 to-cyan-600 shadow-emerald-500/20'
              : 'bg-gradient-to-br from-rose-600 via-red-600 to-orange-600 shadow-rose-500/20'
          }`}
        >
          <div className="flex items-center justify-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-white/90 mb-3">
            <Sparkles className="w-4 h-4 text-amber-300" />
            {passed ? 'Tabriklaymiz, oʼtdingiz!' : 'Oʼtish baliga yetmadi'}
          </div>

          {/* Circular 100-point Progress */}
          <div className="relative mx-auto w-28 h-28 flex items-center justify-center my-2">
            <svg className="w-28 h-28 -rotate-90" viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r="44"
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="8"
                fill="none"
              />
              <circle
                cx="50"
                cy="50"
                r="44"
                stroke="#ffffff"
                strokeWidth="8"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                className="transition-all duration-700"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-extrabold">{score100}</span>
              <span className="text-[10px] font-semibold uppercase opacity-85">
                / 100 ball
              </span>
            </div>
          </div>

          <h2 className="text-lg font-bold mt-2">{quiz.title}</h2>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 backdrop-blur px-3.5 py-1 text-xs font-semibold">
              <Trophy className="w-3.5 h-3.5 text-amber-300" />
              {result.score} / {result.total_questions} toʼgʼri
            </span>
            <span className="inline-flex items-center rounded-full bg-white/15 backdrop-blur px-3.5 py-1 text-xs font-semibold">
              Oʼtish bali: {passingScore} ball
            </span>
          </div>
        </div>

        {/* Toggle detailed breakdown */}
        <button
          onClick={() => setShowDetails((prev) => !prev)}
          className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-indigo-500/30 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 py-3 text-sm font-bold hover:bg-indigo-500/15 transition cursor-pointer"
        >
          {showDetails ? (
            <>
              <EyeOff className="w-4 h-4" /> Batafsil koʼrishni yopish
            </>
          ) : (
            <>
              <Eye className="w-4 h-4" /> Natijani batafsil koʼrish
            </>
          )}
        </button>

        {showDetails && (
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider px-1">
              Savollar va javoblar tahlili
            </h3>
            {questions.map((q, idx) => {
              const ans = result.answers.find((a) => a.question_id === q.id);
              const isCorrect = ans?.is_correct;
              return (
                <div
                  key={q.id}
                  className={`rounded-2xl border p-4 space-y-2 transition ${
                    isCorrect
                      ? 'border-emerald-500/30 bg-emerald-500/5 dark:bg-emerald-950/20'
                      : 'border-rose-500/30 bg-rose-500/5 dark:bg-rose-950/20'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-sm font-semibold leading-snug">
                      {idx + 1}. {q.question_text}
                    </span>
                    {isCorrect ? (
                      <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                    ) : (
                      <XCircle className="w-5 h-5 text-rose-500 shrink-0" />
                    )}
                  </div>
                  <div className="text-xs space-y-1 pt-1">
                    {ans && ans.selected_index >= 0 ? (
                      <p
                        className={
                          isCorrect
                            ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                            : 'text-rose-600 dark:text-rose-400 font-semibold'
                        }
                      >
                        Sizning javobingiz:{' '}
                        {q.options[ans.selected_index] ?? '—'}
                      </p>
                    ) : (
                      <p className="text-slate-400">Javob belgilanmagan</p>
                    )}
                    {!isCorrect && ans?.correct_index !== undefined && (
                      <p className="text-blue-600 dark:text-blue-400 font-semibold">
                        Toʼgʼri javob: {q.options[ans.correct_index]}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <button
          onClick={onExit}
          className="w-full rounded-2xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 py-3.5 font-bold text-sm shadow-lg hover:opacity-95 active:scale-[0.99] transition cursor-pointer"
        >
          Testlar roʼyxatiga qaytish
        </button>
      </div>
    );
  }

  // Active Question Screen
  const currentQ = questions[currentIndex];
  const currentCheck = checkedMap[currentQ.id];
  const answeredCount = Object.keys(answers).length;
  const allAnswered = answeredCount === questions.length;
  const progress = Math.round((answeredCount / questions.length) * 100);

  const qTextClass =
    fontSize === 'sm'
      ? 'text-sm'
      : fontSize === 'lg'
      ? 'text-lg'
      : 'text-base';
  const optTextClass =
    fontSize === 'sm'
      ? 'text-xs'
      : fontSize === 'lg'
      ? 'text-base'
      : 'text-sm';

  return (
    <div className="p-3 sm:p-4 space-y-3.5 pb-24 relative overflow-x-hidden w-full max-w-full">
      {/* Floating Toast */}
      {toast && (
        <div
          className={`fixed top-4 left-1/2 -translate-x-1/2 z-50 rounded-2xl px-4 py-2.5 text-xs font-bold text-white shadow-xl transition-all max-w-[90vw] text-center ${
            toast.ok ? 'bg-emerald-600' : 'bg-rose-600'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Top Bar */}
      <div className="flex items-center justify-between gap-2 min-w-0">
        <button
          onClick={onExit}
          className="inline-flex items-center gap-1 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Chiqish
        </button>

        <div className="flex items-center gap-1.5 min-w-0">
          {/* Font size A- / A+ */}
          <div className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shrink-0">
            <button
              type="button"
              disabled={fontSize === 'sm'}
              onClick={() => changeFontSize(-1)}
              title="Yozuvni kichiklashtirish"
              className="px-2 py-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
            >
              A-
            </button>
            <span className="w-px h-4 bg-slate-200 dark:bg-slate-800" />
            <button
              type="button"
              disabled={fontSize === 'lg'}
              onClick={() => changeFontSize(1)}
              title="Yozuvni kattalashtirish"
              className="px-2 py-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 cursor-pointer"
            >
              A+
            </button>
          </div>

          {secondsLeft !== null && (
            <div
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs font-bold shadow-sm shrink-0 ${
                secondsLeft < 60
                  ? 'bg-rose-500 text-white animate-pulse'
                  : 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              {formatTime(secondsLeft)}
            </div>
          )}

          {onToggleTheme && (
            <button
              onClick={onToggleTheme}
              title={darkMode ? 'Kunduzgi rejim' : 'Tungi rejim'}
              className="h-8 w-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-600 dark:text-amber-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer shrink-0"
            >
              {darkMode ? (
                <Sun className="w-4 h-4" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Compact Circular Question Navigator */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800/80 p-3 space-y-2 shadow-sm">
        <div className="flex justify-between items-center gap-2 text-[11px]">
          <span className="font-semibold text-slate-700 dark:text-slate-200">
            Savol {currentIndex + 1} / {questions.length}
          </span>
          <div className="flex items-center gap-2">
            <span className="text-slate-500 font-medium">
              {answeredCount}/{questions.length} ({progress}%)
            </span>
            {questions.length > 20 && (
              <button
                type="button"
                onClick={() => setNavExpanded((v) => !v)}
                className="text-indigo-600 dark:text-indigo-400 font-bold cursor-pointer"
              >
                {navExpanded ? 'Yigʼish' : 'Barchasi'}
              </button>
            )}
          </div>
        </div>

        <div
          className={`flex flex-wrap gap-1 overflow-y-auto py-0.5 ${
            navExpanded ? 'max-h-56' : 'max-h-[60px]'
          }`}
        >
          {questions.map((q, idx) => {
            const isCurr = idx === currentIndex;
            const checked = checkedMap[q.id];

            let circleClass =
              'bg-amber-400 text-slate-950 hover:bg-amber-300'; // default unanswered (yellow)
            if (isCurr) {
              circleClass =
                'bg-white text-slate-900 ring-2 ring-indigo-600 shadow-sm';
            } else if (checked) {
              circleClass = checked.is_correct
                ? 'bg-emerald-500 text-white'
                : 'bg-rose-500 text-white';
            }

            return (
              <button
                key={q.id}
                onClick={() => setCurrentIndex(idx)}
                className={`h-6 w-6 rounded-full text-[10px] font-bold flex items-center justify-center transition cursor-pointer shrink-0 ${circleClass}`}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
      </div>

      {/* Question Card */}
      <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-md shadow-slate-200/40 dark:shadow-black/30 space-y-3.5 min-w-0">
        <h2 className={`${qTextClass} font-bold leading-relaxed break-words`}>
          {currentIndex + 1}. {currentQ.question_text}
        </h2>

        <div className="space-y-2.5">
          {(optionOrders[currentQ.id] || currentQ.options.map((_, i) => i)).map(
            (origIdx, displayIdx) => {
              const opt = currentQ.options[origIdx];
              if (opt === undefined) return null;
              const isLocked = Boolean(currentCheck);
              const isUserSelected = currentCheck?.selected_index === origIdx;
              const isActualCorrect = currentCheck?.correct_index === origIdx;

              let optionStyle =
                'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60';
              let badgeStyle =
                'bg-slate-100 dark:bg-slate-800 text-slate-500';

              if (currentCheck) {
                if (isUserSelected && currentCheck.is_correct) {
                  // User picked the right answer -> Green
                  optionStyle =
                    'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold';
                  badgeStyle = 'bg-emerald-600 text-white';
                } else if (isUserSelected && !currentCheck.is_correct) {
                  // User picked the wrong answer -> Red
                  optionStyle =
                    'border-rose-500 bg-rose-500/15 text-rose-700 dark:text-rose-300 font-semibold';
                  badgeStyle = 'bg-rose-600 text-white';
                } else if (!currentCheck.is_correct && isActualCorrect) {
                  // Actual correct answer when user was wrong -> Blue
                  optionStyle =
                    'border-blue-500 bg-blue-500/15 text-blue-700 dark:text-blue-300 font-semibold';
                  badgeStyle = 'bg-blue-600 text-white';
                } else {
                  optionStyle =
                    'border-slate-200/60 dark:border-slate-800/60 opacity-60';
                }
              }

              return (
                <button
                  key={origIdx}
                  disabled={isLocked || checkingQId === currentQ.id}
                  onClick={() => handleSelectOption(currentQ, origIdx)}
                  className={`w-full text-left rounded-2xl border p-3 sm:p-3.5 ${optTextClass} transition-all flex items-start gap-2.5 min-w-0 ${
                    isLocked ? 'cursor-default' : 'cursor-pointer active:scale-[0.99]'
                  } ${optionStyle}`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold transition mt-0.5 ${badgeStyle}`}
                  >
                    {String.fromCharCode(65 + displayIdx)}
                  </span>
                  <span className="leading-snug flex-1 min-w-0 break-words">{opt}</span>
                </button>
              );
            }
          )}
        </div>
      </div>

      {/* Navigation & Skip */}
      <div className="flex items-center gap-2">
        <button
          disabled={currentIndex === 0}
          onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
          className="inline-flex items-center justify-center gap-1 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3.5 py-3.5 text-xs font-semibold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          <ChevronLeft className="w-4 h-4" /> Oldingi
        </button>

        {!currentCheck && !allAnswered && (
          <button
            onClick={() => handleSkipOrNext(true)}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-2xl border border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 py-3.5 text-xs font-bold hover:bg-amber-500/20 transition cursor-pointer"
          >
            <SkipForward className="w-4 h-4" /> Oʼtkazib yuborish
          </button>
        )}

        {!allAnswered ? (
          <button
            onClick={() => handleSkipOrNext(false)}
            className="flex-1 inline-flex items-center justify-center gap-1 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 text-white py-3.5 text-xs font-bold shadow-md shadow-indigo-500/20 hover:opacity-95 transition cursor-pointer"
          >
            Keyingi <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            disabled={submitting}
            onClick={() => handleSubmit(false)}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white py-3.5 text-xs font-bold shadow-md shadow-emerald-500/20 hover:opacity-95 transition disabled:opacity-60 cursor-pointer"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            Testni yakunlash
          </button>
        )}
      </div>
    </div>
  );
}
