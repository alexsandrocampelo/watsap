import * as XLSX from 'xlsx';
import type { CardStatus, ContactDraft, ContactRecord, ReminderSettings } from '../types';
import { FIELD_LIMITS } from '../types';

export const MONTHS_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const;

export const MONTHS_SHORT_PT = [
  'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
  'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez',
] as const;

export const DEFAULT_WHATSAPP_GROUP_URL = 'https://chat.whatsapp.com/LTMRImuzORQE2BUCOqbga1';

export const DEFAULT_REMINDER_TEMPLATE =
  '🎂 *Lembrete de Aniversário*\nOlá! {saudacao_prazo} de *{nome}* ({data}).\nDepartamento: {departamento}\nFunção: {funcao}\n{linha_idade}\nTelefone: {telefone}';

export const DEFAULT_GREETING_TEMPLATE =
  'Feliz aniversário, {primeiro_nome}! 🎉🎂\nDesejamos um dia abençoado, cheio de paz, saúde e alegria em Cristo. Que o Senhor continue abençoando sua vida e seu ministério em {departamento}!\nUm grande abraço da liderança — {organizacao}.';

export const DEFAULT_MONTHLY_TEMPLATE =
  '🎉 *Aniversariantes de {mes} — {organizacao}*\n\n{lista_aniversariantes}\n\nParabéns a todos! Que Deus abençoe grandemente cada vida. 🙏';

