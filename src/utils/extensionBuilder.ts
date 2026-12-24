import type { ContactRecord, ReminderSettings } from '../types';
import { buildUniquePdfLeaders } from '../data/pdfLeadersSeed';
import { DEFAULT_WHATSAPP_GROUP_URL, normalizeWhatsappDigits } from './birthday';

interface ZipEntry {
  name: string;
  content: Uint8Array;
}

const encoder = new TextEncoder();

function makeCrc32Table(): Uint32Array {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
}

const CRC_TABLE = makeCrc32Table();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

// Pure TS ZIP builder (STORE method, zero dependencies)
function buildZipBlob(entries: ZipEntry[]): Blob {
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const data = entry.content;
    const crc = crc32(data);

    // Local file header (30 bytes + name)
    const lh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true); // signature
    lv.setUint16(4, 20, true); // version needed
    lv.setUint16(6, 0x0800, true); // UTF-8 flag
    lv.setUint16(8, 0, true); // method STORE
    lv.setUint16(10, 0, true); // mod time
    lv.setUint16(12, 0x5421, true); // mod date
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    lh.set(nameBytes, 30);

    localParts.push(lh, data);

    // Central directory header (46 bytes + name)
    const ch = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    ch.set(nameBytes, 46);

    centralParts.push(ch);
    offset += lh.length + data.length;
  }

  let centralSize = 0;
  for (const part of centralParts) centralSize += part.length;

  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob(
    [
      ...localParts.map((p) => p as Uint8Array<ArrayBuffer>),
      ...centralParts.map((p) => p as Uint8Array<ArrayBuffer>),
      end as Uint8Array<ArrayBuffer>,
    ],
    { type: 'application/zip' },
  );
}

export function buildExtensionDataJson(
  contacts: ContactRecord[],
  settings: ReminderSettings,
) {
  const sourceContacts =
    contacts.length > 0
      ? contacts
      : buildUniquePdfLeaders().map((d, idx) => ({
          ...d,
          id: `pdf-${idx + 1}`,
          ownerId: settings.ownerId,
        }));

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: {
      myWhatsapp: settings.myWhatsapp || '+55 81 8311-6811',
      myWhatsappDigits: normalizeWhatsappDigits(
        settings.myWhatsapp || '+55 81 8311-6811',
        settings.defaultCountryCode || '55',
        settings.defaultAreaCode || '81',
      ),
      organizationTitle: settings.organizationTitle || 'Jardim Paulista Centro',
      whatsappGroupUrl: DEFAULT_WHATSAPP_GROUP_URL,
      reminderTime: settings.reminderTime || '08:00',
      leadDays: settings.leadDays.length > 0 ? settings.leadDays : [0, 1, 3],
      defaultCountryCode: settings.defaultCountryCode || '55',
      defaultAreaCode: settings.defaultAreaCode || '81',
      greetingTemplate: settings.greetingTemplate,
    },
    contacts: sourceContacts.map((c) => ({
      name: c.name,
      birthDay: c.birthDay,
      birthMonth: c.birthMonth,
      birthYear: c.birthYear,
      phone: c.phone,
      phoneDigits: normalizeWhatsappDigits(
        c.phone,
        settings.defaultCountryCode || '55',
        settings.defaultAreaCode || '81',
      ),
      roles: c.roles,
      departments: c.departments,
    })),
  };
}

function buildManifestJson() {
  return JSON.stringify(
    {
      manifest_version: 3,
      name: 'Aniversários WhatsApp — Lembretes',
      version: '1.0.0',
      description:
        'Exibe aniversariantes da sua planilha direto no WhatsApp Web, envia avisos diários e prepara mensagens de parabéns com um clique.',
      permissions: ['storage', 'alarms', 'notifications'],
      host_permissions: ['https://web.whatsapp.com/*'],
      background: {
        service_worker: 'background.js',
      },
      action: {
        default_popup: 'popup.html',
        default_title: 'Aniversários WhatsApp',
      },
      content_scripts: [
        {
          matches: ['https://web.whatsapp.com/*'],
          js: ['content.js'],
          css: ['styles.css'],
          run_at: 'document_idle',
        },
      ],
    },
    null,
    2,
  );
}

