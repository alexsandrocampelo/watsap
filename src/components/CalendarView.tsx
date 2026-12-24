import { useMemo, useState } from 'react';
import { Bell, Mail, MessageCircle } from 'lucide-react';
import type { ContactRecord, ReminderSettings } from '../types';
import {
  buildMonthlySummaryMessage,
  formatDisplayPhone,
  getMonthName,
  MONTHS_PT,
  MONTHS_SHORT_PT,
  pad2,
  renderContactMessage,
} from '../utils/birthday';
import { buildMonthlyEmailBody } from '../utils/gmail';
import type { WhatsappPayload } from './WhatsappPreviewModal';
import type { EmailConfirmPayload } from './EmailConfirmModal';

interface CalendarViewProps {
  contacts: ContactRecord[];
  settings: ReminderSettings;
  defaultEmail: string;
  onOpenWhatsapp: (payload: WhatsappPayload) => void;
  onOpenEmail: (payload: EmailConfirmPayload) => void;
  onEditContact: (contact: ContactRecord) => void;
}

export function CalendarView({
  contacts,
  settings,
  defaultEmail,
  onOpenWhatsapp,
  onOpenEmail,
  onEditContact,
}: CalendarViewProps) {
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const [selectedMonth, setSelectedMonth] = useState<number>(currentMonth);

  const countsByMonth = useMemo(() => {
    const arr = Array<number>(12).fill(0);
    for (const c of contacts) {
      if (c.birthMonth >= 1 && c.birthMonth <= 12) arr[c.birthMonth - 1] += 1;
    }
    return arr;
  }, [contacts]);

  const monthContacts = useMemo(() => {
    return [...contacts]
      .filter((c) => c.birthMonth === selectedMonth)
      .sort((a, b) => a.birthDay - b.birthDay || a.name.localeCompare(b.name));
  }, [contacts, selectedMonth]);

  const withoutDateCount = contacts.filter((c) => !c.birthMonth || !c.birthDay).length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
        {MONTHS_PT.map((label, idx) => {
          const monthNum = idx + 1;
          const active = selectedMonth === monthNum;
          const isCurrent = monthNum === currentMonth;
          const count = countsByMonth[idx];
          return (
            <button
              key={label}
              type="button"
              onClick={() => setSelectedMonth(monthNum)}
              className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                active
                  ? 'bg-emerald-700 text-white border-emerald-700'
                  : 'bg-white text-slate-900 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`text-xs font-medium ${active ? 'text-emerald-100' : 'text-slate-500'}`}>
                  {MONTHS_SHORT_PT[idx]}
                </span>
                {isCurrent && (
                  <span className={`text-[11px] font-medium ${active ? 'text-white' : 'text-emerald-700'}`}>
                    Atual
                  </span>
                )}
              </div>
              <div className="mt-2 text-2xl font-semibold font-mono tabular-nums">{count}</div>
            </button>
          );
        })}
      </div>

      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Aniversariantes de {getMonthName(selectedMonth)}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {monthContacts.length} {monthContacts.length === 1 ? 'pessoa' : 'pessoas'}
              {withoutDateCount > 0 ? ` · ${withoutDateCount} contato(s) ainda sem data cadastrada` : ''}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={monthContacts.length === 0}
              onClick={() =>
                onOpenEmail({
                  title: `Lista de ${getMonthName(selectedMonth)} por e-mail`,
                  to: defaultEmail,
                  subject: `Aniversariantes de ${getMonthName(selectedMonth)} — ${settings.organizationTitle || 'Planilha'}`,
                  body: buildMonthlyEmailBody(selectedMonth, contacts, settings),
                  contactId: `month-email-${selectedMonth}`,
                  contactName: `Resumo ${getMonthName(selectedMonth)}`,
                  logType: 'monthly_summary',
                })
              }
              className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Mail className="w-4 h-4" />
              Enviar por e-mail
            </button>
            <button
              type="button"
              disabled={monthContacts.length === 0}
              onClick={() =>
                onOpenWhatsapp({
                  title: `Lista de ${getMonthName(selectedMonth)}`,
                  subtitle: 'Envie para o seu WhatsApp ou para o grupo dos líderes',
                  contactId: `month-${selectedMonth}`,
                  contactName: `Resumo ${getMonthName(selectedMonth)}`,
                  targetPhone: settings.myWhatsapp,
                  logType: 'monthly_summary',
                  message: buildMonthlySummaryMessage(selectedMonth, contacts, settings),
                })
              }
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Bell className="w-4 h-4" />
              Enviar lista no WhatsApp
            </button>
          </div>
        </div>

        {monthContacts.length === 0 ? (
          <div className="p-8 text-sm text-slate-500">
            Nenhum aniversariante cadastrado em {getMonthName(selectedMonth)}.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {monthContacts.map((contact) => (
              <div
                key={contact.id}
                className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
              >
                <div className="flex items-start gap-4 min-w-0">
                  <div className="w-12 shrink-0 text-sm font-mono font-semibold tabular-nums text-slate-900 pt-0.5">
                    Dia {pad2(contact.birthDay)}
                  </div>
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onEditContact(contact)}
                      className="text-sm font-medium text-slate-900 hover:text-emerald-800 text-left block truncate cursor-pointer"
                    >
                      {contact.name}
                    </button>
                    <div className="text-xs text-slate-500 mt-0.5 flex flex-wrap items-center gap-x-1.5">
                      <span>{contact.departments.join(', ') || 'Sem departamento'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{contact.roles.join(', ') || 'Líder'}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{formatDisplayPhone(contact.phone)}</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onOpenWhatsapp({
                      title: `Parabéns para ${contact.name}`,
                      subtitle: formatDisplayPhone(contact.phone),
                      contactId: contact.id,
                      contactName: contact.name,
                      targetPhone: contact.phone,
                      logType: 'greeting',
                      message: renderContactMessage(settings.greetingTemplate, contact, settings, now),
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Enviar parabéns
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
