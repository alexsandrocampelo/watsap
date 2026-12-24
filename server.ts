import 'dotenv/config';
import express from 'express';
import nodemailer from 'nodemailer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildUniquePdfLeaders } from './src/data/pdfLeadersSeed';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '256kb' }));

const WHATSAPP_GROUP_URL = 'https://chat.whatsapp.com/LTMRImuzORQE2BUCOqbga1';

interface ScheduledContact {
  id: string;
  name: string;
  birthDay: number;
  birthMonth: number;
  birthYear: number;
  phone: string;
  roles: string[];
  departments: string[];
}

interface UserSchedule {
  uid: string;
  myWhatsapp: string;
  recipientEmail: string;
  organizationTitle: string;
  reminderTime: string; // HH:MM
  leadDays: number[];
  reminderTemplate: string;
  greetingTemplate: string;
  defaultCountryCode: string;
  defaultAreaCode: string;
  autoDispatchEnabled: boolean;
  autoGreetContacts: boolean;
  timezone: string;
  contacts: ScheduledContact[];
  syncedAt: string;
  lastRunDate: string | null;
  lastRunStatus: 'enviado' | 'sem_aniversariantes' | 'erro' | null;
  lastRunMessage: string | null;
  lastRunCount: number;
  lastEmailStatus: 'enviado' | 'sem_aniversariantes' | 'erro' | null;
  lastEmailMessage: string | null;
  lastWebhookStatus: 'enviado' | 'sem_aniversariantes' | 'erro' | null;
  lastWebhookMessage: string | null;
}

const DEFAULT_SCHEDULE_KEY = '__default_pdf__';
const schedulesByUser = new Map<string, UserSchedule>();

function seedDefaultSchedule() {
  if (schedulesByUser.has(DEFAULT_SCHEDULE_KEY)) return;
  const contacts: ScheduledContact[] = buildUniquePdfLeaders().map((c, idx) => ({
    id: `pdf-${idx + 1}`,
    name: c.name,
    birthDay: c.birthDay,
    birthMonth: c.birthMonth,
    birthYear: c.birthYear,
    phone: c.phone,
    roles: c.roles,
    departments: c.departments,
  }));
  schedulesByUser.set(DEFAULT_SCHEDULE_KEY, {
    uid: DEFAULT_SCHEDULE_KEY,
    myWhatsapp: '+55 81 8311-6811',
    recipientEmail: 'alexsandroinformacoes@gmail.com',
    organizationTitle: 'Jardim Paulista Centro',
    reminderTime: '08:00',
    leadDays: [0, 1, 3],
    reminderTemplate:
      '🎂 *Lembrete de Aniversário*\nOlá! {saudacao_prazo} de *{nome}* ({data}).\nDepartamento: {departamento}\nFunção: {funcao}\n{linha_idade}\nTelefone: {telefone}',
    greetingTemplate:
      'Feliz aniversário, {primeiro_nome}! 🎉🎂\nDesejamos um dia abençoado, cheio de paz, saúde e alegria em Cristo. Que o Senhor continue abençoando sua vida e seu ministério em {departamento}!\nUm grande abraço da liderança — {organizacao}.',
    defaultCountryCode: '55',
    defaultAreaCode: '81',
    autoDispatchEnabled: true,
    autoGreetContacts: false,
    timezone: 'America/Recife',
    contacts,
    syncedAt: new Date().toISOString(),
    lastRunDate: null,
    lastRunStatus: null,
    lastRunMessage: null,
    lastRunCount: 0,
    lastEmailStatus: null,
    lastEmailMessage: null,
    lastWebhookStatus: null,
    lastWebhookMessage: null,
  });
}

seedDefaultSchedule();

function getActiveSchedules(): UserSchedule[] {
  const custom = [...schedulesByUser.values()].filter((s) => s.uid !== DEFAULT_SCHEDULE_KEY);
  if (custom.length > 0) return custom;
  const fallback = schedulesByUser.get(DEFAULT_SCHEDULE_KEY);
  return fallback ? [fallback] : [];
}

const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
let firebaseApiKey = '';
try {
  const raw = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8')) as { apiKey?: string };
  firebaseApiKey = raw.apiKey?.trim() || '';
} catch {
  firebaseApiKey = '';
}

