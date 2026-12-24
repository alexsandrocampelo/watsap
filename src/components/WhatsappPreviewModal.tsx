import { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, Send, X } from 'lucide-react';
import type { ReminderChannel, ReminderLogType, ReminderSettings, ServerWhatsappStatus } from '../types';
import {
  buildWhatsappUrl,
  DEFAULT_WHATSAPP_GROUP_URL,
  formatDisplayPhone,
  normalizeWhatsappDigits,
} from '../utils/birthday';

export interface WhatsappPayload {
  title: string;
  subtitle: string;
  contactId: string;
  contactName: string;
  targetPhone: string;
  logType: ReminderLogType;
  message: string;
}

interface WhatsappPreviewModalProps {
  payload: WhatsappPayload | null;
  settings: ReminderSettings;
  serverStatus: ServerWhatsappStatus;
  onClose: () => void;
  onLogSent: (payload: {
    contactId: string;
    contactName: string;
    targetPhone: string;
    logType: ReminderLogType;
    channel: ReminderChannel;
    messagePreview: string;
    status: 'enviado' | 'aberto' | 'falha';
  }) => Promise<void>;
  onServerSend: (toDigits: string, message: string) => Promise<{ ok: boolean; error?: string }>;
}

export function WhatsappPreviewModal({
  payload,
  settings,
  serverStatus,
  onClose,
  onLogSent,
  onServerSend,
}: WhatsappPreviewModalProps) {
  const [message, setMessage] = useState('');
  const [phone, setPhone] = useState('');
  const [copied, setCopied] = useState(false);
  const [sendingServer, setSendingServer] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (!payload) return;
    setMessage(payload.message);
    setPhone(payload.targetPhone);
    setCopied(false);
    setFeedback(null);
  }, [payload]);

  if (!payload) return null;

  const waUrl = buildWhatsappUrl(
    phone,
    message,
    settings.defaultCountryCode,
    settings.defaultAreaCode,
  );
  const normalizedDigits = normalizeWhatsappDigits(
    phone,
    settings.defaultCountryCode,
    settings.defaultAreaCode,
  );

  async function handleCopy() {
    if (!payload) return;
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setFeedback({ kind: 'ok', text: 'Mensagem copiada para a área de transferência.' });
      await onLogSent({
        contactId: payload.contactId,
        contactName: payload.contactName,
        targetPhone: phone,
        logType: payload.logType,
        channel: 'copy',
        messagePreview: message.slice(0, 1150),
        status: 'aberto',
      });
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setFeedback({ kind: 'err', text: 'Não foi possível copiar automaticamente.' });
    }
  }

  async function handleOpenWaClick() {
    if (!payload) return;
    await onLogSent({
      contactId: payload.contactId,
      contactName: payload.contactName,
      targetPhone: phone,
      logType: payload.logType,
      channel: 'wa_me',
      messagePreview: message.slice(0, 1150),
      status: 'aberto',
    });
  }

  async function handleAutoSend() {
    if (!payload) return;
    if (!normalizedDigits || normalizedDigits.length < 10) {
      setFeedback({ kind: 'err', text: 'Informe um número de WhatsApp válido com DDD.' });
      return;
    }
    setSendingServer(true);
    setFeedback(null);
    const result = await onServerSend(normalizedDigits, message);
    setSendingServer(false);
    if (result.ok) {
      setFeedback({ kind: 'ok', text: 'Mensagem enviada pelo servidor com sucesso.' });
      await onLogSent({
        contactId: payload.contactId,
        contactName: payload.contactName,
        targetPhone: phone,
        logType: payload.logType,
        channel: 'server_api',
        messagePreview: message.slice(0, 1150),
        status: 'enviado',
      });
    } else {
      setFeedback({ kind: 'err', text: result.error || 'Não foi possível enviar pelo servidor.' });
      await onLogSent({
        contactId: payload.contactId,
        contactName: payload.contactName,
        targetPhone: phone,
        logType: payload.logType,
        channel: 'server_api',
        messagePreview: message.slice(0, 1150),
        status: 'falha',
      });
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wa-modal-title"
    >
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-lg max-h-[90vh] flex flex-col">
        <div className="flex items-start justify-between px-6 py-4 border-b border-slate-200 gap-4">
          <div className="min-w-0">
            <h2 id="wa-modal-title" className="text-base font-semibold text-slate-900 truncate">
              {payload.title}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 truncate">{payload.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer shrink-0"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4 overflow-y-auto">
          <div>
            <label htmlFor="wa-phone" className="block text-xs font-medium text-slate-700 mb-1.5">
              Número de destino (WhatsApp)
            </label>
            <input
              id="wa-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Deixe vazio para escolher o contato ou grupo no WhatsApp"
              className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            />
            <p className="text-xs text-slate-500 mt-1">
              {normalizedDigits
                ? `Formato de envio: ${formatDisplayPhone(normalizedDigits)}`
                : 'Sem número definido — o WhatsApp abrirá para você escolher o contato ou grupo.'}
            </p>
          </div>

          <div>
            <label htmlFor="wa-message" className="block text-xs font-medium text-slate-700 mb-1.5">
              Texto da mensagem (editável)
            </label>
            <textarea
              id="wa-message"
              rows={7}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm leading-relaxed bg-emerald-50/40 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 resize-y"
            />
          </div>

          {feedback && (
            <div
              className={`px-3.5 py-2.5 text-xs rounded-lg border ${
                feedback.kind === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-800'
              }`}
            >
              {feedback.text}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-700" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copiado' : 'Copiar texto'}
            </button>

            {serverStatus.configured && (
              <button
                type="button"
                onClick={handleAutoSend}
                disabled={sendingServer}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                {sendingServer ? 'Enviando...' : 'Enviar automático'}
              </button>
            )}

            <a
              href={DEFAULT_WHATSAPP_GROUP_URL}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-4 h-4" />
              Copiar e abrir grupo
            </a>

            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={handleOpenWaClick}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-4 h-4" />
              Abrir no WhatsApp
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
