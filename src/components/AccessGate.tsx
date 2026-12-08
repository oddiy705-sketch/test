'use client';

import {
  ShieldAlert,
  Ban,
  Clock,
  Users,
  PauseCircle,
  RefreshCw,
  Hourglass,
  XCircle,
} from 'lucide-react';
import type { AccessStatus } from '@/types';

interface AccessGateProps {
  status: AccessStatus | 'error';
  message?: string;
  onRetry?: () => void;
}

export function AccessGate({ status, message, onRetry }: AccessGateProps) {
  const config: Record<
    AccessStatus | 'error',
    {
      title: string;
      desc: string;
      icon: React.ReactNode;
      ring: string;
      bg: string;
    }
  > = {
    ok: { title: '', desc: '', icon: null, ring: '', bg: '' },
    pending_approval: {
      title: 'Oʼqituvchi tasdigʼi kutilmoqda',
      desc: 'Sizning soʼrovingiz oʼqituvchiga yuborilgan. Ruxsat berilishi bilan Telegram bot orqali xabar keladi va testlarni ishlashingiz mumkin boʼladi.',
      icon: <Hourglass className="w-10 h-10 text-indigo-500" />,
      ring: 'ring-indigo-500/20',
      bg: 'from-indigo-500/10 via-blue-500/5 to-transparent',
    },
    rejected: {
      title: 'Soʼrov rad etilgan',
      desc: 'Oʼqituvchi tomonidan sizning testlarga kirish soʼrovingiz rad etilgan. Maʼlumot uchun oʼqituvchi bilan bogʼlaning.',
      icon: <XCircle className="w-10 h-10 text-rose-500" />,
      ring: 'ring-rose-500/20',
      bg: 'from-rose-500/10 via-red-500/5 to-transparent',
    },
    banned: {
      title: 'Hisobingiz bloklangan',
      desc: 'Administrator tomonidan sizga cheklov qoʼyilgan. Qoʼshimcha maʼlumot uchun oʼqituvchiga murojaat qiling.',
      icon: <Ban className="w-10 h-10 text-red-500" />,
      ring: 'ring-red-500/20',
      bg: 'from-red-500/10 via-rose-500/5 to-transparent',
    },
    inactive: {
      title: 'Hisobingiz nofaol holatda',
      desc: 'Sizning hisobingiz vaqtincha nofaol qilingan. Faollashtirish uchun oʼqituvchi bilan bogʼlaning.',
      icon: <PauseCircle className="w-10 h-10 text-amber-500" />,
      ring: 'ring-amber-500/20',
      bg: 'from-amber-500/10 via-orange-500/5 to-transparent',
    },
    subscription_expired: {
      title: 'Obuna muddati tugagan',
      desc: 'Testlarni ishlash uchun sizda faol obuna boʼlishi kerak. Obunani uzaytirish uchun oʼqituvchiga murojaat qiling.',
      icon: <Clock className="w-10 h-10 text-orange-500" />,
      ring: 'ring-orange-500/20',
      bg: 'from-orange-500/10 via-amber-500/5 to-transparent',
    },
    not_group_member: {
      title: 'Guruh aʼzoligi tasdiqlanmadi',
      desc: 'Ushbu Mini App faqat belgilangan Telegram guruh aʼzolari uchun ishlaydi.',
      icon: <Users className="w-10 h-10 text-blue-500" />,
      ring: 'ring-blue-500/20',
      bg: 'from-blue-500/10 via-cyan-500/5 to-transparent',
    },
    error: {
      title: 'Kirishda xatolik',
      desc: message || 'Ilovani Telegram bot orqali qayta ochib koʼring.',
      icon: <ShieldAlert className="w-10 h-10 text-rose-500" />,
      ring: 'ring-rose-500/20',
      bg: 'from-rose-500/10 via-slate-500/5 to-transparent',
    },
  };

  const current = config[status];

  return (
    <div className="flex-1 flex items-center justify-center p-5">
      <div
        className={`w-full max-w-md rounded-3xl border border-slate-200/80 dark:border-slate-800/80 bg-gradient-to-b ${current.bg} bg-white dark:bg-slate-900 p-7 text-center shadow-xl shadow-slate-200/50 dark:shadow-black/40`}
      >
        <div
          className={`mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-2xl bg-white dark:bg-slate-800 shadow-md ring-4 ${current.ring}`}
        >
          {current.icon}
        </div>
        <h2 className="text-xl font-bold tracking-tight mb-2">
          {current.title}
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed mb-6">
          {current.desc}
        </p>
        {onRetry && (
          <button
            onClick={onRetry}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-600 to-blue-600 text-white px-5 py-3 text-sm font-semibold shadow-md shadow-indigo-500/20 hover:opacity-95 active:scale-[0.99] transition cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Qayta tekshirish
          </button>
        )}
      </div>
    </div>
  );
}