function getProviderConfig() {
  const cloudToken = process.env.WHATSAPP_CLOUD_TOKEN?.trim() || '';
  const cloudPhoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() || '';
  const apiVersionRaw = process.env.WHATSAPP_API_VERSION?.trim() || 'v21.0';
  const apiVersion = /^v\d+\.\d+$/.test(apiVersionRaw) ? apiVersionRaw : 'v21.0';

  if (cloudToken && cloudPhoneId) {
    return {
      configured: true,
      provider: 'meta_cloud' as const,
      providerLabel: 'Meta WhatsApp Business Cloud API',
      supportsGreetingContacts: true,
      cloudToken,
      cloudPhoneId,
      apiVersion,
    };
  }

  const twilioSid = process.env.TWILIO_ACCOUNT_SID?.trim() || '';
  const twilioToken = process.env.TWILIO_AUTH_TOKEN?.trim() || '';
  const twilioFrom = process.env.TWILIO_WHATSAPP_FROM?.trim() || '';

  if (twilioSid && twilioToken && twilioFrom) {
    return {
      configured: true,
      provider: 'twilio' as const,
      providerLabel: 'Twilio WhatsApp API',
      supportsGreetingContacts: true,
      twilioSid,
      twilioToken,
      twilioFrom,
    };
  }

  const callmebotKey = process.env.CALLMEBOT_API_KEY?.trim() || '';
  if (callmebotKey) {
    return {
      configured: true,
      provider: 'callmebot' as const,
      providerLabel: 'CallMeBot (lembrete pessoal)',
      supportsGreetingContacts: false,
      callmebotKey,
    };
  }

  return {
    configured: false,
    provider: 'none' as const,
    providerLabel: 'Nenhum provedor configurado',
    supportsGreetingContacts: false,
  };
}

function getEmailProviderConfig() {
  const smtpUser = process.env.GMAIL_SMTP_USER?.trim() || '';
  const smtpPass = process.env.GMAIL_APP_PASSWORD?.trim() || '';
  if (smtpUser && smtpPass) {
    return {
      configured: true,
      provider: 'gmail_smtp' as const,
      providerLabel: 'Gmail SMTP (automático)',
      smtpUser,
      smtpPass,
    };
  }

  const resendKey = process.env.RESEND_API_KEY?.trim() || '';
  const emailFrom = process.env.EMAIL_FROM?.trim() || 'Aniversários <onboarding@resend.dev>';
  if (resendKey) {
    return {
      configured: true,
      provider: 'resend' as const,
      providerLabel: 'Resend API (automático)',
      resendKey,
      emailFrom,
    };
  }

  return {
    configured: false,
    provider: 'none' as const,
    providerLabel: 'Nenhum provedor de e-mail configurado',
  };
}

function isSafeWebhookUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      host.endsWith('.local') ||
      host === '::1' ||
      host.startsWith('[') ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^0\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function getGroupWebhookConfig() {
  const url = process.env.WHATSAPP_GROUP_WEBHOOK_URL?.trim() || '';
  const token = process.env.WHATSAPP_GROUP_WEBHOOK_TOKEN?.trim() || '';
  if (url && isSafeWebhookUrl(url)) {
    return { configured: true, url, token };
  }
  return { configured: false, url: '', token: '' };
}

async function sendViaGroupWebhook(
  schedule: UserSchedule,
  matches: Array<{ contact: ScheduledContact; days: number }>,
  dateKey: string,
  message: string,
): Promise<{ ok: boolean; error?: string }> {
  const cfg = getGroupWebhookConfig();
  if (!cfg.configured) {
    return { ok: false, error: 'WHATSAPP_GROUP_WEBHOOK_URL não configurada ou não usa HTTPS público.' };
  }
  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (cfg.token) headers.Authorization = `Bearer ${cfg.token}`;
    const res = await fetch(cfg.url, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        event: 'birthday_reminder',
        date: dateKey,
        organization: schedule.organizationTitle || 'Jardim Paulista Centro',
        groupUrl: WHATSAPP_GROUP_URL,
        recipientWhatsapp: schedule.myWhatsapp || '+55 81 8311-6811',
        recipientEmail: schedule.recipientEmail || 'alexsandroinformacoes@gmail.com',
        message,
        count: matches.length,
        birthdays: matches.map(({ contact, days }) => ({
          name: contact.name,
          daysUntil: days,
          day: contact.birthDay,
          month: contact.birthMonth,
          departments: contact.departments,
          phone: contact.phone,
        })),
      }),
    });
    if (!res.ok) {
      return { ok: false, error: `Webhook retornou status ${res.status}.` };
    }
    return { ok: true };
  } catch (err) {
    console.error('Erro ao enviar webhook de grupo:', err);
    return { ok: false, error: 'Falha de conexão ao acionar webhook do grupo.' };
  }
}

function sanitizeEmailHeader(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

function isValidEmail(email: string): boolean {
  const clean = email.trim();
  return clean.length >= 5 && clean.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean);
}

