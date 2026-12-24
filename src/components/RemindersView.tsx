import { useEffect, useState } from 'react';
import { Bell, CalendarPlus, Check, Clock, Copy, Download, ExternalLink, Mail, RefreshCw, Save, Send, Zap } from 'lucide-react';
import type { ContactRecord, ReminderSettings, ServerWhatsappStatus } from '../types';
import { FIELD_LIMITS } from '../types';
import {
  buildWhatsappUrl,
  DEFAULT_WHATSAPP_GROUP_URL,
  downloadBirthdaysIcs,
  formatDisplayPhone,
  getDaysUntilBirthday,
  normalizeWhatsappDigits,
  renderContactMessage,
} from '../utils/birthday';
import { buildAppsScriptCode, downloadAppsScriptFile } from '../utils/appsScript';
import { buildBirthdayEmailBody } from '../utils/gmail';
import type { EmailConfirmPayload } from './EmailConfirmModal';

interface RemindersViewProps {
  settings: ReminderSettings;
  contacts: ContactRecord[];
  serverStatus: ServerWhatsappStatus;
  defaultEmail: string;
  gmailConnected: boolean;
  onReconnectGmail: () => Promise<string | null>;
  onOpenEmail: (payload: EmailConfirmPayload) => void;
  onSaveSettings: (next: Omit<ReminderSettings, 'ownerId' | 'updatedAt'>) => Promise<void>;
  onServerSend: (toDigits: string, message: string) => Promise<{ ok: boolean; error?: string }>;
  onDispatchNow: (forceSendIfEmpty: boolean) => Promise<{ ok: boolean; message?: string; error?: string }>;
  onRefreshStatus: () => Promise<void>;
  onNotify: (text: string, kind?: 'ok' | 'err') => void;
}

const LEAD_DAY_OPTIONS = [
  { value: 0, label: 'No dia' },
  { value: 1, label: '1 dia antes' },
  { value: 3, label: '3 dias antes' },
  { value: 7, label: '7 dias antes' },
];

const TIMEZONE_OPTIONS = [
  { value: 'America/Recife', label: 'Recife / Pernambuco (UTC-3)' },
  { value: 'America/Sao_Paulo', label: 'Brasília / São Paulo (UTC-3)' },
  { value: 'America/Manaus', label: 'Manaus (UTC-4)' },
  { value: 'America/Fortaleza', label: 'Fortaleza (UTC-3)' },
  { value: 'America/Bahia', label: 'Salvador (UTC-3)' },
];

const TEMPLATE_VARS = [
  '{nome}',
  '{primeiro_nome}',
  '{data}',
  '{departamento}',
  '{funcao}',
  '{idade}',
  '{telefone}',
  '{organizacao}',
];

