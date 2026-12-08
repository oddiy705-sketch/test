'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  XCircle,
  Clock,
  ChevronRight,
  ChevronLeft,
  Trophy,
  Loader2,
} from 'lucide-react';
import { apiFetch } from '@/lib/api-client';
import type { AttemptAnswer, Question, Quiz } from '@/types';

interface QuizRunnerProps {
  quizId: string;
  onExit: () => void;
}

interface QuizDetailResponse {
  quiz: Quiz;
  questions: Question[];
}

interface SubmitResponse {
  score: number;
  total_questions: number;
  answers: AttemptAnswer[];
}

export function QuizRunner({ quizId, onExit }: QuizRunnerProps) {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [result, setResult] = useState<SubmitResponse | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const data = await apiFetch<QuizDetailResponse>(`/api/quizzes/${quizId}`);
        if (!active) return;
        setQuiz(data.quiz);
        setQuestions(data.questions);
        if (data.quiz.time_limit_minutes) {
          setSecondsLeft(data.quiz.time_limit_minutes * 60);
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
    };
  }, [quizId]);

  const handleSubmit = useCallback(async () => {
    if (submitting || result) return;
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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yuborishda xatolik');
    } finally {
      setSubmitting(false);
    }
  }, [answers, quizId, result, submitting]);

  // Countdown timer
  useEffect(() => {
    if (secondsLeft === null || result) return;
    if (secondsLeft <= 0) {
      handleSubmit();
      return;
    }
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [secondsLeft, result, handleSubmit]);

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
      </div>
    );
  }

  if (error || !quiz) {
    return (
      <div className="p-4 space-y-4">
        <button
          onClick={onExit}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 dark:text-blue-400 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Orqaga
        </button>
        <div className="rounded-xl bg-red-500/10 border border-red-500/20 p-4 text-sm text-red-600 dark:text-red-400">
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
          className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 dark:text-blue-400 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Orqaga
        </button>
        <div className="rounded-xl bg-slate-100 dark:bg-slate-900 p-6 text-center text-sm text-slate-500">
          Bu testda hozircha savollar mavjud emas.
        </div>
      </div>
    );
  }

  // Result Screen
  if (result) {
    const percent = Math.round(
      (result.score / Math.max(result.total_questions, 1)) * 100
    );

    return (
      <div className="p-4 space-y-4 pb-20">
        <div className="rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 p-6 text-white text-center shadow-lg">
          <Trophy className="w-12 h-12 mx-auto mb-3 text-amber-300" />
          <h2 className="text-xl font-bold">{quiz.title}</h2>
          <p className="text-blue-100 text-sm mt-1">Test yakunlandi!</p>
          <div className="mt-4 text-4xl font-extrabold">
            {result.score} / {result.total_questions}
          </div>
          <div className="mt-1 text-sm font-medium text-blue-100">
            Natija: {percent}%
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-500 uppercase tracking-wider px-1">
            Javoblar tahlili
          </h3>
          {questions.map((q, idx) => {
            const ans = result.answers.find((a) => a.question_id === q.id);
            const isCorrect = ans?.is_correct;
            return (
              <div
                key={q.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-medium">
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
                        isCorrect ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                      }
                    >
                      Sizning javobingiz: {q.options[ans.selected_index] ?? '—'}
                    </p>
                  ) : (
                    <p className="text-slate-400">Javob belgilanmagan</p>
                  )}
                  {!isCorrect && ans?.correct_index !== undefined && (
                    <p className="text-emerald-600 dark:text-emerald-400 font-medium">
                      Toʼgʼri javob: {q.options[ans.correct_index]}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <button
          onClick={onExit}
          className="w-full rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 py-3 font-semibold text-sm hover:opacity-90 transition cursor-pointer"
        >
          Testlar roʼyxatiga qaytish
        </button>
      </div>
    );
  }

  // Active Question Screen
  const currentQ = questions[currentIndex];
  const answeredCount = Object.keys(answers).length;
  const progress = Math.round(((currentIndex + 1) / questions.length) * 100);

  return (
    <div className="p-4 space-y-4 pb-24">
      <div className="flex items-center justify-between">
        <button
          onClick={onExit}
          className="inline-flex items-center gap-1 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Chiqish
        </button>

        {secondsLeft !== null && (
          <div
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              secondsLeft < 60
                ? 'bg-red-500/15 text-red-600 dark:text-red-400'
                : 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            {formatTime(secondsLeft)}
          </div>
        )}
      </div>

      {/* Progress */}
      <div className="space-y-1.5">
        <div className="flex justify-between text-xs text-slate-500">
          <span>
            Savol {currentIndex + 1} / {questions.length}
          </span>
          <span>Belgilangan: {answeredCount}</span>
        </div>
        <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div
            className="h-full bg-blue-600 transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Question Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-4">
        <h2 className="text-base font-semibold leading-snug">
          {currentIndex + 1}. {currentQ.question_text}
        </h2>

        <div className="space-y-2.5">
          {currentQ.options.map((opt, idx) => {
            const isSelected = answers[currentQ.id] === idx;
            return (
              <button
                key={idx}
                onClick={() =>
                  setAnswers((prev) => ({ ...prev, [currentQ.id]: idx }))
                }
                className={`w-full text-left rounded-xl border p-3.5 text-sm transition flex items-center gap-3 cursor-pointer ${
                  isSelected
                    ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-medium'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold border ${
                    isSelected
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'border-slate-300 dark:border-slate-700 text-slate-500'
                  }`}
                >
                  {String.fromCharCode(65 + idx)}
                </span>
                <span>{opt}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Navigation */}
      <div className="flex items-center gap-3">
        <button
          disabled={currentIndex === 0}
          onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
          className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-3 text-sm font-medium disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
        >
          <ChevronLeft className="w-4 h-4" /> Oldingi
        </button>

        {currentIndex < questions.length - 1 ? (
          <button
            onClick={() =>
              setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))
            }
            className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-blue-600 text-white py-3 text-sm font-semibold hover:bg-blue-700 transition cursor-pointer"
          >
            Keyingi <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            disabled={submitting}
            onClick={handleSubmit}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 text-white py-3 text-sm font-semibold hover:bg-emerald-700 transition disabled:opacity-60 cursor-pointer"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            Testni yakunlash
          </button>
        )}
      </div>
    </div>
  );
}