async function sendEmailViaConfiguredProvider(
  toEmail: string,
  subject: string,
  textBody: string,
): Promise<{ ok: boolean; provider?: string; error?: string }> {
  const cfg = getEmailProviderConfig();
  if (!cfg.configured) {
    return {
      ok: false,
      error:
        'Nenhum provedor de e-mail configurado nos Secrets do servidor (GMAIL_SMTP_USER + GMAIL_APP_PASSWORD ou RESEND_API_KEY).',
    };
  }

  const cleanTo = sanitizeEmailHeader(toEmail);
  const cleanSubject = sanitizeEmailHeader(subject);
  if (!isValidEmail(cleanTo)) {
    return { ok: false, error: 'Endereço de e-mail de destino inválido.' };
  }

  try {
    if (cfg.provider === 'gmail_smtp') {
      const transporter = nodemailer.createTransport({
        host: 'smtp.gmail.com',
        port: 465,
        secure: true,
        auth: {
          user: cfg.smtpUser,
          pass: cfg.smtpPass,
        },
      });
      await transporter.sendMail({
        from: cfg.smtpUser,
        to: cleanTo,
        subject: cleanSubject,
        text: textBody,
      });
      return { ok: true, provider: 'gmail_smtp' };
    }

    if (cfg.provider === 'resend') {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: cfg.emailFrom,
          to: [cleanTo],
          subject: cleanSubject,
          text: textBody,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        return {
          ok: false,
          error:
            typeof data?.message === 'string'
              ? data.message
              : 'Falha ao enviar e-mail pela API do Resend.',
        };
      }
      return { ok: true, provider: 'resend' };
    }
  } catch (err) {
    console.error('Erro ao enviar e-mail automático:', err);
    return { ok: false, error: 'Falha ao autenticar ou enviar pelo provedor de e-mail.' };
  }

  return { ok: false, error: 'Provedor de e-mail não suportado.' };
}

function buildDailyEmailText(
  schedule: UserSchedule,
  matches: Array<{ contact: ScheduledContact; days: number }>,
  dateKey: string,
): string {
  const headerDate = dateKey.split('-').reverse().join('/');
  const org = schedule.organizationTitle || 'Planilha';
  if (matches.length === 0) {
    return `Teste do disparo automático por e-mail (${headerDate})\n${org}\n\nNenhum aniversariante na janela configurada para hoje.`;
  }
  const lines = [`Lembrete automático de aniversários (${headerDate})`, org, ''];
  for (const { contact, days } of matches) {
    const label = days === 0 ? 'HOJE' : days === 1 ? 'Amanhã' : `Em ${days} dias`;
    const dept = contact.departments.length ? ` (${contact.departments.join(', ')})` : '';
    const phoneDigits = normalizePhoneDigits(
      contact.phone,
      schedule.defaultCountryCode,
      schedule.defaultAreaCode,
    );
    const firstName = contact.name.trim().split(/\s+/)[0] || contact.name;
    lines.push(`• ${label} (${pad2(contact.birthDay)}/${pad2(contact.birthMonth)}) — ${contact.name}${dept}`);
    if (phoneDigits) {
      const msg = encodeURIComponent(
        `Feliz aniversário, ${firstName}! Que Deus abençoe grandemente sua vida e seu ministério!`,
      );
      lines.push(`  Telefone: ${formatDisplayPhone(phoneDigits)}`);
      lines.push(`  WhatsApp: https://wa.me/${phoneDigits}?text=${msg}`);
    }
    lines.push('');
  }
  lines.push(`Abrir grupo do WhatsApp: ${WHATSAPP_GROUP_URL}`);
  return lines.join('\n').trim();
}

function normalizePhoneDigits(
  raw: string,
  defaultCountryCode = '55',
  defaultAreaCode = '81',
): string {
  let digits = raw.replace(/\D/g, '').replace(/^0+/, '');
  if (!digits) return '';
  const ddi = defaultCountryCode.replace(/\D/g, '') || '55';
  const ddd = defaultAreaCode.replace(/\D/g, '') || '81';
  if (digits.length === 8 || digits.length === 9) {
    digits = `${ddi}${ddd}${digits}`;
  } else if (digits.length === 10 || digits.length === 11) {
    digits = `${ddi}${digits}`;
  }
  return digits.slice(0, 15);
}

function formatDisplayPhone(digits: string): string {
  if (!digits) return '—';
  if (digits.length === 13 && digits.startsWith('55')) {
    return `+55 (${digits.slice(2, 4)}) ${digits.slice(4, 9)}-${digits.slice(9)}`;
  }
  if (digits.length === 12 && digits.startsWith('55')) {
    return `+55 (${digits.slice(2, 4)}) ${digits.slice(4, 8)}-${digits.slice(8)}`;
  }
  return `+${digits}`;
}

function safeTimezone(tz: unknown): string {
  const candidate = typeof tz === 'string' && tz.trim() ? tz.trim().slice(0, 64) : 'America/Recife';
  try {
    Intl.DateTimeFormat('pt-BR', { timeZone: candidate });
    return candidate;
  } catch {
    return 'America/Recife';
  }
}

function getLocalClock(timezone: string, now = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(now);
  const pick = (type: string) => parts.find((p) => p.type === type)?.value || '00';
  const year = Number(pick('year'));
  const month = Number(pick('month'));
  const day = Number(pick('day'));
  const hourRaw = pick('hour');
  const hour = hourRaw === '24' ? '00' : hourRaw;
  const minute = pick('minute');
  return {
    year,
    month,
    day,
    dateKey: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
    timeKey: `${hour}:${minute}`,
  };
}

