import { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { ReminderLog, ReminderLogType } from '../types';
import { formatDisplayPhone } from '../utils/birthday';

interface HistoryViewProps {
  logs: ReminderLog[];
  onDeleteLog: (id: string) => Promise<void>;
}

const TYPE_LABELS: Record<ReminderLogType, string> = {
  self_reminder: 'Lembrete próprio',
  greeting: 'Parabéns',
  monthly_summary: 'Lista mensal',
};

const CHANNEL_LABELS = {
  wa_me: 'WhatsApp (wa.me)',
  server_api: 'Envio automático',
  copy: 'Texto copiado',
  gmail: 'E-mail (Gmail)',
};

function formatTimestamp(ts: ReminderLog['createdAt']): string {
  if (!ts) return 'Agora';
  if (ts instanceof Date) {
    return ts.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  }
  if (typeof ts === 'object' && 'toDate' in ts && typeof ts.toDate === 'function') {
    return ts.toDate().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  }
  return '—';
}

export function HistoryView({ logs, onDeleteLog }: HistoryViewProps) {
  const [filter, setFilter] = useState<'all' | ReminderLogType>('all');

  const filtered = useMemo(() => {
    if (filter === 'all') return logs;
    return logs.filter((l) => l.logType === filter);
  }, [logs, filter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200/80">
          {(
            [
              { id: 'all', label: 'Todos' },
              { id: 'self_reminder', label: 'Lembretes' },
              { id: 'greeting', label: 'Parabéns' },
              { id: 'monthly_summary', label: 'Listas mensais' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <span className="text-xs font-mono tabular-nums text-slate-500">
          {filtered.length} registro(s)
        </span>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Nenhum envio registrado ainda. Quando você abrir um lembrete ou mensagem de parabéns no WhatsApp, o histórico aparecerá aqui.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filtered.map((log) => (
              <div
                key={log.id}
                className="px-6 py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-slate-50/70 transition-colors"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                    <span className="font-medium text-slate-900 text-sm">{log.contactName}</span>
                    <span aria-hidden="true">·</span>
                    <span>{TYPE_LABELS[log.logType]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{CHANNEL_LABELS[log.channel]}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{formatTimestamp(log.createdAt)}</span>
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2 max-w-2xl whitespace-pre-line">
                    {log.messagePreview}
                  </p>
                  <div className="text-xs text-slate-500 font-mono tabular-nums">
                    {log.targetPhone ? formatDisplayPhone(log.targetPhone) : 'Sem número fixo'} · {log.status}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onDeleteLog(log.id)}
                  aria-label={`Remover registro de ${log.contactName}`}
                  className="p-2 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors shrink-0 self-start cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