const SHARED_JS_HELPERS = `
function daysInMonth(year, month) {
  return new Date(year, month, 0).getDate();
}

function getDaysUntil(c, now = new Date()) {
  if (!c.birthDay || !c.birthMonth) return null;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const d1 = Math.min(c.birthDay, daysInMonth(today.getFullYear(), c.birthMonth));
  let target = new Date(today.getFullYear(), c.birthMonth - 1, d1);
  if (target.getTime() < today.getTime()) {
    const d2 = Math.min(c.birthDay, daysInMonth(today.getFullYear() + 1, c.birthMonth));
    target = new Date(today.getFullYear() + 1, c.birthMonth - 1, d2);
  }
  return Math.round((target.getTime() - today.getTime()) / 86400000);
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function renderGreeting(c, settings) {
  const firstName = (c.name || '').trim().split(/\\s+/)[0] || c.name;
  const dept = (c.departments || []).join(', ') || 'Liderança';
  const role = (c.roles || []).join(', ') || 'Líder';
  const org = settings.organizationTitle || 'Nossa equipe';
  const tpl = settings.greetingTemplate || 'Feliz aniversário, {primeiro_nome}! 🎉🎂 Que Deus abençoe sua vida!';
  return tpl
    .replaceAll('{nome}', c.name || '')
    .replaceAll('{primeiro_nome}', firstName)
    .replaceAll('{data}', pad2(c.birthDay) + '/' + pad2(c.birthMonth))
    .replaceAll('{departamento}', dept)
    .replaceAll('{funcao}', role)
    .replaceAll('{organizacao}', org)
    .replaceAll('{telefone}', c.phone || '');
}

function buildDigestText(items, settings, title) {
  if (!items.length) {
    return '🎂 *' + title + '*\\nNenhum aniversariante neste período.';
  }
  const lines = items.map(({ contact, days }) => {
    const when = days === 0 ? 'HOJE' : days === 1 ? 'Amanhã' : 'Em ' + days + ' dias';
    const dept = (contact.departments || []).join(', ');
    const tel = contact.phone ? ' · ' + contact.phone : '';
    return '• ' + when + ' (' + pad2(contact.birthDay) + '/' + pad2(contact.birthMonth) + ') — *' + contact.name + '*' + (dept ? ' (' + dept + ')' : '') + tel;
  });
  return '🎂 *' + title + ' — ' + (settings.organizationTitle || 'Planilha') + '*\\n\\n' + lines.join('\\n');
}

function buildWhatsappSendUrl(digits, text) {
  const cleanDigits = String(digits || '').replace(/\\D/g, '');
  const encoded = encodeURIComponent(text || '');
  if (cleanDigits.length >= 10) {
    return 'https://web.whatsapp.com/send?phone=' + cleanDigits + '&text=' + encoded;
  }
  return 'https://web.whatsapp.com/';
}

async function loadDataset() {
  const stored = await chrome.storage.local.get(['dataset']);
  if (stored && stored.dataset && Array.isArray(stored.dataset.contacts)) {
    return stored.dataset;
  }
  const res = await fetch(chrome.runtime.getURL('data.json'));
  const data = await res.json();
  await chrome.storage.local.set({ dataset: data });
  return data;
}
`;