function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function daysUntilBirthdayFromLocal(
  birthDay: number,
  birthMonth: number,
  todayYear: number,
  todayMonth: number,
  todayDay: number,
): number | null {
  if (!birthDay || !birthMonth) return null;
  const todayUtc = Date.UTC(todayYear, todayMonth - 1, todayDay);
  const dayThisYear = Math.min(birthDay, daysInMonth(todayYear, birthMonth));
  let targetUtc = Date.UTC(todayYear, birthMonth - 1, dayThisYear);
  if (targetUtc < todayUtc) {
    const dayNextYear = Math.min(birthDay, daysInMonth(todayYear + 1, birthMonth));
    targetUtc = Date.UTC(todayYear + 1, birthMonth - 1, dayNextYear);
  }
  return Math.round((targetUtc - todayUtc) / 86_400_000);
}

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

function renderGreeting(schedule: UserSchedule, contact: ScheduledContact, days: number, targetYear: number) {
  const firstName = contact.name.trim().split(/\s+/)[0] || contact.name;
  const deptText = contact.departments.length > 0 ? contact.departments.join(', ') : 'Liderança';
  const roleText = contact.roles.length > 0 ? contact.roles.join(', ') : 'Líder';
  const currentYear = new Date().getFullYear();
  const isRealYear = contact.birthYear >= 1900 && contact.birthYear < currentYear - 1;
  const age = isRealYear ? targetYear - contact.birthYear : null;
  const phoneDigits = normalizePhoneDigits(
    contact.phone,
    schedule.defaultCountryCode,
    schedule.defaultAreaCode,
  );
  const saudacaoPrazo =
    days === 0 ? 'Hoje é aniversário' : days === 1 ? 'Amanhã é aniversário' : `Daqui a ${days} dias é aniversário`;

  return schedule.greetingTemplate
    .replaceAll('{nome}', contact.name)
    .replaceAll('{primeiro_nome}', firstName)
    .replaceAll('{data}', `${pad2(contact.birthDay)}/${pad2(contact.birthMonth)}`)
    .replaceAll('{data_completa}', contact.birthYear > 0 ? `${pad2(contact.birthDay)}/${pad2(contact.birthMonth)}/${contact.birthYear}` : `${pad2(contact.birthDay)}/${pad2(contact.birthMonth)}`)
    .replaceAll('{departamento}', deptText)
    .replaceAll('{funcao}', roleText)
    .replaceAll('{telefone}', formatDisplayPhone(phoneDigits))
    .replaceAll('{idade}', age ? `${age} anos` : '')
    .replaceAll('{linha_idade}', age ? `Completa: ${age} anos` : '')
    .replaceAll('{dias}', String(days))
    .replaceAll('{saudacao_prazo}', saudacaoPrazo)
    .replaceAll('{organizacao}', schedule.organizationTitle || 'Nossa equipe')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function buildDailyDigest(
  schedule: UserSchedule,
  matches: Array<{ contact: ScheduledContact; days: number }>,
  dateKey: string,
): string {
  const headerDate = dateKey.split('-').reverse().join('/');
  const lines = matches.map(({ contact, days }) => {
    const label = days === 0 ? 'HOJE' : days === 1 ? 'Amanhã' : `Em ${days} dias`;
    const dept = contact.departments.length ? ` (${contact.departments.join(', ')})` : '';
    const phoneDigits = normalizePhoneDigits(
      contact.phone,
      schedule.defaultCountryCode,
      schedule.defaultAreaCode,
    );
    const phoneTxt = phoneDigits ? ` · ${formatDisplayPhone(phoneDigits)}` : '';
    return `• ${label} (${pad2(contact.birthDay)}/${pad2(contact.birthMonth)}) — *${contact.name}*${dept}${phoneTxt}`;
  });
  return `🎂 *Lembrete automático de aniversários (${headerDate})*\n${schedule.organizationTitle || 'Planilha'}\n\n${lines.join('\n')}\n\nGrupo: ${WHATSAPP_GROUP_URL}`;
}

async function sendViaConfiguredProvider(
  toDigits: string,
  message: string,
): Promise<{ ok: boolean; provider?: string; error?: string }> {
  const cfg = getProviderConfig();
  if (!cfg.configured) {
    return {
      ok: false,
      error:
        'Nenhum provedor configurado nos Secrets do servidor (CallMeBot, Meta Cloud API ou Twilio).',
    };
  }

  if (cfg.provider === 'meta_cloud') {
    const endpoint = `https://graph.facebook.com/${cfg.apiVersion}/${encodeURIComponent(cfg.cloudPhoneId)}/messages`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cfg.cloudToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: toDigits,
        type: 'text',
        text: { body: message },
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return {
        ok: false,
        error:
          typeof data?.error?.message === 'string'
            ? data.error.message
            : 'Falha ao enviar pela Meta WhatsApp Cloud API.',
      };
    }
    return { ok: true, provider: 'meta_cloud' };
  }

  if (cfg.provider === 'twilio') {
    const fromFormatted = cfg.twilioFrom.startsWith('whatsapp:')
      ? cfg.twilioFrom
      : `whatsapp:${cfg.twilioFrom}`;
    const endpoint = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(cfg.twilioSid)}/Messages.json`;
    const auth = Buffer.from(`${cfg.twilioSid}:${cfg.twilioToken}`).toString('base64');
    const form = new URLSearchParams({
      From: fromFormatted,
      To: `whatsapp:+${toDigits}`,
      Body: message,
    });
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return {
        ok: false,
        error:
          typeof data?.message === 'string'
            ? data.message
            : 'Falha ao enviar pela Twilio WhatsApp API.',
      };
    }
    return { ok: true, provider: 'twilio' };
  }

  if (cfg.provider === 'callmebot') {
    const phoneParam = encodeURIComponent(`+${toDigits}`);
    const textParam = encodeURIComponent(message);
    const keyParam = encodeURIComponent(cfg.callmebotKey);
    const endpoint = `https://api.callmebot.com/whatsapp.php?phone=${phoneParam}&text=${textParam}&apikey=${keyParam}`;
    const response = await fetch(endpoint, { method: 'GET' });
    const text = await response.text().catch(() => '');
    if (!response.ok || /error|invalid/i.test(text)) {
      return {
        ok: false,
        error: 'CallMeBot recusou o envio. Confirme se CALLMEBOT_API_KEY e seu número autorizado estão corretos.',
      };
    }
    return { ok: true, provider: 'callmebot' };
  }

  return { ok: false, error: 'Provedor não suportado.' };
}