export function buildDefaultSettings(ownerId: string): ReminderSettings {
  return {
    ownerId,
    myWhatsapp: '+55 81 8311-6811',
    organizationTitle: 'Jardim Paulista Centro',
    reminderTime: '08:00',
    leadDays: [0, 1, 3],
    reminderTemplate: DEFAULT_REMINDER_TEMPLATE,
    greetingTemplate: DEFAULT_GREETING_TEMPLATE,
    monthlyTemplate: DEFAULT_MONTHLY_TEMPLATE,
    defaultCountryCode: '55',
    defaultAreaCode: '81',
    pdfSeeded: false,
    autoDispatchEnabled: true,
    autoGreetContacts: false,
    timezone: 'America/Recife',
  };
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatBirthdayDate(contact: Pick<ContactRecord, 'birthDay' | 'birthMonth' | 'birthYear'>, includeYear = true): string {
  if (!contact.birthDay || !contact.birthMonth) return 'Não informada';
  if (includeYear && contact.birthYear > 0) {
    return `${pad2(contact.birthDay)}/${pad2(contact.birthMonth)}/${contact.birthYear}`;
  }
  return `${pad2(contact.birthDay)}/${pad2(contact.birthMonth)}`;
}

export function getMonthName(month: number): string {
  if (month < 1 || month > 12) return 'Sem data';
  return MONTHS_PT[month - 1];
}

export function isSuspiciousBirthYear(year: number): boolean {
  const currentYear = new Date().getFullYear();
  return year >= currentYear - 1 && year <= currentYear + 1;
}

export function getAgeTurning(contact: Pick<ContactRecord, 'birthDay' | 'birthMonth' | 'birthYear'>, refYear: number): number | null {
  if (!contact.birthYear || contact.birthYear <= 0 || isSuspiciousBirthYear(contact.birthYear)) {
    return null;
  }
  const age = refYear - contact.birthYear;
  return age > 0 && age < 130 ? age : null;
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

export function getDaysUntilBirthday(
  contact: Pick<ContactRecord, 'birthDay' | 'birthMonth'>,
  now: Date = new Date(),
): number | null {
  if (!contact.birthDay || !contact.birthMonth) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const thisYearDay = Math.min(contact.birthDay, daysInMonth(today.getFullYear(), contact.birthMonth));
  let target = new Date(today.getFullYear(), contact.birthMonth - 1, thisYearDay);
  if (target.getTime() < today.getTime()) {
    const nextYearDay = Math.min(contact.birthDay, daysInMonth(today.getFullYear() + 1, contact.birthMonth));
    target = new Date(today.getFullYear() + 1, contact.birthMonth - 1, nextYearDay);
  }
  const diffMs = target.getTime() - today.getTime();
  return Math.round(diffMs / 86_400_000);
}

export function formatCountdownLabel(days: number | null): string {
  if (days === null) return 'Sem data';
  if (days === 0) return 'Hoje';
  if (days === 1) return 'Amanhã';
  return `Em ${days} dias`;
}

export function getNextBirthdayYear(
  contact: Pick<ContactRecord, 'birthDay' | 'birthMonth'>,
  now: Date = new Date(),
): number {
  if (!contact.birthDay || !contact.birthMonth) return now.getFullYear();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const thisYearDay = Math.min(contact.birthDay, daysInMonth(today.getFullYear(), contact.birthMonth));
  const target = new Date(today.getFullYear(), contact.birthMonth - 1, thisYearDay);
  return target.getTime() < today.getTime() ? today.getFullYear() + 1 : today.getFullYear();
}

export function normalizeWhatsappDigits(
  raw: string,
  defaultCountryCode = '55',
  defaultAreaCode = '81',
): string {
  let digits = raw.replace(/\D/g, '');
  if (!digits) return '';

  // Remove leading zeros
  digits = digits.replace(/^0+/, '');

  const ddi = defaultCountryCode.replace(/\D/g, '') || '55';
  const ddd = defaultAreaCode.replace(/\D/g, '') || '81';

  if (digits.length === 8 || digits.length === 9) {
    return `${ddi}${ddd}${digits}`;
  }
  if (digits.length === 10 || digits.length === 11) {
    return `${ddi}${digits}`;
  }
  return digits;
}

export function formatDisplayPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '—';
  if (digits.length === 9) return `${digits.slice(0, 5)}-${digits.slice(5)}`;
  if (digits.length === 8) return `${digits.slice(0, 4)}-${digits.slice(4)}`;
  if (digits.length === 11) return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  if (digits.length === 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  if (digits.length === 13 && digits.startsWith('55')) {
    return `+55 (${digits.slice(2, 4)}) ${digits.slice(4, 9)}-${digits.slice(9)}`;
  }
  return raw;
}

export function getDataWarnings(contact: ContactRecord): string[] {
  const warnings: string[] = [];
  if (!contact.birthDay || !contact.birthMonth) warnings.push('Sem data');
  if (contact.birthYear > 0 && isSuspiciousBirthYear(contact.birthYear)) warnings.push('Revisar ano');
  const digits = contact.phone.replace(/\D/g, '');
  if (!digits) {
    warnings.push('Sem telefone');
  } else if (digits.length === 8) {
    warnings.push('Tel. 8 dígitos');
  } else if (digits.length === 10 && !contact.phone.includes('(')) {
    warnings.push('Tel. 10 dígitos');
  }
  return warnings;
}

export function buildWhatsappUrl(
  rawPhone: string,
  message: string,
  defaultCountryCode = '55',
  defaultAreaCode = '81',
): string {
  const normalized = normalizeWhatsappDigits(rawPhone, defaultCountryCode, defaultAreaCode);
  const encoded = encodeURIComponent(message);
  if (normalized) {
    return `https://wa.me/${normalized}?text=${encoded}`;
  }
  return `https://wa.me/?text=${encoded}`;
}

export function renderContactMessage(
  template: string,
  contact: ContactRecord,
  settings: ReminderSettings,
  now: Date = new Date(),
): string {
  const days = getDaysUntilBirthday(contact, now);
  const targetYear = getNextBirthdayYear(contact, now);
  const age = getAgeTurning(contact, targetYear);
  const firstName = contact.name.trim().split(/\s+/)[0] || contact.name;
  const deptText = contact.departments.length > 0 ? contact.departments.join(', ') : 'Liderança';
  const roleText = contact.roles.length > 0 ? contact.roles.join(', ') : 'Líder';
  const saudacaoPrazo =
    days === 0
      ? 'Hoje é aniversário'
      : days === 1
        ? 'Amanhã é aniversário'
        : days !== null
          ? `Daqui a ${days} dias é aniversário`
          : 'Aniversário';

  return template
    .replaceAll('{nome}', contact.name)
    .replaceAll('{primeiro_nome}', firstName)
    .replaceAll('{data}', formatBirthdayDate(contact, false))
    .replaceAll('{data_completa}', formatBirthdayDate(contact, true))
    .replaceAll('{departamento}', deptText)
    .replaceAll('{funcao}', roleText)
    .replaceAll('{telefone}', formatDisplayPhone(contact.phone))
    .replaceAll('{idade}', age !== null ? `${age} anos` : '')
    .replaceAll('{linha_idade}', age !== null ? `Completa: ${age} anos` : '')
    .replaceAll('{dias}', days !== null ? String(days) : '')
    .replaceAll('{saudacao_prazo}', saudacaoPrazo)
    .replaceAll('{organizacao}', settings.organizationTitle || 'Nossa equipe')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function buildDigestReminderMessage(
  contacts: ContactRecord[],
  settings: ReminderSettings,
  title: string,
  now: Date = new Date(),
): string {
  if (contacts.length === 0) {
    return `🎂 *${title}*\nNenhum aniversariante encontrado para este período.`;
  }
  const lines = contacts.map((c) => {
    const days = getDaysUntilBirthday(c, now);
    const when = days === 0 ? 'HOJE' : days === 1 ? 'Amanhã' : formatBirthdayDate(c, false);
    const dept = c.departments.join(', ');
    const tel = c.phone ? ` · ${formatDisplayPhone(c.phone)}` : '';
    return `• ${when} — *${c.name}*${dept ? ` (${dept})` : ''}${tel}`;
  });
  return `🎂 *${title} — ${settings.organizationTitle || 'Planilha'}*\n\n${lines.join('\n')}`;
}

export function buildMonthlySummaryMessage(
  month: number,
  contacts: ContactRecord[],
  settings: ReminderSettings,
): string {
  const sorted = [...contacts]
    .filter((c) => c.birthMonth === month)
    .sort((a, b) => a.birthDay - b.birthDay || a.name.localeCompare(b.name));

  const list =
    sorted.length > 0
      ? sorted
          .map((c) => `• Dia ${pad2(c.birthDay)} — ${c.name}${c.departments.length ? ` (${c.departments.join(', ')})` : ''}`)
          .join('\n')
      : 'Nenhum aniversariante cadastrado neste mês.';

  const tpl = settings.monthlyTemplate || DEFAULT_MONTHLY_TEMPLATE;
  return tpl
    .replaceAll('{mes}', getMonthName(month))
    .replaceAll('{organizacao}', settings.organizationTitle || 'Liderança')
    .replaceAll('{lista_aniversariantes}', list)
    .trim();
}

export function sanitizeContactDraft(draft: ContactDraft): ContactDraft {
  const clamp = (val: string, max: number) => val.trim().slice(0, max);
  const validStatuses: CardStatus[] = ['SIM', 'NÃO', 'SEM CARTÃO', 'PENDENTE'];
  const cardUpdated: CardStatus = validStatuses.includes(draft.cardUpdated) ? draft.cardUpdated : 'PENDENTE';
  const birthDay = Number.isInteger(draft.birthDay) && draft.birthDay >= 0 && draft.birthDay <= 31 ? draft.birthDay : 0;
  const birthMonth = Number.isInteger(draft.birthMonth) && draft.birthMonth >= 0 && draft.birthMonth <= 12 ? draft.birthMonth : 0;
  const birthYear =
    Number.isInteger(draft.birthYear) && (draft.birthYear === 0 || (draft.birthYear >= 1900 && draft.birthYear <= 2100))
      ? draft.birthYear
      : 0;

  return {
    name: clamp(draft.name, FIELD_LIMITS.nameMax) || 'Sem nome',
    birthDay,
    birthMonth,
    birthYear,
    phone: clamp(draft.phone, FIELD_LIMITS.phoneMax),
    roles: draft.roles.map((r) => clamp(r, 80)).filter(Boolean).slice(0, FIELD_LIMITS.rolesMax),
    departments: draft.departments.map((d) => clamp(d, 80)).filter(Boolean).slice(0, FIELD_LIMITS.departmentsMax),
    address: clamp(draft.address, FIELD_LIMITS.addressMax),
    cardNumber: clamp(draft.cardNumber, FIELD_LIMITS.cardNumberMax),
    cardUpdated,
    notes: clamp(draft.notes, FIELD_LIMITS.notesMax),
    sourceRef: clamp(draft.sourceRef || 'manual', FIELD_LIMITS.sourceRefMax),
  };
}

export function parseDateString(raw: unknown): { day: number; month: number; year: number } {
  if (raw instanceof Date && !Number.isNaN(raw.getTime())) {
    return { day: raw.getDate(), month: raw.getMonth() + 1, year: raw.getFullYear() };
  }
  if (typeof raw === 'number' && raw > 1000 && raw < 80000) {
    // Excel serial date
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (parsed) {
      return { day: parsed.d, month: parsed.m, year: parsed.y };
    }
  }
  const str = String(raw ?? '').trim();
  if (!str) return { day: 0, month: 0, year: 0 };

  // DD/MM/YYYY or DD/MM/YY or DD/MM
  const brMatch = str.match(/^(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?$/);
  if (brMatch) {
    const day = Number(brMatch[1]);
    const month = Number(brMatch[2]);
    let year = brMatch[3] ? Number(brMatch[3]) : 0;
    if (year > 0 && year < 100) year += year >= 30 ? 1900 : 2000;
    if (day >= 1 && day <= 31 && month >= 1 && month <= 12) return { day, month, year };
  }

  // YYYY-MM-DD
  const isoMatch = str.match(/^(\d{4})[/-](\d{1,2})[/-](\d{1,2})$/);
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    if (day >= 1 && day <= 31 && month >= 1 && month <= 12) return { day, month, year };
  }

  return { day: 0, month: 0, year: 0 };
}

function normalizeHeader(h: string): string {
  return h
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export async function parseSpreadsheetFile(file: File): Promise<ContactDraft[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) return [];
  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  const drafts: ContactDraft[] = [];

  for (const row of rows) {
    const normalizedEntries = Object.entries(row).map(([k, v]) => [normalizeHeader(k), v] as const);
    const find = (...keys: string[]) => {
      for (const [k, v] of normalizedEntries) {
        if (keys.some((target) => k.includes(target))) return v;
      }
      return '';
    };

    const rawName = String(find('nome', 'pessoa', 'lider', 'contato', 'name') ?? '').trim();
    if (!rawName || rawName.toLowerCase() === 'nome') continue;

    const rawDate = find('nascimento', 'aniversario', 'data', 'birthday', 'nasc');
    const parsedDate = parseDateString(rawDate);
    const rawPhone = String(find('telefone', 'whatsapp', 'celular', 'fone', 'phone', 'contato') ?? '').trim();
    const rawRole = String(find('funcao', 'cargo', 'role') ?? '').trim();
    const rawDept = String(find('departamento', 'orgao', 'grupo', 'equipe', 'setor', 'dept') ?? '').trim();
    const rawAddr = String(find('endereco', 'rua', 'address') ?? '').trim();
    const rawCard = String(find('cartao de membro', 'n cartao', 'numero cartao', 'cartao') ?? '').trim();
    const rawCardStatus = normalizeHeader(String(find('atualizado', 'status cartao') ?? ''));
    const rawNotes = String(find('observacao', 'obs', 'nota', 'notes') ?? '').trim();

    let cardUpdated: CardStatus = 'PENDENTE';
    if (rawCardStatus.includes('sim')) cardUpdated = 'SIM';
    else if (rawCardStatus.includes('sem')) cardUpdated = 'SEM CARTÃO';
    else if (rawCardStatus.includes('nao')) cardUpdated = 'NÃO';

    drafts.push(
      sanitizeContactDraft({
        name: rawName,
        birthDay: parsedDate.day,
        birthMonth: parsedDate.month,
        birthYear: parsedDate.year,
        phone: rawPhone,
        roles: rawRole ? rawRole.split(/[,;/]/).map((s) => s.trim()).filter(Boolean) : [],
        departments: rawDept ? rawDept.split(/[,;/]/).map((s) => s.trim()).filter(Boolean) : [],
        address: rawAddr === '--------' ? '' : rawAddr,
        cardNumber: rawCard,
        cardUpdated,
        notes: rawNotes,
        sourceRef: 'importacao',
      }),
    );
  }

  return drafts;
}

export function exportContactsToXlsx(contacts: ContactRecord[], filename = 'aniversariantes.xlsx') {
  const rows = contacts.map((c) => ({
    Nome: c.name,
    'Data Nascimento': formatBirthdayDate(c, true),
    Mês: getMonthName(c.birthMonth),
    Telefone: c.phone,
    Função: c.roles.join(', '),
    Departamento: c.departments.join(', '),
    Endereço: c.address,
    'Nº Cartão de Membro': c.cardNumber,
    'Cartão Atualizado': c.cardUpdated,
    Observação: c.notes,
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Aniversariantes');
  XLSX.writeFile(wb, filename);
}

function escapeIcsText(val: string): string {
  return val
    .replaceAll('\\', '\\\\')
    .replaceAll(';', '\\;')
    .replaceAll(',', '\\,')
    .replaceAll('\n', '\\n');
}

export function downloadBirthdaysIcs(contacts: ContactRecord[], settings: ReminderSettings) {
  const [hourStr, minStr] = (settings.reminderTime || '08:00').split(':');
  const hour = Number(hourStr);
  const min = Number(minStr);
  const safeHour = Number.isInteger(hour) && hour >= 0 && hour <= 23 ? hour : 8;
  const safeMin = Number.isInteger(min) && min >= 0 && min <= 59 ? min : 0;
  const currentYear = new Date().getFullYear();

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Aniversarios WhatsApp//PT-BR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(`Aniversários — ${settings.organizationTitle || 'Planilha'}`)}`,
    `X-WR-TIMEZONE:${escapeIcsText(settings.timezone || 'America/Recife')}`,
  ];

  const stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';

  for (const c of contacts) {
    if (!c.birthDay || !c.birthMonth) continue;
    const dt = `${currentYear}${pad2(c.birthMonth)}${pad2(c.birthDay)}`;
    const nextDate = new Date(currentYear, c.birthMonth - 1, c.birthDay + 1);
    const dtEnd = `${nextDate.getFullYear()}${pad2(nextDate.getMonth() + 1)}${pad2(nextDate.getDate())}`;
    const dept = c.departments.length ? ` (${c.departments.join(', ')})` : '';
    const phoneDigits = normalizeWhatsappDigits(
      c.phone,
      settings.defaultCountryCode || '55',
      settings.defaultAreaCode || '81',
    );
    const waLink = phoneDigits ? `https://wa.me/${phoneDigits}` : '';
    const desc = [
      `Aniversário de ${c.name}${dept}.`,
      c.phone ? `Telefone: ${formatDisplayPhone(c.phone)}` : '',
      waLink ? `Mandar parabéns no WhatsApp: ${waLink}` : '',
    ]
      .filter(Boolean)
      .join('\\n');

    const alarmAt = `-PT${String(Math.max(0, 24 - safeHour) * 60 - safeMin)}M`;
    const isSameDayTrigger = `PT${safeHour}H${safeMin}M`;

    lines.push(
      'BEGIN:VEVENT',
      `UID:aniv-${c.id || c.birthMonth + '-' + c.birthDay}@aniversarios-whatsapp`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${dt}`,
      `DTEND;VALUE=DATE:${dtEnd}`,
      'RRULE:FREQ=YEARLY',
      `SUMMARY:${escapeIcsText(`Aniversário: ${c.name}${dept}`)}`,
      `DESCRIPTION:${desc}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcsText(`Lembrete: hoje é aniversário de ${c.name}!`)}`,
      `TRIGGER;RELATED=START:${isSameDayTrigger}`,
      'END:VALARM',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcsText(`Amanhã é aniversário de ${c.name}!`)}`,
      `TRIGGER;RELATED=START:${alarmAt}`,
      'END:VALARM',
      'END:VEVENT',
    );
  }

  lines.push('END:VCALENDAR');
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'aniversarios-alarmes.ics';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
