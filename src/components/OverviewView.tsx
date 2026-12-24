import { AlertCircle, ArrowRight, Bell, CalendarDays, Mail, MessageCircle, Upload } from 'lucide-react';
import type { ContactRecord, ReminderLog, ReminderSettings } from '../types';
import {
  buildDigestReminderMessage,
  formatBirthdayDate,
  formatCountdownLabel,
  formatDisplayPhone,
  getDataWarnings,
  getDaysUntilBirthday,
  getMonthName,
  renderContactMessage,
} from '../utils/birthday';
import { buildBirthdayEmailBody } from '../utils/gmail';
import type { WhatsappPayload } from './WhatsappPreviewModal';
import type { EmailConfirmPayload } from './EmailConfirmModal';

interface OverviewViewProps {
  contacts: ContactRecord[];
  settings: ReminderSettings;
  logs: ReminderLog[];
  loading: boolean;
  defaultEmail: string;
  onOpenWhatsapp: (payload: WhatsappPayload) => void;
  onOpenEmail: (payload: EmailConfirmPayload) => void;
  onEditContact: (contact: ContactRecord) => void;
  onGoToSheet: (filterReviewOnly?: boolean) => void;
  onGoToReminders: () => void;
  onLoadPdfSeed: () => Promise<void>;
  seeding: boolean;
}