async function runDispatchForSchedule(
  schedule: UserSchedule,
  options: { forceSendIfEmpty?: boolean; markAsToday?: boolean } = {},
) {
  const cfg = getProviderConfig();
  const emailCfg = getEmailProviderConfig();
  const webhookCfg = getGroupWebhookConfig();
  if (!cfg.configured && !emailCfg.configured && !webhookCfg.configured) {
    return {
      ok: false,
      sentCount: 0,
      error:
        'Nenhum provedor automático configurado nos Secrets do servidor (WhatsApp, E-mail ou Webhook de grupo).',
    };
  }

  const clock = getLocalClock(schedule.timezone);
  const leadSet = new Set(schedule.leadDays.length ? schedule.leadDays : [0]);

  const matches = schedule.contacts
    .map((contact) => ({
      contact,
      days: daysUntilBirthdayFromLocal(
        contact.birthDay,
        contact.birthMonth,
        clock.year,
        clock.month,
        clock.day,
      ),
    }))
    .filter((item): item is { contact: ScheduledContact; days: number } => item.days !== null && leadSet.has(item.days))
    .sort((a, b) => a.days - b.days || a.contact.name.localeCompare(b.contact.name));

  if (matches.length === 0 && !options.forceSendIfEmpty) {
    if (options.markAsToday) {
      schedule.lastRunDate = clock.dateKey;
      schedule.lastRunStatus = 'sem_aniversariantes';
      schedule.lastRunMessage = `Verificado em ${clock.dateKey} (${clock.timeKey}) — nenhum aniversariante na janela de aviso.`;
      schedule.lastRunCount = 0;
      if (emailCfg.configured) {
        schedule.lastEmailStatus = 'sem_aniversariantes';
        schedule.lastEmailMessage = schedule.lastRunMessage;
      }
      if (webhookCfg.configured) {
        schedule.lastWebhookStatus = 'sem_aniversariantes';
        schedule.lastWebhookMessage = schedule.lastRunMessage;
      }
    }
    return { ok: true, sentCount: 0, message: 'Nenhum aniversariante para avisar hoje.' };
  }

  let sentCount = 0;
  const errors: string[] = [];
  const digestText =
    matches.length > 0
      ? buildDailyDigest(schedule, matches, clock.dateKey)
      : `🎂 *Teste do disparo automático*\n${schedule.organizationTitle || 'Planilha'}\nNenhum aniversariante na janela configurada para hoje (${clock.dateKey.split('-').reverse().join('/')}).\n\nGrupo: ${WHATSAPP_GROUP_URL}`;

  if (cfg.configured) {
    const targetDigits = normalizePhoneDigits(
      schedule.myWhatsapp,
      schedule.defaultCountryCode,
      schedule.defaultAreaCode,
    );
    if (!targetDigits || targetDigits.length < 10) {
      const err = 'Configure seu número de WhatsApp com DDD antes de disparar.';
      errors.push(err);
      schedule.lastRunStatus = 'erro';
      schedule.lastRunMessage = err;
    } else {
      const selfRes = await sendViaConfiguredProvider(targetDigits, digestText);
      if (!selfRes.ok) {
        const msg = selfRes.error || 'Falha no envio do lembrete no WhatsApp.';
        errors.push(msg);
        schedule.lastRunStatus = 'erro';
        schedule.lastRunMessage = msg;
      } else {
        sentCount += 1;
        if (schedule.autoGreetContacts && cfg.supportsGreetingContacts) {
          const todayContacts = matches.filter((m) => m.days === 0);
          for (const { contact } of todayContacts) {
            const contactDigits = normalizePhoneDigits(
              contact.phone,
              schedule.defaultCountryCode,
              schedule.defaultAreaCode,
            );
            if (contactDigits.length >= 10) {
              const greetText = renderGreeting(schedule, contact, 0, clock.year);
              const res = await sendViaConfiguredProvider(contactDigits, greetText);
              if (res.ok) sentCount += 1;
            }
          }
        }
      }
    }
  }

  if (emailCfg.configured && isValidEmail(schedule.recipientEmail)) {
    const emailSubject =
      matches.length > 0
        ? `Aniversários (${matches.length}) — ${schedule.organizationTitle || 'Planilha'}`
        : `Teste automático — ${schedule.organizationTitle || 'Planilha'}`;
    const emailBody = buildDailyEmailText(schedule, matches, clock.dateKey);
    const emailRes = await sendEmailViaConfiguredProvider(schedule.recipientEmail, emailSubject, emailBody);
    if (emailRes.ok) {
      sentCount += 1;
      schedule.lastEmailStatus = 'enviado';
      schedule.lastEmailMessage = `E-mail enviado em ${clock.dateKey} às ${clock.timeKey} para ${schedule.recipientEmail}.`;
    } else {
      const msg = emailRes.error || 'Falha no envio do e-mail automático.';
      errors.push(msg);
      schedule.lastEmailStatus = 'erro';
      schedule.lastEmailMessage = msg;
    }
  }

  if (webhookCfg.configured) {
    const whRes = await sendViaGroupWebhook(schedule, matches, clock.dateKey, digestText);
    if (whRes.ok) {
      sentCount += 1;
      schedule.lastWebhookStatus = 'enviado';
      schedule.lastWebhookMessage = `Webhook do grupo acionado em ${clock.dateKey} às ${clock.timeKey}.`;
    } else {
      const msg = whRes.error || 'Falha ao acionar webhook do grupo.';
      errors.push(msg);
      schedule.lastWebhookStatus = 'erro';
      schedule.lastWebhookMessage = msg;
    }
  }

  if (options.markAsToday && sentCount > 0) {
    schedule.lastRunDate = clock.dateKey;
  }

  if (sentCount === 0 && errors.length > 0) {
    return { ok: false, sentCount: 0, error: errors.join(' | ') };
  }

  schedule.lastRunStatus = 'enviado';
  schedule.lastRunCount = sentCount;
  schedule.lastRunMessage = `Disparo concluído em ${clock.dateKey} às ${clock.timeKey} (${sentCount} envio(s)).`;

  return { ok: true, sentCount, message: schedule.lastRunMessage };
}