function buildBackgroundJs() {
  return `// Service Worker — Lembretes diários automáticos
${SHARED_JS_HELPERS}

const ALARM_NAME = 'aniversarios-check';

function scheduleNextAlarm() {
  chrome.alarms.create(ALARM_NAME, { periodInMinutes: 15 });
}

chrome.runtime.onInstalled.addListener(async () => {
  await loadDataset();
  scheduleNextAlarm();
  await checkDailyBirthdayAlert(true);
});

chrome.runtime.onStartup.addListener(async () => {
  scheduleNextAlarm();
  await checkDailyBirthdayAlert(false);
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === ALARM_NAME) {
    await checkDailyBirthdayAlert(false);
  }
});

async function checkDailyBirthdayAlert(ignoreTime) {
  const data = await loadDataset();
  const settings = data.settings || {};
  const now = new Date();
  const todayKey = now.getFullYear() + '-' + pad2(now.getMonth() + 1) + '-' + pad2(now.getDate());
  const currentHHMM = pad2(now.getHours()) + ':' + pad2(now.getMinutes());
  const targetHHMM = settings.reminderTime || '08:00';

  if (!ignoreTime && currentHHMM < targetHHMM) return;

  const meta = await chrome.storage.local.get(['lastNotifiedDate']);
  if (!ignoreTime && meta.lastNotifiedDate === todayKey) return;

  const leadSet = new Set(Array.isArray(settings.leadDays) && settings.leadDays.length ? settings.leadDays : [0, 1, 3]);
  const matches = (data.contacts || [])
    .map((contact) => ({ contact, days: getDaysUntil(contact, now) }))
    .filter((item) => item.days !== null && leadSet.has(item.days))
    .sort((a, b) => a.days - b.days || a.contact.name.localeCompare(b.contact.name));

  if (matches.length === 0) return;

  const digest = buildDigestText(matches, settings, 'Aniversariantes do Dia / Próximos');
  const targetUrl = buildWhatsappSendUrl(settings.myWhatsappDigits, digest);

  await chrome.storage.local.set({ lastNotifiedDate: todayKey, pendingReminderUrl: targetUrl });

  chrome.notifications.create('bday-' + todayKey, {
    type: 'basic',
    title: 'Aniversários hoje / próximos (' + matches.length + ')',
    message: matches.slice(0, 3).map((m) => (m.days === 0 ? 'HOJE: ' : m.days === 1 ? 'Amanhã: ' : 'Em ' + m.days + 'd: ') + m.contact.name).join(' · '),
    priority: 2,
  });
}

chrome.notifications.onClicked.addListener(async () => {
  const { pendingReminderUrl } = await chrome.storage.local.get(['pendingReminderUrl']);
  const url = pendingReminderUrl || 'https://web.whatsapp.com/';
  chrome.tabs.create({ url });
});
`;
}

