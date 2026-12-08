'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import * as XLSX from 'xlsx';
import {
  Plus,
  Trash2,
  Eye,
  EyeOff,
  Loader2,
  CheckCircle2,
  X,
  Clock,
  HelpCircle,
  Pencil,
  BookOpen,
  FileSpreadsheet,
  Share2,
  Check,
  Folder,
  FolderPlus,
} from 'lucide-react';
import { apiFetch } from '@/lib/api-client';
import type { Question, Quiz, QuizFolder } from '@/types';

interface DraftQuestion {
  question_text: string;
  options: string[];
  correct_option_index: number;
}

interface AdminQuizzesTabProps {
  onDataChange?: () => void;
  canCreateAndDelete?: boolean;
}

export function AdminQuizzesTab({
  onDataChange,
  canCreateAndDelete = false,
}: AdminQuizzesTabProps) {
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [folders, setFolders] = useState<QuizFolder[]>([]);
  const [selectedFolderFilter, setSelectedFolderFilter] = useState<string>('all');
  const [showFolderModal, setShowFolderModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [savingFolder, setSavingFolder] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [editingQuizId, setEditingQuizId] = useState<string | null>(null);
  const [loadingEdit, setLoadingEdit] = useState(false);

  // Form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [folderId, setFolderId] = useState<string>('');
  const [timeLimit, setTimeLimit] = useState('');
  const [passingScore, setPassingScore] = useState('60');
  const [isPublished, setIsPublished] = useState(true);
  const [shuffleOptions, setShuffleOptions] = useState(false);
  const [saving, setSaving] = useState(false);
  const [questions, setQuestions] = useState<DraftQuestion[]>([
    { question_text: '', options: ['', '', '', ''], correct_option_index: 0 },
  ]);

  // Excel import state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importedQuestions, setImportedQuestions] = useState<DraftQuestion[]>([]);
  const [importTitle, setImportTitle] = useState('');
  const [importDesc, setImportDesc] = useState('');
  const [importFolderId, setImportFolderId] = useState<string>('');
  const [importTimeLimit, setImportTimeLimit] = useState('');
  const [importPassingScore, setImportPassingScore] = useState('60');
  const [importPublished, setImportPublished] = useState(true);
  const [importShuffleOptions, setImportShuffleOptions] = useState(true);
  const [chunkSizeInput, setChunkSizeInput] = useState('50');
  const [importing, setImporting] = useState(false);
  const [copiedQuizId, setCopiedQuizId] = useState<string | null>(null);

  const loadQuizzes = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [qData, fData] = await Promise.all([
        apiFetch<{ quizzes: Quiz[] }>('/api/admin/quizzes'),
        apiFetch<{ folders: QuizFolder[] }>('/api/admin/folders'),
      ]);
      setQuizzes(qData.quizzes);
      setFolders(fData.folders);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xatolik');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [qData, fData] = await Promise.all([
          apiFetch<{ quizzes: Quiz[] }>('/api/admin/quizzes'),
          apiFetch<{ folders: QuizFolder[] }>('/api/admin/folders'),
        ]);
        if (active) {
          setQuizzes(qData.quizzes);
          setFolders(fData.folders);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Xatolik');
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const openCreateModal = () => {
    setEditingQuizId(null);
    setTitle('');
    setDescription('');
    setFolderId(
      selectedFolderFilter !== 'all' && selectedFolderFilter !== 'none'
        ? selectedFolderFilter
        : ''
    );
    setTimeLimit('');
    setPassingScore('60');
    setIsPublished(true);
    setShuffleOptions(false);
    setQuestions([
      { question_text: '', options: ['', '', '', ''], correct_option_index: 0 },
    ]);
    setError(null);
    setShowModal(true);
  };

  const openEditModal = async (quizId: string) => {
    setLoadingEdit(true);
    setError(null);
    try {
      const data = await apiFetch<{ quiz: Quiz; questions: Question[] }>(
        `/api/admin/quizzes/${quizId}`
      );
      setEditingQuizId(quizId);
      setTitle(data.quiz.title);
      setDescription(data.quiz.description || '');
      setFolderId(data.quiz.folder_id || '');
      setTimeLimit(
        data.quiz.time_limit_minutes ? String(data.quiz.time_limit_minutes) : ''
      );
      setPassingScore(String(data.quiz.passing_score ?? 60));
      setIsPublished(data.quiz.is_published);
      setShuffleOptions(Boolean(data.quiz.shuffle_options));
      setQuestions(
        data.questions.length > 0
          ? data.questions.map((q) => ({
              question_text: q.question_text,
              options: [
                ...q.options,
                '',
                '',
                '',
                '',
              ].slice(0, Math.max(4, q.options.length)),
              correct_option_index: q.correct_option_index ?? 0,
            }))
          : [
              {
                question_text: '',
                options: ['', '', '', ''],
                correct_option_index: 0,
              },
            ]
      );
      setShowModal(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Testni yuklashda xatolik');
    } finally {
      setLoadingEdit(false);
    }
  };

  const togglePublish = async (quiz: Quiz) => {
    try {
      const data = await apiFetch<{ quiz: Quiz }>(
        `/api/admin/quizzes/${quiz.id}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ is_published: !quiz.is_published }),
        }
      );
      setQuizzes((prev) =>
        prev.map((q) =>
          q.id === quiz.id
            ? { ...q, is_published: data.quiz.is_published }
            : q
        )
      );
      onDataChange?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yangilashda xatolik');
    }
  };

  const deleteQuiz = async (id: string) => {
    if (!confirm('Haqiqatan ham bu testni oʼchirmoqchimisiz?')) return;
    try {
      await apiFetch(`/api/admin/quizzes/${id}`, { method: 'DELETE' });
      setQuizzes((prev) => prev.filter((q) => q.id !== id));
      onDataChange?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Oʼchirishda xatolik');
    }
  };

  const addQuestion = () => {
    setQuestions((prev) => [
      ...prev,
      { question_text: '', options: ['', '', '', ''], correct_option_index: 0 },
    ]);
  };

  const removeQuestion = (idx: number) => {
    if (questions.length <= 1) return;
    setQuestions((prev) => prev.filter((_, i) => i !== idx));
  };

  const updateQuestionText = (idx: number, text: string) => {
    setQuestions((prev) =>
      prev.map((q, i) => (i === idx ? { ...q, question_text: text } : q))
    );
  };

  const updateOption = (qIdx: number, optIdx: number, val: string) => {
    setQuestions((prev) =>
      prev.map((q, i) =>
        i === qIdx
          ? {
              ...q,
              options: q.options.map((o, oi) => (oi === optIdx ? val : o)),
            }
          : q
      )
    );
  };

  const setCorrectOption = (qIdx: number, optIdx: number) => {
    setQuestions((prev) =>
      prev.map((q, i) =>
        i === qIdx ? { ...q, correct_option_index: optIdx } : q
      )
    );
  };

  const handleSaveQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanedQuestions = questions.map((q) => {
      const nonEmptyPairs = q.options
        .map((opt, origIdx) => ({ text: opt.trim(), origIdx }))
        .filter((item) => item.text.length > 0);
      const remappedCorrectIdx = nonEmptyPairs.findIndex(
        (item) => item.origIdx === q.correct_option_index
      );
      return {
        question_text: q.question_text.trim(),
        options: nonEmptyPairs.map((item) => item.text),
        correct_option_index: remappedCorrectIdx,
      };
    });

    for (let i = 0; i < cleanedQuestions.length; i++) {
      if (!cleanedQuestions[i].question_text) {
        setError(`${i + 1}-savol matnini kiriting.`);
        return;
      }
      if (cleanedQuestions[i].options.length < 2) {
        setError(`${i + 1}-savolda kamida 2 ta variant boʼlishi kerak.`);
        return;
      }
      if (cleanedQuestions[i].correct_option_index < 0) {
        setError(`${i + 1}-savolda boʼsh boʼlmagan toʼgʼri javobni tanlang.`);
        return;
      }
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        folder_id: folderId || null,
        time_limit_minutes: timeLimit ? Number(timeLimit) : null,
        passing_score: passingScore ? Number(passingScore) : 60,
        shuffle_options: shuffleOptions,
        is_published: isPublished,
        questions: cleanedQuestions,
      };

      if (editingQuizId) {
        await apiFetch(`/api/admin/quizzes/${editingQuizId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
      } else {
        await apiFetch('/api/admin/quizzes', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }

      setShowModal(false);
      await loadQuizzes();
      onDataChange?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Saqlashda xatolik');
    } finally {
      setSaving(false);
    }
  };

  const handleExcelFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);

    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const firstSheetName = wb.SheetNames[0];
      if (!firstSheetName) {
        setError('Excel faylda varaq topilmadi.');
        return;
      }
      const sheet = wb.Sheets[firstSheetName];
      const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
        header: 1,
        defval: '',
      });

      if (rows.length === 0) {
        setError('Excel fayl boʼsh.');
        return;
      }

      // Detect layout:
      // 6-col format: [№, Savol matni, A, B, C, D]
      // 5-col format: [Savol matni, A, B, C, D]
      const firstRow = rows[0].map((c) => String(c ?? '').trim().toLowerCase());
      const hasHeader =
        firstRow.some((c) => c.includes('savol')) ||
        firstRow[0] === '№' ||
        firstRow[0] === 'no' ||
        firstRow[0] === '#';

      let hasIndexCol = false;
      if (hasHeader) {
        hasIndexCol =
          firstRow[0] === '№' ||
          firstRow[0] === 'no' ||
          firstRow[0] === '#' ||
          firstRow[1]?.includes('savol');
      } else {
        // Check if col 0 is numeric index and col 1 is question text
        hasIndexCol = /^\d+$/.test(String(rows[0][0] ?? '').trim()) && rows[0].length >= 5;
      }

      const startIdx = hasHeader ? 1 : 0;
      const parsed: DraftQuestion[] = [];

      for (let i = startIdx; i < rows.length; i++) {
        const row = rows[i];
        if (!row || row.length === 0) continue;

        const qCol = hasIndexCol ? 1 : 0;
        const qText = String(row[qCol] ?? '').trim();
        const opts = [
          String(row[qCol + 1] ?? '').trim(),
          String(row[qCol + 2] ?? '').trim(),
          String(row[qCol + 3] ?? '').trim(),
          String(row[qCol + 4] ?? '').trim(),
        ].filter((o) => o.length > 0);

        if (!qText || opts.length < 2) continue;

        parsed.push({
          question_text: qText,
          options: opts,
          correct_option_index: 0, // A varianti standart to'g'ri javob
        });
      }

      if (parsed.length === 0) {
        setError(
          'Fayldan savollar topilmadi. Format: № | Savol matni | A | B | C | D'
        );
        return;
      }

      const baseName = file.name.replace(/\.(xlsx|xls|csv)$/i, '');
      setImportedQuestions(parsed);
      setImportTitle(baseName);
      setImportDesc('');
      setImportFolderId(
        selectedFolderFilter !== 'all' && selectedFolderFilter !== 'none'
          ? selectedFolderFilter
          : ''
      );
      setImportTimeLimit('');
      setImportPassingScore('60');
      setImportPublished(true);
      setImportShuffleOptions(true);
      setChunkSizeInput(String(parsed.length > 50 ? 50 : parsed.length));
      setShowImportModal(true);
    } catch {
      setError('Excel faylni oʼqishda xatolik yuz berdi.');
    }
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (importedQuestions.length === 0) return;

    const perQuiz = Math.max(
      1,
      Math.min(
        importedQuestions.length,
        Number(chunkSizeInput) || importedQuestions.length
      )
    );

    const chunks: DraftQuestion[][] = [];
    for (let i = 0; i < importedQuestions.length; i += perQuiz) {
      chunks.push(importedQuestions.slice(i, i + perQuiz));
    }

    setImporting(true);
    setError(null);
    try {
      const base = importTitle.trim() || 'Import test';
      for (let idx = 0; idx < chunks.length; idx++) {
        const chunkTitle =
          chunks.length === 1 ? base : `${base} (${idx + 1}-qism)`;
        await apiFetch('/api/admin/quizzes', {
          method: 'POST',
          body: JSON.stringify({
            title: chunkTitle,
            description: importDesc.trim(),
            folder_id: importFolderId || null,
            time_limit_minutes: importTimeLimit
              ? Number(importTimeLimit)
              : null,
            passing_score: importPassingScore
              ? Number(importPassingScore)
              : 60,
            shuffle_options: importShuffleOptions,
            is_published: importPublished,
            questions: chunks[idx],
          }),
        });
      }

      setShowImportModal(false);
      setImportedQuestions([]);
      await loadQuizzes();
      onDataChange?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import qilishda xatolik');
    } finally {
      setImporting(false);
    }
  };

  const handleShareQuiz = async (quizId: string) => {
    const botUsername = process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME;
    const shareUrl = botUsername
      ? `https://t.me/${botUsername}?start=quiz_${quizId}`
      : `${window.location.origin}?quizId=${quizId}`;

    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedQuizId(quizId);
      setTimeout(() => {
        setCopiedQuizId((curr) => (curr === quizId ? null : curr));
      }, 2000);
    } catch {
      window.prompt('Test havolasini nusxalang:', shareUrl);
    }
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    setSavingFolder(true);
    setError(null);
    try {
      await apiFetch('/api/admin/folders', {
        method: 'POST',
        body: JSON.stringify({ name: newFolderName.trim() }),
      });
      setNewFolderName('');
      setShowFolderModal(false);
      await loadQuizzes();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Papka yaratishda xatolik');
    } finally {
      setSavingFolder(false);
    }
  };

  const handleDeleteFolder = async (folderIdToDelete: string) => {
    if (!confirm('Papkani oʼchirmoqchimisiz? Ichidagi testlar oʼchmaydi, papkasiz boʼlib qoladi.')) {
      return;
    }
    try {
      await apiFetch(`/api/admin/folders/${folderIdToDelete}`, {
        method: 'DELETE',
      });
      if (selectedFolderFilter === folderIdToDelete) {
        setSelectedFolderFilter('all');
      }
      await loadQuizzes();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Papkani oʼchirishda xatolik');
    }
  };

  const filteredQuizzes = quizzes.filter((q) => {
    if (selectedFolderFilter === 'all') return true;
    if (selectedFolderFilter === 'none') return !q.folder_id;
    return q.folder_id === selectedFolderFilter;
  });

  return (
    <div className="space-y-4 pb-24">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div>
          <h2 className="text-base font-bold">Testlar boshqaruvi</h2>
          <p className="text-xs text-slate-500">
            Jami {quizzes.length} ta test
          </p>
        </div>
        {canCreateAndDelete && (
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setShowFolderModal(true)}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-indigo-500/30 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 px-3 py-2.5 text-xs font-bold hover:bg-indigo-500/20 cursor-pointer"
            >
              <FolderPlus className="w-4 h-4" /> Papka
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleExcelFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 px-3.5 py-2.5 text-xs font-bold hover:bg-emerald-500/20 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" /> Excel import
            </button>
            <button
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 text-white px-4 py-2.5 text-xs font-bold shadow-md shadow-indigo-500/20 hover:opacity-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Yangi test
            </button>
          </div>
        )}
      </div>

      {/* Folder Filter Bar */}
      {folders.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => setSelectedFolderFilter('all')}
            className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold shrink-0 transition cursor-pointer ${
              selectedFolderFilter === 'all'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            Barchasi ({quizzes.length})
          </button>
          <button
            onClick={() => setSelectedFolderFilter('none')}
            className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-semibold shrink-0 transition cursor-pointer ${
              selectedFolderFilter === 'none'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            Papkasiz
          </button>
          {folders.map((f) => (
            <div key={f.id} className="inline-flex items-center shrink-0">
              <button
                onClick={() => setSelectedFolderFilter(f.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  selectedFolderFilter === f.id
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                <Folder className="w-3.5 h-3.5" />
                {f.name}
              </button>
              {canCreateAndDelete && selectedFolderFilter === f.id && (
                <button
                  onClick={() => handleDeleteFolder(f.id)}
                  title="Papkani o'chirish"
                  className="ml-1 p-1 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="rounded-2xl bg-red-500/10 border border-red-500/20 p-3 text-xs text-red-600 dark:text-red-400">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
        </div>
      ) : filteredQuizzes.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/50 dark:bg-slate-900/50 p-10 text-center space-y-2">
          <BookOpen className="w-9 h-9 text-slate-300 dark:text-slate-600 mx-auto" />
          <p className="text-sm text-slate-500">
            Bu boʼlimda testlar topilmadi.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredQuizzes.map((q) => (
            <div
              key={q.id}
              className="rounded-3xl border border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-slate-900 p-4 space-y-3 shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-bold text-sm">{q.title}</h3>
                    {q.folder_name && (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 px-2 py-0.5 text-[10px] font-bold">
                        <Folder className="w-3 h-3" /> {q.folder_name}
                      </span>
                    )}
                  </div>
                  {q.description && (
                    <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                      {q.description}
                    </p>
                  )}
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                    q.is_published
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'bg-slate-500/15 text-slate-500'
                  }`}
                >
                  {q.is_published ? 'Faol' : 'Qoralama'}
                </span>
              </div>

              <div className="flex items-center gap-4 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1 font-medium">
                  <HelpCircle className="w-3.5 h-3.5 text-indigo-500" />
                  {q.question_count ?? 0} ta savol
                </span>
                {q.time_limit_minutes && (
                  <span className="inline-flex items-center gap-1 font-medium">
                    <Clock className="w-3.5 h-3.5 text-amber-500" />
                    {q.time_limit_minutes} daqiqa
                  </span>
                )}
                <span className="inline-flex items-center gap-1 font-medium">
                  Oʼtish bali: {q.passing_score ?? 60}
                </span>
                {q.shuffle_options && (
                  <span className="inline-flex items-center gap-1 font-medium text-indigo-600 dark:text-indigo-400">
                    🔀 Aralashtiriladi
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  onClick={() => handleShareQuiz(q.id)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                    copiedQuizId === q.id
                      ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                      : 'bg-blue-500/10 text-blue-600 dark:text-blue-400 hover:bg-blue-500/20'
                  }`}
                >
                  {copiedQuizId === q.id ? (
                    <>
                      <Check className="w-3.5 h-3.5" /> Nusxalandi!
                    </>
                  ) : (
                    <>
                      <Share2 className="w-3.5 h-3.5" /> Ulashish
                    </>
                  )}
                </button>
                <button
                  disabled={loadingEdit}
                  onClick={() => openEditModal(q.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 px-3 py-1.5 text-xs font-semibold hover:bg-indigo-500/20 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" /> Tahrirlash
                </button>
                <button
                  onClick={() => togglePublish(q)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {q.is_published ? (
                    <>
                      <EyeOff className="w-3.5 h-3.5" /> Yashirish
                    </>
                  ) : (
                    <>
                      <Eye className="w-3.5 h-3.5" /> Nashr qilish
                    </>
                  )}
                </button>
                {canCreateAndDelete && (
                  <button
                    onClick={() => deleteQuiz(q.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-500/30 text-red-600 dark:text-red-400 px-3 py-1.5 text-xs font-semibold hover:bg-red-500/10 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Oʼchirish
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create / Edit Quiz Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between sticky top-0 bg-white dark:bg-slate-900 pb-3 border-b border-slate-100 dark:border-slate-800 z-10">
              <h3 className="font-bold text-base">
                {editingQuizId ? 'Testni tahrirlash' : 'Yangi test yaratish'}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveQuiz} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Test nomi *</label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Masalan: Anatomiya 1-modul"
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold">Tavsif</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Qisqacha izoh..."
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              {folders.length > 0 && (
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Papka</label>
                  <select
                    value={folderId}
                    onChange={(e) => setFolderId(e.target.value)}
                    className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
                  >
                    <option value="">Papkasiz (hamma uchun)</option>
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>
                        📁 {f.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold">
                    Umumiy vaqt (daqiqa)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={timeLimit}
                    onChange={(e) => setTimeLimit(e.target.value)}
                    placeholder="Masalan: 30"
                    className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">
                    Oʼtish bali (0–100)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={passingScore}
                    onChange={(e) => setPassingScore(e.target.value)}
                    placeholder="60"
                    className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-4 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPublished}
                    onChange={(e) => setIsPublished(e.target.checked)}
                    className="rounded border-slate-300 w-4 h-4 accent-indigo-600"
                  />
                  Nashr qilish (faol)
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={shuffleOptions}
                    onChange={(e) => setShuffleOptions(e.target.checked)}
                    className="rounded border-slate-300 w-4 h-4 accent-indigo-600"
                  />
                  Variantlarni tasodifiy aralashtirish
                </label>
              </div>

              {/* Questions */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Savollar ({questions.length})
                  </span>
                  {canCreateAndDelete && (
                    <button
                      type="button"
                      onClick={addQuestion}
                      className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 dark:text-indigo-400 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Savol qoʼshish
                    </button>
                  )}
                </div>

                {questions.map((q, qIdx) => (
                  <div
                    key={qIdx}
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400">
                        {qIdx + 1}-savol
                      </span>
                      {questions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeQuestion(qIdx)}
                          className="text-xs font-semibold text-rose-500 hover:underline cursor-pointer"
                        >
                          Oʼchirish
                        </button>
                      )}
                    </div>

                    <input
                      required
                      value={q.question_text}
                      onChange={(e) =>
                        updateQuestionText(qIdx, e.target.value)
                      }
                      placeholder="Savol matnini yozing..."
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                    />

                    <div className="space-y-1.5">
                      <span className="text-[11px] text-slate-500">
                        Variantlar (toʼgʼri javobni belgilang):
                      </span>
                      {q.options.map((opt, optIdx) => (
                        <div key={optIdx} className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setCorrectOption(qIdx, optIdx)}
                            title="To'g'ri javob"
                            className={`p-1 rounded-full cursor-pointer transition ${
                              q.correct_option_index === optIdx
                                ? 'text-emerald-600 dark:text-emerald-400 scale-110'
                                : 'text-slate-300 dark:text-slate-600'
                            }`}
                          >
                            <CheckCircle2 className="w-5 h-5" />
                          </button>
                          <input
                            value={opt}
                            onChange={(e) =>
                              updateOption(qIdx, optIdx, e.target.value)
                            }
                            placeholder={`${String.fromCharCode(
                              65 + optIdx
                            )} variant`}
                            className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs outline-none focus:border-indigo-500"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 text-white py-3.5 text-sm font-bold shadow-md shadow-indigo-500/20 hover:opacity-95 disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingQuizId ? 'Oʼzgarishlarni saqlash' : 'Testni saqlash'}
              </button>
            </form>
          </div>
        </div>
      )}
      {/* Excel Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between sticky top-0 bg-white dark:bg-slate-900 pb-3 border-b border-slate-100 dark:border-slate-800 z-10">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
                <h3 className="font-bold text-base">Excelʼdan test import qilish</h3>
              </div>
              <button
                onClick={() => setShowImportModal(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-2xl bg-emerald-500/10 border border-emerald-500/20 p-3.5 text-xs text-emerald-700 dark:text-emerald-300 space-y-1">
              <p className="font-bold">
                Ushbu faylda jami {importedQuestions.length} ta test savollari bor.
              </p>
              <p className="opacity-85">
                Barcha savollarda <b>A varianti</b> toʼgʼri javob sifatida saqlanadi (keyin «Tahrirlash» orqali oʼzgartirishingiz mumkin).
              </p>
            </div>

            <form onSubmit={handleImportSubmit} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Test nomi *</label>
                <input
                  required
                  value={importTitle}
                  onChange={(e) => setImportTitle(e.target.value)}
                  placeholder="Masalan: Pediatriya testlari"
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              {folders.length > 0 && (
                <div className="space-y-1">
                  <label className="text-xs font-semibold">Papka</label>
                  <select
                    value={importFolderId}
                    onChange={(e) => setImportFolderId(e.target.value)}
                    className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
                  >
                    <option value="">Papkasiz (hamma uchun)</option>
                    {folders.map((f) => (
                      <option key={f.id} value={f.id}>
                        📁 {f.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-2">
                <label className="text-xs font-semibold">
                  Testlarga taqsimlash (nechta savoldan boʼlinsin?)
                </label>
                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { label: 'Barchasi', val: importedQuestions.length },
                    { label: '30 tadan', val: 30 },
                    { label: '50 tadan', val: 50 },
                    { label: '100 tadan', val: 100 },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        setChunkSizeInput(
                          String(Math.min(preset.val, importedQuestions.length))
                        )
                      }
                      className={`rounded-xl py-2 text-xs font-bold border transition cursor-pointer ${
                        Number(chunkSizeInput) ===
                        Math.min(preset.val, importedQuestions.length)
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500 shrink-0">
                    Har bir testda savollar soni:
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={importedQuestions.length}
                    value={chunkSizeInput}
                    onChange={(e) => setChunkSizeInput(e.target.value)}
                    className="w-24 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-sm font-bold outline-none focus:border-indigo-500"
                  />
                </div>

                {/* Live chunk preview */}
                {(() => {
                  const per = Math.max(
                    1,
                    Math.min(
                      importedQuestions.length,
                      Number(chunkSizeInput) || importedQuestions.length
                    )
                  );
                  const totalParts = Math.ceil(importedQuestions.length / per);
                  const lastPartCount =
                    importedQuestions.length % per || per;
                  return (
                    <p className="text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold">
                      {totalParts === 1
                        ? `1 ta test yaratiladi (${importedQuestions.length} ta savol).`
                        : `${totalParts} ta test yaratiladi: ${
                            totalParts - 1
                          } tasi ${per} tadan, oxirgisi ${lastPartCount} ta savoldan iborat.`}
                    </p>
                  );
                })()}
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold">Tavsif</label>
                <textarea
                  rows={2}
                  value={importDesc}
                  onChange={(e) => setImportDesc(e.target.value)}
                  placeholder="Ixtiyoriy izoh..."
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-semibold">
                    Umumiy vaqt (daqiqa)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={importTimeLimit}
                    onChange={(e) => setImportTimeLimit(e.target.value)}
                    placeholder="Masalan: 30"
                    className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold">
                    Oʼtish bali (0–100)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={importPassingScore}
                    onChange={(e) => setImportPassingScore(e.target.value)}
                    placeholder="60"
                    className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={importPublished}
                    onChange={(e) => setImportPublished(e.target.checked)}
                    className="rounded border-slate-300 w-4 h-4 accent-indigo-600"
                  />
                  Darhol nashr qilish (faol)
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={importShuffleOptions}
                    onChange={(e) => setImportShuffleOptions(e.target.checked)}
                    className="rounded border-slate-300 w-4 h-4 accent-indigo-600"
                  />
                  Variantlarni tasodifiy aralashtirish
                </label>
              </div>

              <button
                type="submit"
                disabled={importing}
                className="w-full rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white py-3.5 text-sm font-bold shadow-md shadow-emerald-500/20 hover:opacity-95 disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
              >
                {importing && <Loader2 className="w-4 h-4 animate-spin" />}
                Import qilish va yaratish
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Create Folder Modal */}
      {showFolderModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">Yangi papka yaratish</h3>
              <button
                onClick={() => setShowFolderModal(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateFolder} className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold">Papka nomi *</label>
                <input
                  required
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="Masalan: Pediatriya 1-guruh"
                  className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500"
                />
              </div>
              <button
                type="submit"
                disabled={savingFolder}
                className="w-full rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 text-white py-3 text-sm font-bold shadow-md shadow-indigo-500/20 hover:opacity-95 disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
              >
                {savingFolder && <Loader2 className="w-4 h-4 animate-spin" />}
                Papka yaratish
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
