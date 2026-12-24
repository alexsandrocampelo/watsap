import { useEffect, useState } from 'react';
import { Mail, RefreshCw, Send, X } from 'lucide-react';
import type { ReminderChannel, ReminderLogType } from '../types';
import { isValidEmail, sendGmailMessage } from '../utils/gmail';

export interface EmailConfirmPayload {
  title: string;
  to: string;
  subject: string;
  body: string;
  contactId: string;
  contactName: string;
  logType: ReminderLogType;
}

interface EmailConfirmModalProps {
  payload: EmailConfirmPayload | null;
  accessToken: string | null;
  onReconnectGmail: () => Promise<string | null>;
  onClose: () => void;
  onLogSent: (entry: {
    contactId: string;
    contactName: string;
    targetPhone: string;
    logType: ReminderLogType;
    channel: ReminderChannel;
    messagePreview: string;
    status: 'enviado' | 'aberto' | 'falha';
  }) => Promise<void>;
  onNotify: (text: string, kind?: 'ok' | 'err') => void;
}

export function EmailConfirmModal({
  payload,
  accessToken,
  onReconnectGmail,
  onClose,
  onLogSent,
  onNotify,
}: EmailConfirmModalProps) {
  const [to, setTo] = useState('');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [reconnecting, setReconnecting] = useState(false);
  const [error, setError] = useState('');
  const [needsReauth, setNeedsReauth] = useState(false);

  useEffect(() => {
    if (!payload) return;
    setTo(payload.to);
    setSubject(payload.subject);
    setBody(payload.body);
    setError('');
    setNeedsReauth(!accessToken);
  }, [payload, accessToken]);

  if (!payload) return null;

  async function handleReconnect() {
    setReconnecting(true);
    setError('');
    const newToken = await onReconnectGmail();
    setReconnecting(false);
    if (newToken) {
      setNeedsReauth(false);
      onNotify('Gmail conectado com sucesso. Agora confirme o envio.', 'ok');
    } else {
      setError('Não foi possível conectar ao Gmail. Permita o pop-up e tente novamente.');
    }
  }

  async function handleConfirmSend(e: React.FormEvent) {
    e.preventDefault();
    if (!payload) return;

    if (!isValidEmail(to)) {
      setError('Informe um endereço de e-mail válido.');
      return;
    }

    let tokenToUse = accessToken;
    if (!tokenToUse) {
      setNeedsReauth(true);
      setError('Conecte sua conta do Gmail antes de enviar o e-mail.');
      return;
    }

    setSending(true);
    setError('');
    const result = await sendGmailMessage({
      accessToken: tokenToUse,
      to,
      subject,
      body,
    });
    setSending(false);

    if (result.ok) {
      await onLogSent({
        contactId: payload.contactId,
        contactName: payload.contactName,
        targetPhone: to.trim().slice(0, 40),
        logType: payload.logType,
        channel: 'gmail',
        messagePreview: `${subject}\n\n${body}`.slice(0, 1150),
        status: 'enviado',
      });
      onNotify(`E-mail enviado para ${to.trim()}.`, 'ok');
      onClose();
    } else {
      if (result.needsReauth) setNeedsReauth(true);
      setError(result.error);
      await onLogSent({
        contactId: payload.contactId,
        contactName: payload.contactName,
        targetPhone: to.trim().slice(0, 40),
        logType: payload.logType,
        channel: 'gmail',
        messagePreview: `${subject}\n\n${body}`.slice(0, 1150),
        status: 'falha',
      });
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="email-modal-title"
    >
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-lg max-h-[90vh] flex flex-col">
        <div className="flex items-start justify-between px-6 py-4 border-b border-slate-200 gap-4">
          <div className="min-w-0 flex items-center gap-2.5">
            <Mail className="w-4 h-4 text-slate-700 shrink-0" />
            <div>
              <h2 id="email-modal-title" className="text-base font-semibold text-slate-900">
                {payload.title}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Confirme os dados abaixo antes de enviar pelo seu Gmail.
              </p>
            </div>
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

        <form onSubmit={handleConfirmSend} className="px-6 py-5 space-y-4 overflow-y-auto">
          {needsReauth && (
            <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-amber-900">
                Autorize o envio pelo Gmail nesta sessão para disparar o e-mail.
              </div>
              <button
                type="button"
                disabled={reconnecting}
                onClick={handleReconnect}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {reconnecting ? 'Conectando...' : 'Reconectar Gmail'}
              </button>
            </div>
          )}

          {error && (
            <div className="px-3.5 py-2.5 text-xs text-red-800 bg-red-50 border border-red-200 rounded-lg">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="em-to" className="block text-xs font-medium text-slate-700 mb-1.5">
              Para
            </label>
            <input
              id="em-to"
              type="email"
              required
              value={to}
              onChange={(e) => setTo(e.target.value)}
              placeholder="alexsandroinformacoes@gmail.com"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            />
          </div>

          <div>
            <label htmlFor="em-subject" className="block text-xs font-medium text-slate-700 mb-1.5">
              Assunto
            </label>
            <input
              id="em-subject"
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            />
          </div>

          <div>
            <label htmlFor="em-body" className="block text-xs font-medium text-slate-700 mb-1.5">
              Mensagem
            </label>
            <textarea
              id="em-body"
              rows={8}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs leading-relaxed font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 resize-y"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={sending || needsReauth}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              {sending ? 'Enviando...' : 'Confirmar e enviar e-mail'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