async function verifyFirebaseIdToken(idToken: string): Promise<string | null> {
  if (!firebaseApiKey || !idToken) return null;
  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      users?: Array<{ localId?: string; emailVerified?: boolean }>;
    };
    const account = data.users?.[0];
    if (!account?.localId || !account.emailVerified) return null;
    return account.localId;
  } catch {
    return null;
  }
}

async function requireAuthUid(req: express.Request, res: express.Response): Promise<string | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sessão não autenticada.' });
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const uid = await verifyFirebaseIdToken(token);
  if (!uid) {
    res.status(401).json({ error: 'Sessão inválida ou e-mail não verificado.' });
    return null;
  }
  return uid;
}

function buildStatusPayload(uid: string | null) {
  const cfg = getProviderConfig();
  const emailCfg = getEmailProviderConfig();
  const webhookCfg = getGroupWebhookConfig();
  const cronConfigured = Boolean(process.env.CRON_SECRET?.trim());
  const schedule = (uid ? schedulesByUser.get(uid) : null) || schedulesByUser.get(DEFAULT_SCHEDULE_KEY) || null;

  return {
    configured: cfg.configured,
    provider: cfg.provider,
    providerLabel: cfg.providerLabel,
    supportsGreetingContacts: cfg.supportsGreetingContacts,
    cronConfigured,
    schedulerSynced: Boolean(schedule),
    lastRunDate: schedule?.lastRunDate || null,
    lastRunStatus: schedule?.lastRunStatus || null,
    lastRunMessage: schedule?.lastRunMessage || null,
    lastRunCount: schedule?.lastRunCount || 0,
    nextScheduledLabel: schedule
      ? `${schedule.reminderTime} (${schedule.timezone})`
      : null,
    emailConfigured: emailCfg.configured,
    emailProvider: emailCfg.provider,
    emailProviderLabel: emailCfg.providerLabel,
    recipientEmail: schedule?.recipientEmail || 'alexsandroinformacoes@gmail.com',
    lastEmailStatus: schedule?.lastEmailStatus || null,
    lastEmailMessage: schedule?.lastEmailMessage || null,
    webhookConfigured: webhookCfg.configured,
    lastWebhookStatus: schedule?.lastWebhookStatus || null,
    lastWebhookMessage: schedule?.lastWebhookMessage || null,
    defaultScheduleArmed: schedulesByUser.has(DEFAULT_SCHEDULE_KEY),
  };
}

