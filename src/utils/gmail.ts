import type { ContactRecord, ReminderSettings } from '../types';
import {
  DEFAULT_WHATSAPP_GROUP_URL,
  formatBirthdayDate,
  formatDisplayPhone,
  getDaysUntilBirthday,
  getMonthName,
  normalizeWhatsappDigits,
  pad2,
} from './birthday';

function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

function encodeBase64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function encodeBase64UrlUtf8(text: string): string {
  return encodeBase64Utf8(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function encodeMimeWordUtf8(text: string): string {
  return `=?UTF-8?B?${encodeBase64Utf8(sanitizeHeaderValue(text))}?=`;
}

export function isValidEmail(email: string): boolean {
  const trimmed = email.trim();
  return trimmed.length >= 5 && trimmed.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

export function buildBirthdayEmailBody(
  contacts: ContactRecord[],
  settings: ReminderSettings,
  title: string,
  now: Date = new Date(),
): string {
  const org = settings.organizationTitle || 'Jardim Paulista Centro';
  const lines: string[] = [
    `${title} — ${org}`,
    '',
  ];

  if (contacts.length === 0) {
    lines.push('Nenhum aniversariante encontrado para este período.');
  } else {
    for (const c of contacts) {
      const days = getDaysUntilBirthday(c, now);
      const when = days === 0 ? 'HOJE' : days === 1 ? 'Amanhã' : formatBirthdayDate(c, false);
      const dept = c.departments.length ? ` (${c.departments.join(', ')})` : '';
      const phone = c.phone ? formatDisplayPhone(c.phone) : 'Sem telefone';
      const digits = normalizeWhatsappDigits(
        c.phone,
        settings.defaultCountryCode || '55',
        settings.defaultAreaCode || '81',
      );
      const firstName = c.name.trim().split(/\s+/)[0] || c.name;
      const greetText = encodeURIComponent(
        `Feliz aniversário, ${firstName}! Que Deus abençoe grandemente sua vida e seu ministério em ${c.departments.join(', ') || org}!`,
      );
      const waLink = digits ? `https://wa.me/${digits}?text=${greetText}` : '';

      lines.push(`• ${when} — ${c.name}${dept}`);
      lines.push(`  Data: ${formatBirthdayDate(c, false)} | Telefone: ${phone}`);
      if (waLink) {
        lines.push(`  Enviar parabéns no WhatsApp: ${waLink}`);
      }
      lines.push('');
    }
  }

  lines.push(`Grupo do WhatsApp para postar o aviso: ${DEFAULT_WHATSAPP_GROUP_URL}`);
  lines.push(`Seu WhatsApp configurado para lembretes: ${settings.myWhatsapp || '+55 81 8311-6811'}`);
  return lines.join('\n').trim();
}

export function buildMonthlyEmailBody(
  month: number,
  contacts: ContactRecord[],
  settings: ReminderSettings,
): string {
  const sorted = [...contacts]
    .filter((c) => c.birthMonth === month)
    .sort((a, b) => a.birthDay - b.birthDay || a.name.localeCompare(b.name));

  const org = settings.organizationTitle || 'Jardim Paulista Centro';
  const lines: string[] = [`Aniversariantes de ${getMonthName(month)} — ${org}`, ''];

  if (sorted.length === 0) {
    lines.push('Nenhum aniversariante cadastrado neste mês.');
  } else {
    for (const c of sorted) {
      const dept = c.departments.length ? ` (${c.departments.join(', ')})` : '';
      const digits = normalizeWhatsappDigits(
        c.phone,
        settings.defaultCountryCode || '55',
        settings.defaultAreaCode || '81',
      );
      lines.push(`• Dia ${pad2(c.birthDay)} — ${c.name}${dept}`);
      if (c.phone) lines.push(`  Telefone: ${formatDisplayPhone(c.phone)}`);
      if (digits) lines.push(`  WhatsApp: https://wa.me/${digits}`);
      lines.push('');
    }
  }

  lines.push(`Grupo do WhatsApp para postar a lista: ${DEFAULT_WHATSAPP_GROUP_URL}`);
  return lines.join('\n').trim();
}

export async function sendGmailMessage(params: {
  accessToken: string;
  to: string;
  subject: string;
  body: string;
}): Promise<{ ok: true } | { ok: false; needsReauth?: boolean; error: string }> {
  const to = sanitizeHeaderValue(params.to);
  const subject = sanitizeHeaderValue(params.subject);

  if (!isValidEmail(to)) {
    return { ok: false, error: 'Informe um endereço de e-mail válido.' };
  }
  if (!subject) {
    return { ok: false, error: 'O assunto do e-mail não pode estar vazio.' };
  }

  const rawMime = [
    `To: ${to}`,
    `Subject: ${encodeMimeWordUtf8(subject)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    encodeBase64Utf8(params.body),
  ].join('\r\n');

  const raw = encodeBase64UrlUtf8(rawMime);

  try {
    const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw }),
    });

    if (res.status === 401 || res.status === 403) {
      return {
        ok: false,
        needsReauth: true,
        error: 'Sua autorização do Gmail expirou ou precisa ser renovada. Clique em Reconectar Gmail.',
      };
    }

    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      const msg =
        typeof data?.error?.message === 'string'
          ? data.error.message
          : 'Não foi possível enviar o e-mail pelo Gmail.';
      return { ok: false, error: msg };
    }

    return { ok: true };
  } catch {
    return { ok: false, error: 'Erro de conexão ao tentar enviar pelo Gmail.' };
  }
}
