import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  Bell,
  CalendarDays,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Puzzle,
  Table2,
  X,
} from 'lucide-react';
import {
  auth,
  clearGmailAccessToken,
  db,
  getGmailAccessToken,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './firebase';
import type {
  ActiveView,
  ContactDraft,
  ContactRecord,
  ReminderChannel,
  ReminderLog,
  ReminderLogType,
  ReminderSettings,
  ServerWhatsappStatus,
} from './types';
import { buildUniquePdfLeaders, PDF_UNIQUE_LEADERS_COUNT } from './data/pdfLeadersSeed';
import {
  buildDefaultSettings,
  formatBirthdayDate,
  getDaysUntilBirthday,
  sanitizeContactDraft,
} from './utils/birthday';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ContactModal } from './components/ContactModal';
import { WhatsappPreviewModal, type WhatsappPayload } from './components/WhatsappPreviewModal';
import { EmailConfirmModal, type EmailConfirmPayload } from './components/EmailConfirmModal';
import { OverviewView } from './components/OverviewView';
import { SpreadsheetView } from './components/SpreadsheetView';
import { CalendarView } from './components/CalendarView';
import { RemindersView } from './components/RemindersView';
import { ExtensionView } from './components/ExtensionView';
import { HistoryView } from './components/HistoryView';

const NAV_ITEMS: { id: ActiveView; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Visão Geral', icon: LayoutDashboard },
  { id: 'sheet', label: 'Planilha', icon: Table2 },
  { id: 'calendar', label: 'Calendário', icon: CalendarDays },
  { id: 'reminders', label: 'Lembretes', icon: Bell },
  { id: 'extension', label: 'Extensão', icon: Puzzle },
  { id: 'history', label: 'Histórico', icon: History },
];

const VIEW_TITLES: Record<ActiveView, string> = {
  overview: 'Visão Geral',
  sheet: 'Planilha de Aniversariantes',
  calendar: 'Calendário Mensal',
  reminders: 'Lembretes no WhatsApp',
  extension: 'Extensão para WhatsApp Web',
  history: 'Histórico de Envios',
};