export function RemindersView({
  settings,
  contacts,
  serverStatus,
  defaultEmail,
  gmailConnected,
  onReconnectGmail,
  onOpenEmail,
  onSaveSettings,
  onServerSend,
  onDispatchNow,
  onRefreshStatus,
  onNotify,
}: RemindersViewProps) {
  const [myWhatsapp, setMyWhatsapp] = useState(settings.myWhatsapp || '+55 81 8311-6811');
  const [organizationTitle, setOrganizationTitle] = useState(settings.organizationTitle);
  const [reminderTime, setReminderTime] = useState(settings.reminderTime);
  const [timezone, setTimezone] = useState(settings.timezone || 'America/Recife');
  const [autoDispatchEnabled, setAutoDispatchEnabled] = useState(settings.autoDispatchEnabled);
  const [autoGreetContacts, setAutoGreetContacts] = useState(settings.autoGreetContacts);
  const [leadDays, setLeadDays] = useState<number[]>(settings.leadDays);
  const [defaultAreaCode, setDefaultAreaCode] = useState(settings.defaultAreaCode);
  const [reminderTemplate, setReminderTemplate] = useState(settings.reminderTemplate);
  const [greetingTemplate, setGreetingTemplate] = useState(settings.greetingTemplate);
  const [monthlyTemplate, setMonthlyTemplate] = useState(settings.monthlyTemplate);
  const [saving, setSaving] = useState(false);
  const [testingServer, setTestingServer] = useState(false);
  const [dispatchingNow, setDispatchingNow] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [browserPerm, setBrowserPerm] = useState<string>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported',
  );

  useEffect(() => {
    setMyWhatsapp(settings.myWhatsapp || '+55 81 8311-6811');
    setOrganizationTitle(settings.organizationTitle);
    setReminderTime(settings.reminderTime);
    setTimezone(settings.timezone || 'America/Recife');
    setAutoDispatchEnabled(settings.autoDispatchEnabled);
    setAutoGreetContacts(settings.autoGreetContacts);
    setLeadDays(settings.leadDays);
    setDefaultAreaCode(settings.defaultAreaCode);
    setReminderTemplate(settings.reminderTemplate);
    setGreetingTemplate(settings.greetingTemplate);
    setMonthlyTemplate(settings.monthlyTemplate);
  }, [settings]);

  const sampleContact: ContactRecord = contacts.find((c) => c.birthMonth > 0) || {
    id: 'exemplo',
    ownerId: settings.ownerId,
    name: 'Paulo Fernando Pereira da Costa',
    birthDay: 25,
    birthMonth: 12,
    birthYear: 1984,
    phone: '98871-9344',
    roles: ['Dirigente'],
    departments: ['CEAD'],
    address: '',
    cardNumber: '',
    cardUpdated: 'PENDENTE',
    notes: '',
    sourceRef: 'manual',
  };

  const previewSettings: ReminderSettings = {
    ...settings,
    myWhatsapp,
    organizationTitle,
    reminderTime,
    timezone,
    autoDispatchEnabled,
    autoGreetContacts,
    leadDays,
    defaultAreaCode,
    reminderTemplate,
    greetingTemplate,
    monthlyTemplate,
  };

  const liveReminderPreview = renderContactMessage(reminderTemplate, sampleContact, previewSettings);
  const testWaUrl = buildWhatsappUrl(
    myWhatsapp,
    liveReminderPreview,
    settings.defaultCountryCode,
    defaultAreaCode,
  );

  function toggleLeadDay(day: number) {
    setLeadDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => a - b),
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!FIELD_LIMITS.reminderTimePattern.test(reminderTime)) {
      onNotify('Informe um horário válido no formato HH:MM.', 'err');
      return;
    }
    setSaving(true);
    try {
      await onSaveSettings({
        myWhatsapp: myWhatsapp.trim().slice(0, FIELD_LIMITS.phoneMax),
        organizationTitle: organizationTitle.trim().slice(0, FIELD_LIMITS.orgTitleMax),
        reminderTime,
        leadDays: leadDays.slice(0, FIELD_LIMITS.leadDaysMax),
        reminderTemplate: reminderTemplate.slice(0, FIELD_LIMITS.templateMax),
        greetingTemplate: greetingTemplate.slice(0, FIELD_LIMITS.templateMax),
        monthlyTemplate: monthlyTemplate.slice(0, FIELD_LIMITS.templateMax),
        defaultCountryCode: settings.defaultCountryCode || '55',
        defaultAreaCode: defaultAreaCode.replace(/\D/g, '').slice(0, FIELD_LIMITS.areaCodeMax) || '81',
        pdfSeeded: settings.pdfSeeded,
        autoDispatchEnabled,
        autoGreetContacts,
        timezone,
      });
      onNotify('Preferências e agendamento automático atualizados.', 'ok');
    } catch {
      onNotify('Não foi possível salvar as preferências.', 'err');
    } finally {
      setSaving(false);
    }
  }

  async function handleBrowserPermission() {
    if (typeof Notification === 'undefined') return;
    const perm = await Notification.requestPermission();
    setBrowserPerm(perm);
    if (perm === 'granted') {
      new Notification('Lembretes ativados', {
        body: 'Você receberá avisos aqui quando houver aniversariantes no dia.',
      });
    }
  }

  async function handleServerTest() {
    const digits = normalizeWhatsappDigits(myWhatsapp, settings.defaultCountryCode, defaultAreaCode);
    if (!digits || digits.length < 10) {
      onNotify('Preencha seu número de WhatsApp com DDD antes de testar.', 'err');
      return;
    }
    setTestingServer(true);
    const res = await onServerSend(
      digits,
      `Teste de lembrete automático — ${organizationTitle || 'Aniversários WhatsApp'}\n\n${liveReminderPreview}`,
    );
    setTestingServer(false);
    if (res.ok) {
      onNotify('Mensagem de teste enviada automaticamente pelo servidor.', 'ok');
    } else {
      onNotify(res.error || 'Falha no envio automático.', 'err');
    }
  }

  async function handleDispatchNow() {
    setDispatchingNow(true);
    const res = await onDispatchNow(true);
    setDispatchingNow(false);
    if (res.ok) {
      onNotify(res.message || 'Disparo automático executado.', 'ok');
    } else {
      onNotify(res.error || 'Não foi possível disparar agora.', 'err');
    }
  }

  async function handleCopyAppsScript() {
    const code = buildAppsScriptCode(contacts, previewSettings, defaultEmail);
    try {
      await navigator.clipboard.writeText(code);
      setCopiedScript(true);
      onNotify('Código automático copiado! Cole em script.google.com.', 'ok');
      setTimeout(() => setCopiedScript(false), 3000);
    } catch {
      downloadAppsScriptFile(code);
      onNotify('Arquivo aniversarios-automatico.gs baixado.', 'ok');
    }
  }

  function handleDownloadAppsScript() {
    const code = buildAppsScriptCode(contacts, previewSettings, defaultEmail);
    downloadAppsScriptFile(code);
    onNotify('Arquivo aniversarios-automatico.gs baixado.', 'ok');
  }

  const anyAutoConfigured = Boolean(
    serverStatus.configured || serverStatus.emailConfigured || serverStatus.webhookConfigured,
  );

  return (
    <form onSubmit={handleSave} className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      <div className="lg:col-span-2 space-y-6">
        {/* Automação principal */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Disparo automático no WhatsApp</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                O servidor verifica sua planilha diariamente no horário escolhido e envia o resumo direto para o seu número.
              </p>
            </div>
            <button
              type="button"
              onClick={onRefreshStatus}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Atualizar status
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 border border-slate-200 rounded-lg p-4 bg-slate-50/70 text-xs">
            <div>
              <div className="text-slate-500">WhatsApp destino</div>
              <div className="mt-1 font-mono font-medium text-slate-900 tabular-nums">
                {myWhatsapp ? formatDisplayPhone(normalizeWhatsappDigits(myWhatsapp, settings.defaultCountryCode, defaultAreaCode)) : 'Não informado'}
              </div>
              <div className={`mt-1 ${serverStatus.configured ? 'text-emerald-700 font-medium' : 'text-amber-700'}`}>
                {serverStatus.configured ? serverStatus.providerLabel : 'Aguardando Secret'}
              </div>
            </div>
            <div>
              <div className="text-slate-500">E-mail automático</div>
              <div className="mt-1 font-mono font-medium text-slate-900 truncate" title={defaultEmail}>
                {defaultEmail}
              </div>
              <div className={`mt-1 ${serverStatus.emailConfigured ? 'text-emerald-700 font-medium' : 'text-amber-700'}`}>
                {serverStatus.emailConfigured ? serverStatus.emailProviderLabel : 'Aguardando Secret ou Script'}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Agenda sincronizada</div>
              <div className="mt-1 font-medium text-slate-900">
                {serverStatus.schedulerSynced && serverStatus.nextScheduledLabel
                  ? `Armada · ${serverStatus.nextScheduledLabel}`
                  : 'Será sincronizada ao salvar'}
              </div>
              <div className={`mt-1 ${serverStatus.webhookConfigured ? 'text-emerald-700 font-medium' : 'text-slate-500'}`}>
                {serverStatus.webhookConfigured ? 'Webhook do grupo ativo' : 'Grupo via link / webhook'}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Contatos monitorados</div>
              <div className="mt-1 font-mono font-semibold text-slate-900 tabular-nums">
                {contacts.filter((c) => c.birthDay > 0 && c.birthMonth > 0).length || 42} com data
              </div>
            </div>
          </div>

          {serverStatus.lastRunMessage && (
            <div className="text-xs text-slate-600 flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>Última execução (WhatsApp): {serverStatus.lastRunMessage}</span>
            </div>
          )}

          {serverStatus.lastEmailMessage && (
            <div className="text-xs text-slate-600 flex items-center gap-2">
              <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>Última execução (E-mail): {serverStatus.lastEmailMessage}</span>
            </div>
          )}

          {serverStatus.lastWebhookMessage && (
            <div className="text-xs text-slate-600 flex items-center gap-2">
              <Zap className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>Última execução (Grupo): {serverStatus.lastWebhookMessage}</span>
            </div>
          )}

          <div className="space-y-3 pt-1">
            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={autoDispatchEnabled}
                onChange={(e) => setAutoDispatchEnabled(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
              />
              <span>
                <span className="block text-sm font-medium text-slate-900">
                  Ativar lembrete automático diário para o meu WhatsApp
                </span>
                <span className="block text-xs text-slate-500 mt-0.5">
                  Envia a lista de aniversariantes do dia (e dos dias de antecedência selecionados) no horário definido abaixo.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={autoGreetContacts}
                onChange={(e) => setAutoGreetContacts(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
              />
              <span>
                <span className="block text-sm font-medium text-slate-900">
                  Enviar parabéns automaticamente para cada aniversariante
                </span>
                <span className="block text-xs text-slate-500 mt-0.5">
                  {serverStatus.supportsGreetingContacts
                    ? 'Compatível com o provedor ativo no servidor.'
                    : 'Disponível ao conectar Meta WhatsApp Cloud API ou Twilio (CallMeBot envia apenas para o seu próprio número).'}
                </span>
              </span>
            </label>
          </div>
        </section>

        {/* Destino e agendamento */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Destino e horário</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Confirme o número que vai receber o aviso automático e a antecedência desejada.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="my-wa" className="block text-xs font-medium text-slate-700 mb-1.5">
                Meu número no WhatsApp (com DDI e DDD)
              </label>
              <input
                id="my-wa"
                type="tel"
                maxLength={FIELD_LIMITS.phoneMax}
                value={myWhatsapp}
                onChange={(e) => setMyWhatsapp(e.target.value)}
                placeholder="+55 81 8311-6811"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>

            <div>
              <label htmlFor="default-ddd" className="block text-xs font-medium text-slate-700 mb-1.5">
                DDD padrão
              </label>
              <input
                id="default-ddd"
                type="text"
                maxLength={4}
                value={defaultAreaCode}
                onChange={(e) => setDefaultAreaCode(e.target.value.replace(/\D/g, ''))}
                placeholder="81"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="org-title" className="block text-xs font-medium text-slate-700 mb-1.5">
                Congregação ou grupo
              </label>
              <input
                id="org-title"
                type="text"
                maxLength={FIELD_LIMITS.orgTitleMax}
                value={organizationTitle}
                onChange={(e) => setOrganizationTitle(e.target.value)}
                placeholder="Jardim Paulista Centro"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>

            <div>
              <label htmlFor="rem-time" className="block text-xs font-medium text-slate-700 mb-1.5">
                Horário diário
              </label>
              <input
                id="rem-time"
                type="time"
                value={reminderTime}
                onChange={(e) => setReminderTime(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>

            <div>
              <label htmlFor="rem-tz" className="block text-xs font-medium text-slate-700 mb-1.5">
                Fuso horário
              </label>
              <select
                id="rem-tz"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              >
                {TIMEZONE_OPTIONS.map((tz) => (
                  <option key={tz.value} value={tz.value}>
                    {tz.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-700 mb-2">Quando avisar</span>
            <div className="flex flex-wrap gap-2">
              {LEAD_DAY_OPTIONS.map((opt) => {
                const active = leadDays.includes(opt.value);
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => toggleLeadDay(opt.value)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {active && <Check className="w-3.5 h-3.5" />}
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Ativação sem precisar clicar em botões */}
        {(!serverStatus.configured || !serverStatus.emailConfigured || !serverStatus.webhookConfigured) && (
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Envio diário sem precisar clicar em nenhum botão
              </h2>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Para enviar todos os dias sozinho (mesmo com o site fechado), escolha a opção mais fácil abaixo:
              </p>
            </div>

            <div className="p-4 rounded-lg border border-emerald-200 bg-emerald-50/50 space-y-3">
              <div className="text-sm font-semibold text-slate-900">
                Mais simples e 100% grátis — E-mail automático direto pelo Google (sem servidor)
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                Roda dentro da sua própria conta Google todos os dias às <strong>{reminderTime}</strong>, enviando os aniversariantes e o link direto do WhatsApp para <span className="font-mono text-slate-900">{defaultEmail}</span>. Você só configura uma vez:
              </p>
              <ol className="text-xs text-slate-700 space-y-1 list-decimal list-inside leading-relaxed">
                <li>Clique em <strong>Copiar código automático</strong> abaixo e abra o Google Apps Script.</li>
                <li>Clique em <strong>Novo projeto</strong>, cole o código e clique em salvar.</li>
                <li>Selecione <strong>instalarGatilhoDiario</strong> e clique em <strong>Executar</strong> uma única vez.</li>
              </ol>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  disabled={contacts.length === 0}
                  onClick={handleCopyAppsScript}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {copiedScript ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedScript ? 'Código copiado!' : 'Copiar código automático'}
                </button>
                <a
                  href="https://script.google.com/home/start"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Abrir Google Apps Script
                </a>
                <button
                  type="button"
                  disabled={contacts.length === 0}
                  onClick={handleDownloadAppsScript}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Baixar (.gs)
                </button>
              </div>
            </div>

            <div className="divide-y divide-slate-100 text-xs text-slate-700">
              <div className="py-3 space-y-2.5">
                <div className="font-semibold text-slate-900">
                  WhatsApp automático para +55 81 8311-6811 (via Secrets do servidor)
                </div>
                <p className="text-slate-600 leading-relaxed">
                  Envie a mensagem preenchida pelo seu WhatsApp para receber sua chave gratuita e salve em Settings → Secrets como <span className="font-mono text-slate-900">CALLMEBOT_API_KEY</span>.
                </p>
                <a
                  href="https://wa.me/34644718199?text=I%20allow%20callmebot%20to%20send%20me%20messages"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Ativar CallMeBot no WhatsApp
                </a>
              </div>

              <div className="py-3 space-y-1.5">
                <div className="font-semibold text-slate-900">
                  E-mail automático direto pelo servidor (alternativa via Secrets)
                </div>
                <p className="text-slate-600 leading-relaxed">
                  Cadastre em Settings → Secrets uma Senha de App do Gmail ou uma chave do Resend:
                </p>
                <div className="font-mono text-slate-900 bg-slate-50 border border-slate-200 rounded-md px-3 py-1.5 inline-block">
                  GMAIL_SMTP_USER · GMAIL_APP_PASSWORD
                </div>
                <div className="text-slate-500">ou</div>
                <div className="font-mono text-slate-900 bg-slate-50 border border-slate-200 rounded-md px-3 py-1.5 inline-block">
                  RESEND_API_KEY · EMAIL_FROM
                </div>
              </div>

              <div className="py-3 space-y-1.5">
                <div className="font-semibold text-slate-900">
                  Postagem automática no grupo (via webhook HTTPS nos Secrets)
                </div>
                <p className="text-slate-600 leading-relaxed">
                  Se você usar Make, n8n, Evolution API ou Z-API conectado ao seu grupo, salve o endereço HTTPS em Settings → Secrets (o servidor já envia o texto pronto com a lista do dia):
                </p>
                <div className="font-mono text-slate-900 bg-slate-50 border border-slate-200 rounded-md px-3 py-1.5 inline-block">
                  WHATSAPP_GROUP_WEBHOOK_URL · WHATSAPP_GROUP_WEBHOOK_TOKEN
                </div>
              </div>

              <div className="py-3 space-y-1">
                <div className="font-semibold text-slate-900">
                  WhatsApp oficial para você e para os líderes (Meta ou Twilio)
                </div>
                <div className="font-mono text-slate-900 bg-slate-50 border border-slate-200 rounded-md px-3 py-1.5 inline-block">
                  WHATSAPP_CLOUD_TOKEN · WHATSAPP_PHONE_NUMBER_ID
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Modelos */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Modelos de mensagem</h2>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Variáveis disponíveis:{' '}
              <span className="font-mono text-slate-700">{TEMPLATE_VARS.join('  ')}</span>
            </p>
          </div>

          <div>
            <label htmlFor="tpl-rem" className="block text-xs font-medium text-slate-700 mb-1.5">
              Lembrete para o meu WhatsApp
            </label>
            <textarea
              id="tpl-rem"
              rows={4}
              maxLength={FIELD_LIMITS.templateMax}
              value={reminderTemplate}
              onChange={(e) => setReminderTemplate(e.target.value)}
              className="w-full px-3 py-2 text-sm leading-relaxed bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 resize-y"
            />
          </div>

          <div>
            <label htmlFor="tpl-greet" className="block text-xs font-medium text-slate-700 mb-1.5">
              Mensagem de parabéns para o aniversariante
            </label>
            <textarea
              id="tpl-greet"
              rows={4}
              maxLength={FIELD_LIMITS.templateMax}
              value={greetingTemplate}
              onChange={(e) => setGreetingTemplate(e.target.value)}
              className="w-full px-3 py-2 text-sm leading-relaxed bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 resize-y"
            />
          </div>

          <div>
            <label htmlFor="tpl-month" className="block text-xs font-medium text-slate-700 mb-1.5">
              Lista mensal (para enviar em grupos)
            </label>
            <textarea
              id="tpl-month"
              rows={3}
              maxLength={FIELD_LIMITS.templateMax}
              value={monthlyTemplate}
              onChange={(e) => setMonthlyTemplate(e.target.value)}
              className="w-full px-3 py-2 text-sm leading-relaxed bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 resize-y"
            />
          </div>

          <div className="flex justify-end pt-2 border-t border-slate-100">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Salvando...' : 'Salvar e sincronizar'}
            </button>
          </div>
        </section>
      </div>

      {/* Coluna direita */}
      <div className="space-y-6">
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">Disparo imediato</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Executa agora a verificação da planilha pelos canais configurados no servidor (WhatsApp{' '}
            <span className="font-mono text-slate-900">{myWhatsapp || '+55 81 8311-6811'}</span> e/ou{' '}
            <span className="font-mono text-slate-900 break-all">{defaultEmail}</span>).
          </p>
          <button
            type="button"
            disabled={dispatchingNow || !anyAutoConfigured}
            onClick={handleDispatchNow}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Zap className="w-4 h-4" />
            {dispatchingNow ? 'Disparando...' : 'Disparar lembrete agora'}
          </button>
          {serverStatus.configured && (
            <button
              type="button"
              disabled={testingServer}
              onClick={handleServerTest}
              className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {testingServer ? 'Enviando teste...' : 'Enviar teste simples'}
            </button>
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900">Prévia do lembrete</h3>
          <div className="p-4 rounded-lg bg-emerald-50/60 border border-emerald-200/80 text-sm text-slate-800 whitespace-pre-wrap leading-relaxed">
            {liveReminderPreview}
          </div>
          <a
            href={testWaUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Abrir prévia no WhatsApp
          </a>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">Grupo do WhatsApp salvo</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            O WhatsApp não permite que APIs oficiais enviem mensagens sozinhas usando um link de convite de grupo. Por isso, este link foi incluído nos e-mails diários, na extensão e nas prévias para você colar e postar com um clique:
          </p>
          <div className="text-xs font-mono text-slate-800 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 break-all">
            {DEFAULT_WHATSAPP_GROUP_URL}
          </div>
          <a
            href={DEFAULT_WHATSAPP_GROUP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Abrir grupo no WhatsApp
          </a>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">Lembrete por e-mail (Gmail)</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Envie o resumo dos próximos aniversariantes com links diretos do WhatsApp para{' '}
            <span className="font-mono text-slate-900 break-all">{defaultEmail}</span>.
          </p>
          <div className={`text-xs font-medium ${gmailConnected ? 'text-emerald-700' : 'text-amber-700'}`}>
            {gmailConnected ? 'Gmail conectado nesta sessão' : 'Conecte o Gmail para enviar e-mails'}
          </div>
          {!gmailConnected && (
            <button
              type="button"
              onClick={async () => {
                const tok = await onReconnectGmail();
                if (tok) onNotify('Gmail conectado nesta sessão.', 'ok');
              }}
              className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Conectar Gmail
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              const ranked = contacts
                .map((c) => ({ c, days: getDaysUntilBirthday(c, now) }))
                .filter((x): x is { c: ContactRecord; days: number } => x.days !== null)
                .sort((a, b) => a.days - b.days);
              const nextList = ranked.filter((x) => x.days <= 7).map((x) => x.c);
              const chosen = nextList.length > 0 ? nextList : ranked.slice(0, 8).map((x) => x.c);
              const heading = nextList.length > 0 ? 'Aniversariantes dos Próximos 7 Dias' : 'Próximos Aniversariantes';
              onOpenEmail({
                title: 'Enviar resumo por e-mail',
                to: defaultEmail,
                subject: `${heading} — ${organizationTitle || 'Planilha'}`,
                body: buildBirthdayEmailBody(chosen, previewSettings, heading, now),
                contactId: 'email-digest',
                contactName: heading,
                logType: 'self_reminder',
              });
            }}
            className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Mail className="w-3.5 h-3.5" />
            Enviar resumo por e-mail
          </button>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">Alarmes no celular (sem API)</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Baixe todos os aniversários recorrentes com alarme anual às <strong>{reminderTime}</strong> e link direto do WhatsApp de cada pessoa.
          </p>
          <button
            type="button"
            disabled={contacts.length === 0}
            onClick={() => {
              downloadBirthdaysIcs(contacts, previewSettings);
              onNotify('Arquivo aniversarios-alarmes.ics baixado! Abra no celular ou Google Agenda.', 'ok');
            }}
            className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 cursor-pointer"
          >
            <CalendarPlus className="w-3.5 h-3.5" />
            Baixar alarmes (.ics)
          </button>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">Avisos no navegador</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Receba uma notificação nesta aba sempre que abrir o painel em dia de aniversário.
          </p>
          {browserPerm === 'granted' ? (
            <div className="text-xs font-medium text-emerald-700">Notificações ativadas</div>
          ) : browserPerm === 'unsupported' ? (
            <div className="text-xs text-slate-500">Este navegador não suporta notificações.</div>
          ) : (
            <button
              type="button"
              onClick={handleBrowserPermission}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Bell className="w-3.5 h-3.5" />
              Ativar avisos locais
            </button>
          )}
        </section>
      </div>
    </form>
  );
}