export function OverviewView({
  contacts,
  settings,
  logs,
  loading,
  defaultEmail,
  onOpenWhatsapp,
  onOpenEmail,
  onEditContact,
  onGoToSheet,
  onGoToReminders,
  onLoadPdfSeed,
  seeding,
}: OverviewViewProps) {
  const now = new Date();
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();

  const withDates = contacts
    .map((c) => ({ contact: c, days: getDaysUntilBirthday(c, now) }))
    .filter((item): item is { contact: ContactRecord; days: number } => item.days !== null)
    .sort((a, b) => a.days - b.days || a.contact.name.localeCompare(b.contact.name));

  const todayBirthdays = withDates.filter((x) => x.days === 0).map((x) => x.contact);
  const next7Days = withDates.filter((x) => x.days >= 0 && x.days <= 7);
  const next30Days = withDates.filter((x) => x.days >= 0 && x.days <= 30);
  const monthBirthdays = contacts.filter((c) => c.birthMonth === currentMonth);
  const reviewNeeded = contacts.filter((c) => getDataWarnings(c).length > 0);
  const nextUpcoming = withDates[0] || null;

  const greetedThisYearIds = new Set(
    logs
      .filter((l) => l.logType === 'greeting' && l.eventYear === currentYear)
      .map((l) => l.contactId),
  );

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 bg-white rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="p-5 animate-pulse">
              <div className="h-3 w-24 bg-slate-200 rounded mb-3" />
              <div className="h-7 w-14 bg-slate-200 rounded" />
            </div>
          ))}
        </div>
        <div className="h-44 bg-white border border-slate-200 rounded-xl animate-pulse" />
        <div className="h-64 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  if (contacts.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-8 md:p-10 max-w-2xl">
        <h2 className="text-xl font-semibold text-slate-900 mb-2">
          Sua planilha ainda está vazia
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed mb-6">
          Já extraímos os dados do arquivo <span className="font-medium text-slate-900">CADASTRO E ANIVERSÁRIO - LÍDERES (Jardim Paulista Centro)</span> que você enviou. Carregue os 44 líderes únicos com um clique ou importe outro arquivo Excel/CSV na aba Planilha.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={seeding}
            onClick={onLoadPdfSeed}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            {seeding ? 'Carregando planilha...' : 'Carregar planilha do PDF (44 líderes)'}
          </button>
          <button
            type="button"
            onClick={() => onGoToSheet(false)}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Ir para Planilha
          </button>
        </div>
      </div>
    );
  }

  const handleSendSelfDigest = () => {
    const listToSend =
      todayBirthdays.length > 0
        ? todayBirthdays
        : next7Days.length > 0
          ? next7Days.map((x) => x.contact)
          : next30Days.slice(0, 8).map((x) => x.contact);

    const heading =
      todayBirthdays.length > 0
        ? 'Aniversariantes de Hoje'
        : next7Days.length > 0
          ? 'Aniversariantes dos Próximos 7 Dias'
          : 'Próximos Aniversariantes';

    onOpenWhatsapp({
      title: 'Enviar lembrete para meu WhatsApp',
      subtitle: settings.myWhatsapp
        ? `Destino: ${formatDisplayPhone(settings.myWhatsapp)}`
        : 'Configure seu número em Lembretes ou escolha o destino ao abrir o WhatsApp',
      contactId: 'digest',
      contactName: heading,
      targetPhone: settings.myWhatsapp,
      logType: 'self_reminder',
      message: buildDigestReminderMessage(listToSend, settings, heading, now),
    });
  };

  const handleSendEmailDigest = () => {
    const listToSend =
      todayBirthdays.length > 0
        ? todayBirthdays
        : next7Days.length > 0
          ? next7Days.map((x) => x.contact)
          : next30Days.slice(0, 8).map((x) => x.contact);

    const heading =
      todayBirthdays.length > 0
        ? 'Aniversariantes de Hoje'
        : next7Days.length > 0
          ? 'Aniversariantes dos Próximos 7 Dias'
          : 'Próximos Aniversariantes';

    onOpenEmail({
      title: 'Enviar lembrete por e-mail',
      to: defaultEmail,
      subject: `${heading} — ${settings.organizationTitle || 'Planilha'}`,
      body: buildBirthdayEmailBody(listToSend, settings, heading, now),
      contactId: 'email-digest',
      contactName: heading,
      logType: 'self_reminder',
    });
  };

  return (
    <div className="space-y-6">
      {/* KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Hoje</div>
          <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {todayBirthdays.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {todayBirthdays.length === 0 ? 'Nenhum aniversário hoje' : 'Pronto para felicitar'}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Próximos 7 dias</div>
          <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {next7Days.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {next7Days[0]
              ? `Próximo: ${formatCountdownLabel(next7Days[0].days)}`
              : 'Semana tranquila'}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Em {getMonthName(currentMonth)}</div>
          <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {monthBirthdays.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">Aniversariantes do mês</div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Na planilha</div>
          <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {contacts.length}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {reviewNeeded.length > 0 ? `${reviewNeeded.length} para revisar` : 'Todos completos'}
          </div>
        </div>
      </div>

      {/* Main action card */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div className="space-y-1.5 max-w-2xl">
          <div className="text-xs font-medium text-emerald-700">
            {todayBirthdays.length > 0 ? 'Aniversário hoje' : 'Próximo lembrete programado'}
          </div>
          <h2 className="text-xl font-semibold text-slate-900">
            {todayBirthdays.length > 0
              ? `${todayBirthdays.map((c) => c.name).join(', ')}`
              : nextUpcoming
                ? `${nextUpcoming.contact.name} — ${formatBirthdayDate(nextUpcoming.contact, false)}`
                : 'Sem datas cadastradas ainda'}
          </h2>
          <p className="text-sm text-slate-600">
            {todayBirthdays.length > 0
              ? `Hoje há ${todayBirthdays.length} ${todayBirthdays.length === 1 ? 'aniversariante' : 'aniversariantes'} na sua lista. Envie o lembrete para o seu WhatsApp ou mande parabéns diretamente.`
              : nextUpcoming
                ? `${formatCountdownLabel(nextUpcoming.days)} · ${nextUpcoming.contact.departments.join(', ') || 'Sem departamento'} · ${formatDisplayPhone(nextUpcoming.contact.phone)}`
                : 'Preencha as datas de nascimento na aba Planilha para ativar os lembretes.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleSendSelfDigest}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            Lembrar no meu WhatsApp
          </button>

          <button
            type="button"
            onClick={handleSendEmailDigest}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Mail className="w-4 h-4" />
            Lembrar por e-mail
          </button>

          {!settings.myWhatsapp && (
            <button
              type="button"
              onClick={onGoToReminders}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Definir meu número
            </button>
          )}
        </div>
      </section>

      {/* Two-column schedule & data review */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        <section className="lg:col-span-2 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Próximos aniversários</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {next30Days.length > 0
                  ? `${next30Days.length} nos próximos 30 dias`
                  : 'Mostrando os próximos aniversários do calendário'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onGoToSheet(false)}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Ver planilha completa
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-slate-100">
            {(next30Days.length > 0 ? next30Days : withDates.slice(0, 8)).slice(0, 8).map(({ contact, days }) => {
              const alreadyGreeted = greetedThisYearIds.has(contact.id);
              return (
                <div
                  key={contact.id}
                  className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                >
                  <div className="flex items-start gap-4 min-w-0">
                    <div className="w-14 shrink-0 font-mono text-xs tabular-nums pt-0.5">
                      <div className="font-semibold text-slate-900">{formatBirthdayDate(contact, false)}</div>
                      <div className={days === 0 ? 'text-emerald-700 font-medium' : 'text-slate-500'}>
                        {formatCountdownLabel(days)}
                      </div>
                    </div>

                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onEditContact(contact)}
                        className="text-sm font-medium text-slate-900 hover:text-emerald-800 text-left truncate block cursor-pointer"
                      >
                        {contact.name}
                      </button>
                      <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-1.5 mt-0.5">
                        <span>{contact.departments.join(', ') || 'Sem departamento'}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{formatDisplayPhone(contact.phone)}</span>
                        {alreadyGreeted && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-emerald-700 font-medium">Felicitado este ano</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenWhatsapp({
                          title: `Lembrar sobre ${contact.name}`,
                          subtitle: 'Enviar lembrete para o meu WhatsApp',
                          contactId: contact.id,
                          contactName: contact.name,
                          targetPhone: settings.myWhatsapp,
                          logType: 'self_reminder',
                          message: renderContactMessage(settings.reminderTemplate, contact, settings, now),
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <CalendarDays className="w-3.5 h-3.5" />
                      Me lembrar
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenWhatsapp({
                          title: `Parabéns para ${contact.name}`,
                          subtitle: contact.phone
                            ? `WhatsApp: ${formatDisplayPhone(contact.phone)}`
                            : 'Telefone não informado',
                          contactId: contact.id,
                          contactName: contact.name,
                          targetPhone: contact.phone,
                          logType: 'greeting',
                          message: renderContactMessage(settings.greetingTemplate, contact, settings, now),
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      Parabéns
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Data review checklist */}
        <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">Revisão da planilha</h3>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {reviewNeeded.length}
            </span>
          </div>

          {reviewNeeded.length === 0 ? (
            <div className="p-6 text-sm text-slate-600">
              Todos os contatos estão com data de nascimento e telefone preenchidos corretamente.
            </div>
          ) : (
            <>
              <div className="divide-y divide-slate-100">
                {reviewNeeded.slice(0, 6).map((contact) => {
                  const warnings = getDataWarnings(contact);
                  return (
                    <button
                      key={contact.id}
                      type="button"
                      onClick={() => onEditContact(contact)}
                      className="w-full px-5 py-3 text-left hover:bg-slate-50 transition-colors flex items-start gap-2.5 cursor-pointer"
                    >
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 truncate">
                          {contact.name}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {warnings.join(' · ')}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
              {reviewNeeded.length > 6 && (
                <div className="px-5 py-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => onGoToSheet(true)}
                    className="text-xs font-medium text-emerald-700 hover:text-emerald-800 cursor-pointer"
                  >
                    Ver todos os {reviewNeeded.length} registros para revisar
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