app.get('/api/whatsapp/status', async (req, res) => {
  let uid: string | null = null;
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith('Bearer ')) {
    uid = await verifyFirebaseIdToken(authHeader.slice('Bearer '.length).trim());
  }
  res.json(buildStatusPayload(uid));
});

app.post('/api/whatsapp/schedule/sync', async (req, res) => {
  const uid = await requireAuthUid(req, res);
  if (!uid) return;

  const body = req.body as Record<string, unknown>;
  const rawTime = typeof body.reminderTime === 'string' ? body.reminderTime.trim() : '08:00';
  const reminderTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(rawTime) ? rawTime : '08:00';
  const leadDaysRaw = Array.isArray(body.leadDays) ? body.leadDays : [0, 1, 3];
  const leadDays = leadDaysRaw
    .map((n) => Number(n))
    .filter((n) => Number.isInteger(n) && n >= 0 && n <= 30)
    .slice(0, 6);

  const contactsRaw = Array.isArray(body.contacts) ? body.contacts : [];
  const contacts: ScheduledContact[] = contactsRaw.slice(0, 500).map((item) => {
    const c = item as Record<string, unknown>;
    return {
      id: typeof c.id === 'string' ? c.id.slice(0, 128) : '',
      name: typeof c.name === 'string' ? c.name.trim().slice(0, 140) : '',
      birthDay: Number.isInteger(Number(c.birthDay)) ? Math.max(0, Math.min(31, Number(c.birthDay))) : 0,
      birthMonth: Number.isInteger(Number(c.birthMonth)) ? Math.max(0, Math.min(12, Number(c.birthMonth))) : 0,
      birthYear: Number.isInteger(Number(c.birthYear)) ? Math.max(0, Math.min(2100, Number(c.birthYear))) : 0,
      phone: typeof c.phone === 'string' ? c.phone.trim().slice(0, 40) : '',
      roles: Array.isArray(c.roles)
        ? c.roles.filter((r): r is string => typeof r === 'string').slice(0, 10)
        : [],
      departments: Array.isArray(c.departments)
        ? c.departments.filter((d): d is string => typeof d === 'string').slice(0, 10)
        : [],
    };
  }).filter((c) => c.name.length > 0);

  const prev = schedulesByUser.get(uid);
  const rawRecipient =
    typeof body.recipientEmail === 'string' ? sanitizeEmailHeader(body.recipientEmail) : '';
  const recipientEmail = isValidEmail(rawRecipient)
    ? rawRecipient
    : prev?.recipientEmail || 'alexsandroinformacoes@gmail.com';

  schedulesByUser.set(uid, {
    uid,
    myWhatsapp: typeof body.myWhatsapp === 'string' ? body.myWhatsapp.trim().slice(0, 40) : '',
    recipientEmail,
    organizationTitle:
      typeof body.organizationTitle === 'string'
        ? body.organizationTitle.trim().slice(0, 120)
        : 'Jardim Paulista Centro',
    reminderTime,
    leadDays: leadDays.length ? leadDays : [0],
    reminderTemplate:
      typeof body.reminderTemplate === 'string' ? body.reminderTemplate.slice(0, 1000) : '',
    greetingTemplate:
      typeof body.greetingTemplate === 'string' ? body.greetingTemplate.slice(0, 1000) : '',
    defaultCountryCode:
      typeof body.defaultCountryCode === 'string'
        ? body.defaultCountryCode.replace(/\D/g, '').slice(0, 5) || '55'
        : '55',
    defaultAreaCode:
      typeof body.defaultAreaCode === 'string'
        ? body.defaultAreaCode.replace(/\D/g, '').slice(0, 4) || '81'
        : '81',
    autoDispatchEnabled: Boolean(body.autoDispatchEnabled),
    autoGreetContacts: Boolean(body.autoGreetContacts),
    timezone: safeTimezone(body.timezone),
    contacts,
    syncedAt: new Date().toISOString(),
    lastRunDate: prev?.lastRunDate || null,
    lastRunStatus: prev?.lastRunStatus || null,
    lastRunMessage: prev?.lastRunMessage || null,
    lastRunCount: prev?.lastRunCount || 0,
    lastEmailStatus: prev?.lastEmailStatus || null,
    lastEmailMessage: prev?.lastEmailMessage || null,
    lastWebhookStatus: prev?.lastWebhookStatus || null,
    lastWebhookMessage: prev?.lastWebhookMessage || null,
  });

  res.json(buildStatusPayload(uid));
});