function buildContentJs() {
  return `// Injeta painel lateral de aniversariantes direto no WhatsApp Web
${SHARED_JS_HELPERS}

const ROOT_ID = 'aniv-wa-ext-root';

function fillActiveWhatsappComposer(text) {
  const composer = document.querySelector('footer div[contenteditable="true"][role="textbox"], div[contenteditable="true"][data-tab="10"]');
  if (!composer) return false;
  composer.focus();
  document.execCommand('selectAll', false, null);
  document.execCommand('insertText', false, text);
  return true;
}

function createEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text !== undefined && text !== null) el.textContent = String(text);
  return el;
}

async function renderWidget() {
  if (document.getElementById(ROOT_ID)) return;
  const dataset = await loadDataset();
  const settings = dataset.settings || {};
  const contacts = Array.isArray(dataset.contacts) ? dataset.contacts : [];

  const root = createEl('div', 'aniv-ext-root');
  root.id = ROOT_ID;

  const toggleBtn = createEl('button', 'aniv-ext-toggle');
  toggleBtn.type = 'button';

  const panel = createEl('div', 'aniv-ext-panel aniv-ext-hidden');

  const header = createEl('div', 'aniv-ext-header');
  const titleWrap = createEl('div', 'aniv-ext-title-wrap');
  const title = createEl('div', 'aniv-ext-title', 'Aniversários');
  const sub = createEl('div', 'aniv-ext-sub', settings.organizationTitle || 'Planilha');
  titleWrap.appendChild(title);
  titleWrap.appendChild(sub);

  const closeBtn = createEl('button', 'aniv-ext-close', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Fechar painel');
  header.appendChild(titleWrap);
  header.appendChild(closeBtn);

  const searchInput = createEl('input', 'aniv-ext-search');
  searchInput.type = 'text';
  searchInput.placeholder = 'Buscar pessoa ou departamento...';

  const digestBtn = createEl(
    'a',
    'aniv-ext-digest-btn',
    'Enviar lembrete para ' + (settings.myWhatsapp || '+55 81 8311-6811')
  );
  digestBtn.target = '_self';

  const groupBtn = createEl(
    'a',
    'aniv-ext-group-btn',
    'Copiar aviso e abrir grupo'
  );
  groupBtn.href = settings.whatsappGroupUrl || '${DEFAULT_WHATSAPP_GROUP_URL}';
  groupBtn.target = '_blank';
  groupBtn.rel = 'noopener noreferrer';

  const listEl = createEl('div', 'aniv-ext-list');

  const statusBar = createEl('div', 'aniv-ext-status', '');

  function updateList() {
    const now = new Date();
    const q = searchInput.value.trim().toLowerCase();
    const ranked = contacts
      .map((contact) => ({ contact, days: getDaysUntil(contact, now) }))
      .filter(({ contact }) => {
        if (!q) return true;
        return (
          (contact.name || '').toLowerCase().includes(q) ||
          (contact.departments || []).join(' ').toLowerCase().includes(q) ||
          (contact.phone || '').includes(q)
        );
      })
      .sort((a, b) => {
        if (a.days === null && b.days === null) return a.contact.name.localeCompare(b.contact.name);
        if (a.days === null) return 1;
        if (b.days === null) return -1;
        return a.days - b.days || a.contact.name.localeCompare(b.contact.name);
      });

    const todayCount = ranked.filter((r) => r.days === 0).length;
    const upcoming = ranked.filter((r) => r.days !== null && r.days <= 7);
    const digestItems = upcoming.length ? upcoming : ranked.slice(0, 5);
    const digestText = buildDigestText(digestItems, settings, todayCount > 0 ? 'Aniversariantes de Hoje' : 'Próximos Aniversários');
    digestBtn.href = buildWhatsappSendUrl(settings.myWhatsappDigits, digestText);
    groupBtn.onclick = async () => {
      try {
        await navigator.clipboard.writeText(digestText);
        statusBar.textContent = 'Resumo copiado! Cole no grupo aberto (Ctrl+V).';
      } catch {
        statusBar.textContent = 'Grupo aberto. Copie o texto se precisar.';
      }
    };

    toggleBtn.textContent = todayCount > 0 ? 'Aniversários (' + todayCount + ' hoje)' : 'Aniversários (' + upcoming.length + ')';

    listEl.textContent = '';
    const toShow = q ? ranked.slice(0, 20) : ranked.slice(0, 10);

    if (!toShow.length) {
      listEl.appendChild(createEl('div', 'aniv-ext-empty', 'Nenhum contato encontrado.'));
      return;
    }

    for (const { contact, days } of toShow) {
      const row = createEl('div', 'aniv-ext-row');
      const info = createEl('div', 'aniv-ext-info');
      const nameEl = createEl('div', 'aniv-ext-name', contact.name);
      const whenLabel = days === null ? 'Sem data' : days === 0 ? 'HOJE' : days === 1 ? 'Amanhã' : 'Em ' + days + 'd';
      const metaText =
        (contact.birthDay ? pad2(contact.birthDay) + '/' + pad2(contact.birthMonth) : '—') +
        ' · ' +
        whenLabel +
        (contact.departments && contact.departments.length ? ' · ' + contact.departments.join(', ') : '');
      const metaEl = createEl('div', days === 0 ? 'aniv-ext-meta aniv-ext-today' : 'aniv-ext-meta', metaText);
      info.appendChild(nameEl);
      info.appendChild(metaEl);

      const actions = createEl('div', 'aniv-ext-actions');
      const msg = renderGreeting(contact, settings);

      const fillBtn = createEl('button', 'aniv-ext-btn-sec', 'Colar');
      fillBtn.type = 'button';
      fillBtn.title = 'Colar mensagem no chat aberto';
      fillBtn.addEventListener('click', () => {
        const ok = fillActiveWhatsappComposer(msg);
        statusBar.textContent = ok
          ? 'Mensagem colada! Revise e pressione Enter.'
          : 'Abra uma conversa primeiro ou clique em Abrir.';
      });

      const openLink = createEl('a', 'aniv-ext-btn-pri', 'Parabéns');
      openLink.href = buildWhatsappSendUrl(contact.phoneDigits, msg);
      openLink.target = '_self';

      actions.appendChild(fillBtn);
      actions.appendChild(openLink);
      row.appendChild(info);
      row.appendChild(actions);
      listEl.appendChild(row);
    }
  }

  toggleBtn.addEventListener('click', () => {
    panel.classList.toggle('aniv-ext-hidden');
  });

  closeBtn.addEventListener('click', () => {
    panel.classList.add('aniv-ext-hidden');
  });

  searchInput.addEventListener('input', updateList);

  panel.appendChild(header);
  panel.appendChild(digestBtn);
  panel.appendChild(groupBtn);
  panel.appendChild(searchInput);
  panel.appendChild(listEl);
  panel.appendChild(statusBar);

  root.appendChild(panel);
  root.appendChild(toggleBtn);
  document.body.appendChild(root);

  updateList();
}

chrome.storage.onChanged.addListener((changes) => {
  if (changes.dataset) {
    const existing = document.getElementById(ROOT_ID);
    if (existing) existing.remove();
    renderWidget();
  }
});

// Wait for WhatsApp Web body
renderWidget();
const observer = new MutationObserver(() => {
  if (!document.getElementById(ROOT_ID) && document.body) {
    renderWidget();
  }
});
observer.observe(document.documentElement, { childList: true, subtree: true });
`;
}