function AppContent() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');

  const [activeView, setActiveView] = useState<ActiveView>('overview');
  const [sheetReviewOnly, setSheetReviewOnly] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [contacts, setContacts] = useState<ContactRecord[]>([]);
  const [contactsLoading, setContactsLoading] = useState(true);
  const [logs, setLogs] = useState<ReminderLog[]>([]);
  const [settings, setSettings] = useState<ReminderSettings>(() => buildDefaultSettings('local'));
  const [seeding, setSeeding] = useState(false);

  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<ContactRecord | null>(null);
  const [whatsappPayload, setWhatsappPayload] = useState<WhatsappPayload | null>(null);
  const [emailPayload, setEmailPayload] = useState<EmailConfirmPayload | null>(null);
  const [gmailToken, setGmailToken] = useState<string | null>(() => getGmailAccessToken());
  const defaultEmail = 'alexsandroinformacoes@gmail.com';
  const [toast, setToast] = useState<{ text: string; kind: 'ok' | 'err' } | null>(null);
  const [serverStatus, setServerStatus] = useState<ServerWhatsappStatus>({
    configured: false,
    provider: 'none',
    providerLabel: 'Nenhum provedor configurado',
    supportsGreetingContacts: false,
    cronConfigured: false,
    schedulerSynced: false,
    lastRunDate: null,
    lastRunStatus: null,
    lastRunMessage: null,
    lastRunCount: 0,
    nextScheduledLabel: null,
    emailConfigured: false,
    emailProvider: 'none',
    emailProviderLabel: 'Nenhum provedor de e-mail configurado',
    recipientEmail: defaultEmail,
    lastEmailStatus: null,
    lastEmailMessage: null,
    webhookConfigured: false,
    lastWebhookStatus: null,
    lastWebhookMessage: null,
    defaultScheduleArmed: true,
  });

  const notifiedTodayRef = useRef(false);

  function notify(text: string, kind: 'ok' | 'err' = 'ok') {
    setToast({ text, kind });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3500);
  }

  useEffect(() => {
    testConnection();
    fetch('/api/whatsapp/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data && typeof data.configured === 'boolean') {
          setServerStatus(data);
        }
      })
      .catch(() => {});

    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        setSettings(buildDefaultSettings(currentUser.uid));
        setGmailToken(getGmailAccessToken());
      } else {
        clearGmailAccessToken();
        setGmailToken(null);
        setEmailPayload(null);
        setContacts([]);
        setLogs([]);
        setContactsLoading(false);
      }
    });
    return unsub;
  }, []);

  const uid = user?.uid;

  useEffect(() => {
    if (!authReady || !uid) return;

    setContactsLoading(true);
    const contactsPath = `users/${uid}/contacts`;
    const contactsQuery = query(
      collection(db, contactsPath),
      where('ownerId', '==', uid),
      limit(500),
    );

    const unsubContacts = onSnapshot(
      contactsQuery,
      (snapshot) => {
        const list: ContactRecord[] = snapshot.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<ContactRecord, 'id'>),
        }));
        setContacts(list);
        setContactsLoading(false);
      },
      (error) => {
        setContactsLoading(false);
        handleFirestoreError(error, OperationType.LIST, contactsPath);
      },
    );

    const logsPath = `users/${uid}/reminderLogs`;
    const logsQuery = query(
      collection(db, logsPath),
      where('ownerId', '==', uid),
      limit(100),
    );

    const unsubLogs = onSnapshot(
      logsQuery,
      (snapshot) => {
        const list: ReminderLog[] = snapshot.docs
          .map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ReminderLog, 'id'>),
          }))
          .sort((a, b) => {
            const ta =
              a.createdAt && typeof a.createdAt === 'object' && 'toMillis' in a.createdAt
                ? a.createdAt.toMillis()
                : a.createdAt instanceof Date
                  ? a.createdAt.getTime()
                  : 0;
            const tb =
              b.createdAt && typeof b.createdAt === 'object' && 'toMillis' in b.createdAt
                ? b.createdAt.toMillis()
                : b.createdAt instanceof Date
                  ? b.createdAt.getTime()
                  : 0;
            return tb - ta;
          });
        setLogs(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, logsPath);
      },
    );

    const settingsRef = doc(db, 'users', uid, 'settings', 'preferences');
    getDoc(settingsRef)
      .then((snap) => {
        const defaults = buildDefaultSettings(uid);
        if (snap.exists()) {
          const data = snap.data() as Partial<ReminderSettings>;
          setSettings({
            ...defaults,
            ...data,
            myWhatsapp: data.myWhatsapp?.trim() ? data.myWhatsapp : defaults.myWhatsapp,
            autoDispatchEnabled:
              typeof data.autoDispatchEnabled === 'boolean'
                ? data.autoDispatchEnabled
                : defaults.autoDispatchEnabled,
            autoGreetContacts:
              typeof data.autoGreetContacts === 'boolean'
                ? data.autoGreetContacts
                : defaults.autoGreetContacts,
            timezone: data.timezone || defaults.timezone,
          });
        } else {
          setSettings(defaults);
        }
      })
      .catch((err) => {
        handleFirestoreError(err, OperationType.GET, settingsRef.path);
      });

    return () => {
      unsubContacts();
      unsubLogs();
    };
  }, [authReady, uid]);

  async function refreshServerStatus() {
    try {
      const headers: Record<string, string> = {};
      const token = await auth.currentUser?.getIdToken();
      if (token) headers.Authorization = `Bearer ${token}`;
      const r = await fetch('/api/whatsapp/status', { headers });
      if (r.ok) {
        const data = (await r.json()) as ServerWhatsappStatus;
        setServerStatus(data);
      }
    } catch {
      // Ignore transient status fetch errors
    }
  }

  async function syncScheduleToServer(nextSettings: ReminderSettings, list: ContactRecord[]) {
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) return;
      const r = await fetch('/api/whatsapp/schedule/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          myWhatsapp: nextSettings.myWhatsapp || '+55 81 8311-6811',
          recipientEmail: defaultEmail,
          organizationTitle: nextSettings.organizationTitle,
          reminderTime: nextSettings.reminderTime,
          leadDays: nextSettings.leadDays,
          reminderTemplate: nextSettings.reminderTemplate,
          greetingTemplate: nextSettings.greetingTemplate,
          defaultCountryCode: nextSettings.defaultCountryCode,
          defaultAreaCode: nextSettings.defaultAreaCode,
          autoDispatchEnabled: nextSettings.autoDispatchEnabled,
          autoGreetContacts: nextSettings.autoGreetContacts,
          timezone: nextSettings.timezone,
          contacts: list.map((c) => ({
            id: c.id,
            name: c.name,
            birthDay: c.birthDay,
            birthMonth: c.birthMonth,
            birthYear: c.birthYear,
            phone: c.phone,
            roles: c.roles,
            departments: c.departments,
          })),
        }),
      });
      if (r.ok) {
        const data = (await r.json()) as ServerWhatsappStatus;
        setServerStatus(data);
      }
    } catch {
      // Ignore transient sync errors
    }
  }

  useEffect(() => {
    if (!authReady || !uid || contactsLoading) return;
    syncScheduleToServer(settings, contacts);
  }, [authReady, uid, contactsLoading, contacts, settings]);

  // Optional local browser notification if today has birthdays
  useEffect(() => {
    if (!uid || contactsLoading || contacts.length === 0 || notifiedTodayRef.current) return;
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    const todayMatches = contacts.filter((c) => getDaysUntilBirthday(c) === 0);
    if (todayMatches.length > 0) {
      notifiedTodayRef.current = true;
      new Notification('Aniversário hoje!', {
        body: todayMatches.map((c) => `${c.name} (${formatBirthdayDate(c, false)})`).join(', '),
      });
    }
  }, [uid, contactsLoading, contacts]);

  const todayCount = useMemo(
    () => contacts.filter((c) => getDaysUntilBirthday(c) === 0).length,
    [contacts],
  );

  async function handleLogin() {
    setSigningIn(true);
    setAuthError('');
    try {
      const { accessToken } = await signInWithGoogle();
      setGmailToken(accessToken);
    } catch {
      setAuthError('Não foi possível entrar com o Google. Verifique se pop-ups estão permitidos.');
    } finally {
      setSigningIn(false);
    }
  }

  async function handleReconnectGmail(): Promise<string | null> {
    try {
      const { accessToken } = await signInWithGoogle();
      setGmailToken(accessToken);
      return accessToken;
    } catch {
      return null;
    }
  }

  async function handleSignOut() {
    clearGmailAccessToken();
    setGmailToken(null);
    setEmailPayload(null);
    await signOutUser();
  }

  async function handleSaveContact(draft: ContactDraft, existingId?: string) {
    if (!uid) return;
    const clean = sanitizeContactDraft(draft);
    if (existingId) {
      const path = `users/${uid}/contacts/${existingId}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'contacts', existingId), {
          name: clean.name,
          birthDay: clean.birthDay,
          birthMonth: clean.birthMonth,
          birthYear: clean.birthYear,
          phone: clean.phone,
          roles: clean.roles,
          departments: clean.departments,
          address: clean.address,
          cardNumber: clean.cardNumber,
          cardUpdated: clean.cardUpdated,
          notes: clean.notes,
          sourceRef: clean.sourceRef,
          updatedAt: serverTimestamp(),
        });
        notify('Contato atualizado na planilha.', 'ok');
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    } else {
      const path = `users/${uid}/contacts`;
      try {
        await addDoc(collection(db, path), {
          ownerId: uid,
          ...clean,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        notify('Contato adicionado à planilha.', 'ok');
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    }
  }

  async function handleDeleteContact(contactId: string) {
    if (!uid) return;
    const path = `users/${uid}/contacts/${contactId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'contacts', contactId));
      notify('Contato removido da planilha.', 'ok');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  async function handleImportDrafts(drafts: ContactDraft[]): Promise<number> {
    if (!uid || drafts.length === 0) return 0;
    const path = `users/${uid}/contacts`;
    const batch = writeBatch(db);
    let count = 0;

    for (const raw of drafts.slice(0, 200)) {
      const clean = sanitizeContactDraft(raw);
      const ref = doc(collection(db, path));
      batch.set(ref, {
        ownerId: uid,
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count += 1;
    }

    try {
      await batch.commit();
      return count;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  }

  async function handleLoadPdfSeed() {
    if (!uid || seeding) return;
    setSeeding(true);
    try {
      const leaders = buildUniquePdfLeaders();
      const added = await handleImportDrafts(leaders);
      const settingsRef = doc(db, 'users', uid, 'settings', 'preferences');
      const snap = await getDoc(settingsRef);
      const nextData = {
        myWhatsapp: settings.myWhatsapp || '+55 81 8311-6811',
        organizationTitle: settings.organizationTitle || 'Jardim Paulista Centro',
        reminderTime: settings.reminderTime || '08:00',
        leadDays: settings.leadDays || [0, 1, 3],
        reminderTemplate: settings.reminderTemplate,
        greetingTemplate: settings.greetingTemplate,
        monthlyTemplate: settings.monthlyTemplate,
        defaultCountryCode: settings.defaultCountryCode || '55',
        defaultAreaCode: settings.defaultAreaCode || '81',
        pdfSeeded: true,
        autoDispatchEnabled: settings.autoDispatchEnabled,
        autoGreetContacts: settings.autoGreetContacts,
        timezone: settings.timezone || 'America/Recife',
        updatedAt: serverTimestamp(),
      };
      if (snap.exists()) {
        await updateDoc(settingsRef, nextData);
      } else {
        await setDoc(settingsRef, { ownerId: uid, ...nextData });
      }
      setSettings((prev) => ({ ...prev, pdfSeeded: true }));
      notify(`${added} líderes carregados da planilha do PDF.`, 'ok');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}/contacts`);
    } finally {
      setSeeding(false);
    }
  }

  async function handleSaveSettings(next: Omit<ReminderSettings, 'ownerId' | 'updatedAt'>) {
    if (!uid) return;
    const settingsRef = doc(db, 'users', uid, 'settings', 'preferences');
    try {
      const snap = await getDoc(settingsRef);
      if (snap.exists()) {
        await updateDoc(settingsRef, { ...next, updatedAt: serverTimestamp() });
      } else {
        await setDoc(settingsRef, { ownerId: uid, ...next, updatedAt: serverTimestamp() });
      }
      setSettings({ ownerId: uid, ...next });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, settingsRef.path);
    }
  }

  async function handleLogSent(entry: {
    contactId: string;
    contactName: string;
    targetPhone: string;
    logType: ReminderLogType;
    channel: ReminderChannel;
    messagePreview: string;
    status: 'enviado' | 'aberto' | 'falha';
  }) {
    if (!uid) return;
    const path = `users/${uid}/reminderLogs`;
    try {
      await addDoc(collection(db, path), {
        ownerId: uid,
        contactId: entry.contactId.slice(0, 128),
        contactName: entry.contactName.slice(0, 140),
        targetPhone: entry.targetPhone.slice(0, 40),
        logType: entry.logType,
        channel: entry.channel,
        messagePreview: entry.messagePreview.slice(0, 1200),
        eventYear: new Date().getFullYear(),
        status: entry.status,
        createdAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }

  async function handleDeleteLog(logId: string) {
    if (!uid) return;
    const path = `users/${uid}/reminderLogs/${logId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'reminderLogs', logId));
      notify('Registro removido do histórico.', 'ok');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }

  async function handleServerSend(
    toDigits: string,
    message: string,
  ): Promise<{ ok: boolean; error?: string }> {
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) {
        return { ok: false, error: 'Sessão expirada. Entre novamente.' };
      }
      const response = await fetch('/api/whatsapp/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ to: toDigits, message }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        return { ok: false, error: data?.error || 'Falha ao enviar pelo servidor.' };
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'Erro de conexão com o servidor.' };
    }
  }

  async function handleDispatchNow(
    forceSendIfEmpty: boolean,
  ): Promise<{ ok: boolean; message?: string; error?: string }> {
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) return { ok: false, error: 'Sessão expirada. Entre novamente.' };
      await syncScheduleToServer(settings, contacts);
      const response = await fetch('/api/whatsapp/dispatch-now', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ forceSendIfEmpty }),
      });
      const data = await response.json().catch(() => ({}));
      if (data?.status) setServerStatus(data.status);
      if (!response.ok) {
        return { ok: false, error: data?.error || 'Falha ao disparar lembrete.' };
      }
      return { ok: true, message: data?.message };
    } catch {
      return { ok: false, error: 'Erro de conexão com o servidor.' };
    }
  }

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-sm text-slate-500">Carregando sistema...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <header className="px-6 py-4 bg-white border-b border-slate-200 flex items-center justify-between gap-8">
          <div className="text-base font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Aniversários WhatsApp
          </div>
          <button
            type="button"
            disabled={signingIn}
            onClick={handleLogin}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            {signingIn ? 'Entrando...' : 'Entrar com Google'}
          </button>
        </header>

        <main className="flex-1 flex items-center justify-center px-6 py-12">
          <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
            <div className="space-y-5">
              <div className="text-xs font-medium text-emerald-700">
                Cadastro de Líderes · Jardim Paulista Centro
              </div>
              <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-slate-900 leading-tight text-balance">
                Nunca mais perca o aniversário de ninguém da sua planilha
              </h1>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Gerencie os contatos importados do PDF, acompanhe quem faz aniversário nos próximos dias e envie lembretes e felicitações prontas direto no WhatsApp.
              </p>
              {authError && (
                <div className="px-3.5 py-2.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
                  {authError}
                </div>
              )}
              <button
                type="button"
                disabled={signingIn}
                onClick={handleLogin}
                className="inline-flex items-center gap-2.5 px-5 py-3 text-sm font-medium text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 shadow-sm rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                {signingIn ? 'Conectando conta...' : 'Continuar com Google'}
              </button>
              <p className="text-xs text-slate-500">
                Seus contatos e telefones ficam salvos de forma privada apenas na sua conta.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between text-xs font-medium text-slate-600">
                <span>Planilha pronta para importar</span>
                <span className="font-mono tabular-nums text-slate-900">
                  {PDF_UNIQUE_LEADERS_COUNT} líderes
                </span>
              </div>
              <div className="divide-y divide-slate-100 text-sm">
                {[
                  { name: 'Paulo Fernando Pereira da Costa', date: '25/12', dept: 'CEAD' },
                  { name: 'Rochelane Belo Pereira da Silva', date: '13/01', dept: 'Comissão · Adolesc.' },
                  { name: 'Victoria Ingrid Cunha Pereira', date: '16/01', dept: 'Grupo Jovem' },
                  { name: 'Adriana Henrique Gomes Alves', date: '08/02', dept: 'Obreiro · EBD · Jovens' },
                ].map((item) => (
                  <div key={item.name} className="px-5 py-3 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="font-medium text-slate-900 truncate">{item.name}</div>
                      <div className="text-xs text-slate-500 mt-0.5">{item.dept}</div>
                    </div>
                    <span className="font-mono text-xs tabular-nums text-slate-700 shrink-0">
                      {item.date}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-60 shrink-0 flex-col bg-white border-r border-slate-200 sticky top-0 h-screen">
        <div className="px-5 h-16 border-b border-slate-200 flex items-center">
          <span className="text-base font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            Aniversários WhatsApp
          </span>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
            const active = activeView === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setActiveView(id);
                  if (id === 'sheet') setSheetReviewOnly(false);
                }}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4" />
                  {label}
                </span>
                {id === 'overview' && todayCount > 0 && (
                  <span className="font-mono text-xs tabular-nums text-emerald-700 font-semibold">
                    {todayCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-2.5">
          <div className="text-xs text-slate-500 truncate" title={user.email || ''}>
            {user.displayName || user.email}
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sair da conta
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-white h-full flex flex-col border-r border-slate-200">
            <div className="px-5 h-16 border-b border-slate-200 flex items-center justify-between">
              <span className="text-base font-semibold text-slate-900 whitespace-nowrap">
                Aniversários WhatsApp
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg"
                aria-label="Fechar menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
                const active = activeView === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      setActiveView(id);
                      if (id === 'sheet') setSheetReviewOnly(false);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-emerald-50 text-emerald-800'
                        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {label}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-slate-200">
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sair da conta
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 text-slate-600 hover:bg-slate-100 rounded-lg"
              aria-label="Abrir menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-base sm:text-lg font-semibold text-slate-900 truncate">
              {VIEW_TITLES[activeView]}
            </h1>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingContact(null);
              setContactModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Novo contato
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1280px] w-full mx-auto">
          {activeView === 'overview' && (
            <OverviewView
              contacts={contacts}
              settings={settings}
              logs={logs}
              loading={contactsLoading}
              defaultEmail={defaultEmail}
              onOpenWhatsapp={(payload) => setWhatsappPayload(payload)}
              onOpenEmail={(payload) => setEmailPayload(payload)}
              onEditContact={(c) => {
                setEditingContact(c);
                setContactModalOpen(true);
              }}
              onGoToSheet={(reviewOnly) => {
                setSheetReviewOnly(Boolean(reviewOnly));
                setActiveView('sheet');
              }}
              onGoToReminders={() => setActiveView('reminders')}
              onLoadPdfSeed={handleLoadPdfSeed}
              seeding={seeding}
            />
          )}

          {activeView === 'sheet' && (
            <SpreadsheetView
              key={sheetReviewOnly ? 'review' : 'all'}
              contacts={contacts}
              settings={settings}
              initialReviewOnly={sheetReviewOnly}
              onAddContact={() => {
                setEditingContact(null);
                setContactModalOpen(true);
              }}
              onEditContact={(c) => {
                setEditingContact(c);
                setContactModalOpen(true);
              }}
              onDeleteContact={handleDeleteContact}
              onImportDrafts={handleImportDrafts}
              onLoadPdfSeed={handleLoadPdfSeed}
              onOpenWhatsapp={(payload) => setWhatsappPayload(payload)}
              seeding={seeding}
              onNotify={notify}
            />
          )}

          {activeView === 'calendar' && (
            <CalendarView
              contacts={contacts}
              settings={settings}
              defaultEmail={defaultEmail}
              onOpenWhatsapp={(payload) => setWhatsappPayload(payload)}
              onOpenEmail={(payload) => setEmailPayload(payload)}
              onEditContact={(c) => {
                setEditingContact(c);
                setContactModalOpen(true);
              }}
            />
          )}

          {activeView === 'reminders' && (
            <RemindersView
              settings={settings}
              contacts={contacts}
              serverStatus={serverStatus}
              defaultEmail={defaultEmail}
              gmailConnected={Boolean(gmailToken)}
              onReconnectGmail={handleReconnectGmail}
              onOpenEmail={(payload) => setEmailPayload(payload)}
              onSaveSettings={handleSaveSettings}
              onServerSend={handleServerSend}
              onDispatchNow={handleDispatchNow}
              onRefreshStatus={refreshServerStatus}
              onNotify={notify}
            />
          )}

          {activeView === 'extension' && (
            <ExtensionView
              contacts={contacts}
              settings={settings}
              onNotify={notify}
            />
          )}

          {activeView === 'history' && (
            <HistoryView logs={logs} onDeleteLog={handleDeleteLog} />
          )}
        </main>
      </div>

      {/* Modals */}
      <ContactModal
        open={contactModalOpen}
        editing={editingContact}
        onClose={() => {
          setContactModalOpen(false);
          setEditingContact(null);
        }}
        onSave={handleSaveContact}
      />

      <WhatsappPreviewModal
        payload={whatsappPayload}
        settings={settings}
        serverStatus={serverStatus}
        onClose={() => setWhatsappPayload(null)}
        onLogSent={handleLogSent}
        onServerSend={handleServerSend}
      />

      <EmailConfirmModal
        payload={emailPayload}
        accessToken={gmailToken}
        onReconnectGmail={handleReconnectGmail}
        onClose={() => setEmailPayload(null)}
        onLogSent={handleLogSent}
        onNotify={notify}
      />

      {/* Toast */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 px-4 py-2.5 text-sm font-medium rounded-lg border shadow-sm transition-opacity ${
            toast.kind === 'ok'
              ? 'bg-white border-emerald-200 text-emerald-800'
              : 'bg-white border-red-200 text-red-800'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