app.post('/api/whatsapp/dispatch-now', async (req, res) => {
  const uid = await requireAuthUid(req, res);
  if (!uid) return;

  const schedule = schedulesByUser.get(uid) || schedulesByUser.get(DEFAULT_SCHEDULE_KEY);
  if (!schedule) {
    res.status(400).json({ error: 'Salve suas preferências e sincronize a planilha antes de disparar.' });
    return;
  }

  const result = await runDispatchForSchedule(schedule, {
    forceSendIfEmpty: Boolean(req.body?.forceSendIfEmpty),
    markAsToday: false,
  });

  if (!result.ok) {
    res.status(502).json({ error: result.error, status: buildStatusPayload(uid) });
    return;
  }

  res.json({ ok: true, sentCount: result.sentCount, message: result.message, status: buildStatusPayload(uid) });
});

app.post('/api/whatsapp/cron', async (req, res) => {
  const expectedSecret = process.env.CRON_SECRET?.trim() || '';
  if (!expectedSecret) {
    res.status(503).json({ error: 'CRON_SECRET não está configurado nos Secrets do servidor.' });
    return;
  }

  const authHeader = req.headers.authorization || '';
  const provided = authHeader.startsWith('Bearer ') ? authHeader.slice('Bearer '.length).trim() : '';
  const a = Buffer.from(provided);
  const b = Buffer.from(expectedSecret);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    res.status(401).json({ error: 'Token de agendamento inválido.' });
    return;
  }

  const cfg = getProviderConfig();
  const emailCfg = getEmailProviderConfig();
  const webhookCfg = getGroupWebhookConfig();
  if (!cfg.configured && !emailCfg.configured && !webhookCfg.configured) {
    res.status(503).json({ error: 'Nenhum provedor de WhatsApp, e-mail ou webhook configurado nos Secrets.' });
    return;
  }

  const results: Array<{ uid: string; ok: boolean; sentCount: number; message?: string; error?: string }> = [];
  for (const schedule of getActiveSchedules()) {
    if (!schedule.autoDispatchEnabled) continue;
    const clock = getLocalClock(schedule.timezone);
    if (schedule.lastRunDate === clock.dateKey) continue;
    const r = await runDispatchForSchedule(schedule, { markAsToday: true });
    results.push({ uid: schedule.uid, ...r });
  }

  res.json({ ok: true, processed: results.length, results });
});

app.post('/api/whatsapp/send', async (req, res) => {
  try {
    const uid = await requireAuthUid(req, res);
    if (!uid) return;

    const body = req.body as { to?: unknown; message?: unknown };
    const rawTo = typeof body.to === 'string' ? body.to : '';
    const message = typeof body.message === 'string' ? body.message.trim() : '';

    const toDigits = normalizePhoneDigits(rawTo);
    if (toDigits.length < 10 || toDigits.length > 15) {
      res.status(400).json({ error: 'Número de WhatsApp inválido. Inclua DDI e DDD.' });
      return;
    }
    if (!message || message.length > 1500) {
      res.status(400).json({ error: 'A mensagem deve ter entre 1 e 1500 caracteres.' });
      return;
    }

    const result = await sendViaConfiguredProvider(toDigits, message);
    if (!result.ok) {
      res.status(502).json({ error: result.error });
      return;
    }

    res.json({ ok: true, provider: result.provider });
  } catch (err) {
    console.error('Erro em /api/whatsapp/send:', err);
    res.status(500).json({ error: 'Erro interno ao processar envio de WhatsApp.' });
  }
});

// Background automatic scheduler tick (every 60s while server is running)
setInterval(async () => {
  const cfg = getProviderConfig();
  const emailCfg = getEmailProviderConfig();
  const webhookCfg = getGroupWebhookConfig();
  if (!cfg.configured && !emailCfg.configured && !webhookCfg.configured) return;

  for (const schedule of getActiveSchedules()) {
    if (!schedule.autoDispatchEnabled) continue;
    const clock = getLocalClock(schedule.timezone);
    if (schedule.lastRunDate === clock.dateKey) continue;
    if (clock.timeKey === schedule.reminderTime) {
      try {
        await runDispatchForSchedule(schedule, { markAsToday: true });
      } catch (err) {
        console.error('Erro no agendador automático:', err);
        schedule.lastRunStatus = 'erro';
        schedule.lastRunMessage = 'Erro interno durante disparo automático.';
      }
    }
  }
}, 60_000);

async function startServer() {
  const port = Number(process.env.PORT) || 3000;
  const distPath = path.resolve(__dirname, 'dist');
  const isProduction = process.env.NODE_ENV === 'production' && fs.existsSync(path.join(distPath, 'index.html'));

  if (!isProduction) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Servidor rodando em http://localhost:${port}`);
  });
}

startServer();