function buildStylesCss() {
  return `.aniv-ext-root {
  position: fixed;
  right: 18px;
  bottom: 78px;
  z-index: 99999;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 10px;
}

.aniv-ext-hidden {
  display: none !important;
}

.aniv-ext-toggle {
  background: #15803d;
  color: #ffffff;
  border: 1px solid #166534;
  border-radius: 10px;
  padding: 9px 14px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  box-shadow: 0 6px 20px rgba(15, 23, 42, 0.18);
  white-space: nowrap;
}

.aniv-ext-toggle:hover {
  background: #166534;
}

.aniv-ext-panel {
  width: 340px;
  max-height: 460px;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  border-radius: 12px;
  box-shadow: 0 12px 32px rgba(15, 23, 42, 0.22);
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: #0f172a;
}

.aniv-ext-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 14px;
  border-bottom: 1px solid #e2e8f0;
  background: #f8fafc;
}

.aniv-ext-title {
  font-size: 14px;
  font-weight: 700;
  color: #0f172a;
}

.aniv-ext-sub {
  font-size: 11px;
  color: #64748b;
  margin-top: 2px;
}

.aniv-ext-close {
  border: none;
  background: transparent;
  font-size: 20px;
  color: #64748b;
  cursor: pointer;
  padding: 0 6px;
  line-height: 1;
}

.aniv-ext-digest-btn {
  display: block;
  margin: 10px 12px 0;
  padding: 8px 10px;
  border-radius: 8px;
  background: #15803d;
  color: #ffffff;
  text-decoration: none;
  text-align: center;
  font-size: 12px;
  font-weight: 600;
}

.aniv-ext-digest-btn:hover {
  background: #166534;
}

.aniv-ext-group-btn {
  display: block;
  margin: 6px 12px 0;
  padding: 7px 10px;
  border-radius: 8px;
  background: #ffffff;
  color: #166534;
  border: 1px solid #86efac;
  text-decoration: none;
  text-align: center;
  font-size: 12px;
  font-weight: 600;
}

.aniv-ext-group-btn:hover {
  background: #f0fdf4;
}

.aniv-ext-search {
  margin: 10px 12px;
  padding: 7px 10px;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-size: 12px;
  color: #0f172a;
  background: #f8fafc;
}

.aniv-ext-list {
  overflow-y: auto;
  border-top: 1px solid #f1f5f9;
  flex: 1;
}

.aniv-ext-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 9px 12px;
  border-bottom: 1px solid #f1f5f9;
}

.aniv-ext-info {
  min-width: 0;
  flex: 1;
}

.aniv-ext-name {
  font-size: 12.5px;
  font-weight: 600;
  color: #0f172a;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.aniv-ext-meta {
  font-size: 11px;
  color: #64748b;
  margin-top: 2px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.aniv-ext-today {
  color: #15803d;
  font-weight: 600;
}

.aniv-ext-actions {
  display: flex;
  gap: 4px;
  flex-shrink: 0;
}

.aniv-ext-btn-sec {
  padding: 5px 8px;
  font-size: 11px;
  font-weight: 600;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  background: #ffffff;
  color: #334155;
  cursor: pointer;
}

.aniv-ext-btn-pri {
  padding: 5px 8px;
  font-size: 11px;
  font-weight: 600;
  border-radius: 6px;
  background: #ecfdf5;
  border: 1px solid #a7f3d0;
  color: #166534;
  text-decoration: none;
}

.aniv-ext-empty {
  padding: 18px;
  text-align: center;
  font-size: 12px;
  color: #64748b;
}

.aniv-ext-status {
  font-size: 11px;
  color: #15803d;
  padding: 6px 12px;
  min-height: 16px;
  background: #f8fafc;
  border-top: 1px solid #e2e8f0;
}
`;
}

function buildPopupHtml() {
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>Aniversários WhatsApp</title>
  <style>
    body { width: 320px; margin: 0; padding: 14px; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #0f172a; background: #f8fafc; }
    h1 { font-size: 15px; margin: 0 0 2px; }
    .sub { font-size: 11px; color: #64748b; margin-bottom: 12px; }
    .btn { display: block; width: 100%; box-sizing: border-box; text-align: center; padding: 9px 12px; border-radius: 8px; font-size: 12.5px; font-weight: 600; text-decoration: none; border: none; cursor: pointer; margin-bottom: 8px; }
    .btn-pri { background: #15803d; color: #ffffff; }
    .btn-sec { background: #ffffff; color: #334155; border: 1px solid #cbd5e1; }
    .list { background: #ffffff; border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; margin: 10px 0; }
    .row { padding: 8px 10px; border-bottom: 1px solid #f1f5f9; font-size: 12px; display: flex; justify-content: space-between; gap: 8px; }
    .row:last-child { border-bottom: none; }
    .name { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .date { color: #15803d; font-weight: 600; flex-shrink: 0; font-family: monospace; }
    .msg { font-size: 11px; color: #475569; margin-top: 6px; }
    input[type="file"] { display: none; }
  </style>
</head>
<body>
  <h1>Aniversários WhatsApp</h1>
  <div class="sub" id="org-sub">Carregando...</div>
  <a class="btn btn-pri" id="open-digest" target="_blank" rel="noopener noreferrer">Abrir lembrete no WhatsApp Web</a>
  <a class="btn btn-sec" id="open-group" target="_blank" rel="noopener noreferrer">Copiar aviso e abrir grupo</a>
  <div class="list" id="list"></div>
  <label class="btn btn-sec" for="import-json">Atualizar lista (.json)</label>
  <input id="import-json" type="file" accept=".json" />
  <div class="msg" id="status"></div>
  <script src="popup.js"></script>
</body>
</html>`;
}

function buildPopupJs() {
  return `${SHARED_JS_HELPERS}

async function initPopup() {
  const data = await loadDataset();
  const settings = data.settings || {};
  const contacts = Array.isArray(data.contacts) ? data.contacts : [];
  const now = new Date();

  document.getElementById('org-sub').textContent =
    (settings.organizationTitle || 'Planilha') + ' · ' + contacts.length + ' contatos · Aviso às ' + (settings.reminderTime || '08:00');

  const ranked = contacts
    .map((contact) => ({ contact, days: getDaysUntil(contact, now) }))
    .filter((x) => x.days !== null)
    .sort((a, b) => a.days - b.days || a.contact.name.localeCompare(b.contact.name));

  const digestItems = ranked.filter((x) => x.days <= 7);
  const digest = buildDigestText(
    digestItems.length ? digestItems : ranked.slice(0, 5),
    settings,
    digestItems.some((x) => x.days === 0) ? 'Aniversariantes de Hoje' : 'Próximos Aniversários'
  );
  const digestLink = document.getElementById('open-digest');
  digestLink.href = buildWhatsappSendUrl(settings.myWhatsappDigits, digest);

  const groupLink = document.getElementById('open-group');
  groupLink.href = settings.whatsappGroupUrl || '${DEFAULT_WHATSAPP_GROUP_URL}';
  groupLink.onclick = async () => {
    try {
      await navigator.clipboard.writeText(digest);
      document.getElementById('status').textContent = 'Resumo copiado! Cole no grupo com Ctrl+V.';
    } catch {
      document.getElementById('status').textContent = 'Abrindo grupo do WhatsApp...';
    }
  };

  const listEl = document.getElementById('list');
  listEl.textContent = '';
  for (const { contact, days } of ranked.slice(0, 5)) {
    const row = document.createElement('div');
    row.className = 'row';
    const name = document.createElement('span');
    name.className = 'name';
    name.textContent = contact.name;
    const date = document.createElement('span');
    date.className = 'date';
    date.textContent = pad2(contact.birthDay) + '/' + pad2(contact.birthMonth) + (days === 0 ? ' HOJE' : ' (' + days + 'd)');
    row.appendChild(name);
    row.appendChild(date);
    listEl.appendChild(row);
  }

  document.getElementById('import-json').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!parsed || !Array.isArray(parsed.contacts)) throw new Error('inválido');
      await chrome.storage.local.set({ dataset: parsed });
      document.getElementById('status').textContent = parsed.contacts.length + ' contatos atualizados!';
      initPopup();
    } catch {
      document.getElementById('status').textContent = 'Arquivo JSON inválido.';
    }
  });
}

initPopup();
`;
}

function buildReadmeTxt(settings: ReminderSettings) {
  return `EXTENSÃO ANIVERSÁRIOS WHATSAPP (Chrome / Edge / Brave)
======================================================

Como instalar em 3 passos:
1. Extraia este arquivo .zip em uma pasta no seu computador (ex.: Documentos/Extensao-Aniversarios).
2. Abra o navegador em:
   - Chrome: chrome://extensions
   - Edge:   edge://extensions
   Ative a opção "Modo do desenvolvedor" (canto superior direito).
3. Clique em "Carregar sem compactação" (Load unpacked) e selecione a pasta extraída.

Pronto! Agora abra https://web.whatsapp.com :
- Você verá o botão "Aniversários" no canto inferior direito dentro do próprio WhatsApp Web.
- Clique em "Enviar lembrete para ${settings.myWhatsapp || '+55 81 8311-6811'}" para abrir a mensagem pronta.
- Clique em "Copiar aviso e abrir grupo" para copiar o resumo do dia e ir direto para o grupo (${DEFAULT_WHATSAPP_GROUP_URL}).
- Clique em "Parabéns" para abrir o chat do aniversariante já com o texto preenchido, ou em "Colar" para inserir no chat aberto.
- A extensão também mostra notificação diária automática às ${settings.reminderTime || '08:00'} (com o navegador aberto).

Para atualizar sua lista quando editar contatos no app:
- Baixe o arquivo "aniversarios-dados.json" na aba Extensão WhatsApp e importe clicando no ícone da extensão → "Atualizar lista (.json)".
`;
}

export function downloadExtensionZip(contacts: ContactRecord[], settings: ReminderSettings) {
  const dataset = buildExtensionDataJson(contacts, settings);
  const files: Array<[string, string]> = [
    ['manifest.json', buildManifestJson()],
    ['background.js', buildBackgroundJs()],
    ['content.js', buildContentJs()],
    ['styles.css', buildStylesCss()],
    ['popup.html', buildPopupHtml()],
    ['popup.js', buildPopupJs()],
    ['data.json', JSON.stringify(dataset, null, 2)],
    ['LEIA-ME.txt', buildReadmeTxt(settings)],
  ];

  const entries: ZipEntry[] = files.map(([name, text]) => ({
    name,
    content: encoder.encode(text),
  }));

  const blob = buildZipBlob(entries);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'extensao-aniversarios-whatsapp.zip';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadExtensionDataJson(contacts: ContactRecord[], settings: ReminderSettings) {
  const dataset = buildExtensionDataJson(contacts, settings);
  const blob = new Blob([JSON.stringify(dataset, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'aniversarios-dados.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
