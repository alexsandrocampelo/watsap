import { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Download,
  MessageCircle,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { ContactDraft, ContactRecord, ReminderSettings } from '../types';
import {
  exportContactsToXlsx,
  formatBirthdayDate,
  formatCountdownLabel,
  formatDisplayPhone,
  getDataWarnings,
  getDaysUntilBirthday,
  getMonthName,
  MONTHS_PT,
  parseSpreadsheetFile,
  renderContactMessage,
} from '../utils/birthday';
import type { WhatsappPayload } from './WhatsappPreviewModal';

interface SpreadsheetViewProps {
  contacts: ContactRecord[];
  settings: ReminderSettings;
  initialReviewOnly: boolean;
  onAddContact: () => void;
  onEditContact: (contact: ContactRecord) => void;
  onDeleteContact: (id: string) => Promise<void>;
  onImportDrafts: (drafts: ContactDraft[]) => Promise<number>;
  onLoadPdfSeed: () => Promise<void>;
  onOpenWhatsapp: (payload: WhatsappPayload) => void;
  seeding: boolean;
  onNotify: (text: string, kind?: 'ok' | 'err') => void;
}

export function SpreadsheetView({
  contacts,
  settings,
  initialReviewOnly,
  onAddContact,
  onEditContact,
  onDeleteContact,
  onImportDrafts,
  onLoadPdfSeed,
  onOpenWhatsapp,
  seeding,
  onNotify,
}: SpreadsheetViewProps) {
  const [search, setSearch] = useState('');
  const [monthFilter, setMonthFilter] = useState<string>('all');
  const [deptFilter, setDeptFilter] = useState<string>('all');
  const [reviewOnly, setReviewOnly] = useState<boolean>(initialReviewOnly);
  const [importing, setImporting] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const now = new Date();

  const allDepartments = useMemo(() => {
    const set = new Set<string>();
    for (const c of contacts) {
      for (const d of c.departments) {
        if (d) set.add(d);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [contacts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contacts
      .filter((c) => {
        if (monthFilter !== 'all') {
          if (monthFilter === 'none') {
            if (c.birthMonth > 0) return false;
          } else if (c.birthMonth !== Number(monthFilter)) {
            return false;
          }
        }
        if (deptFilter !== 'all' && !c.departments.includes(deptFilter)) return false;
        if (reviewOnly && getDataWarnings(c).length === 0) return false;
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          c.departments.join(' ').toLowerCase().includes(q) ||
          c.roles.join(' ').toLowerCase().includes(q) ||
          c.cardNumber.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const da = getDaysUntilBirthday(a, now);
        const db = getDaysUntilBirthday(b, now);
        if (da === null && db === null) return a.name.localeCompare(b.name);
        if (da === null) return 1;
        if (db === null) return -1;
        return da - db || a.name.localeCompare(b.name);
      });
  }, [contacts, search, monthFilter, deptFilter, reviewOnly]);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImporting(true);
    try {
      const drafts = await parseSpreadsheetFile(file);
      if (drafts.length === 0) {
        onNotify('Nenhuma linha com nome foi encontrada nesse arquivo.', 'err');
      } else {
        const added = await onImportDrafts(drafts);
        onNotify(`${added} contato(s) importado(s) da planilha.`, 'ok');
      }
    } catch {
      onNotify('Não foi possível ler o arquivo. Envie um .xlsx, .xls ou .csv válido.', 'err');
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col gap-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar nome, departamento, telefone ou cartão..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={importing}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <Upload className="w-3.5 h-3.5" />
              {importing ? 'Importando...' : 'Importar Excel/CSV'}
            </button>

            <button
              type="button"
              disabled={contacts.length === 0}
              onClick={() => exportContactsToXlsx(contacts, 'aniversariantes-lideres.xlsx')}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar .xlsx
            </button>

            {contacts.length === 0 && (
              <button
                type="button"
                disabled={seeding}
                onClick={onLoadPdfSeed}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                {seeding ? 'Carregando...' : 'Carregar PDF (44 líderes)'}
              </button>
            )}

            <button
              type="button"
              onClick={onAddContact}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Novo contato
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
          <select
            aria-label="Filtrar por mês"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
          >
            <option value="all">Todos os meses</option>
            {MONTHS_PT.map((m, idx) => (
              <option key={m} value={String(idx + 1)}>
                {m}
              </option>
            ))}
            <option value="none">Sem data</option>
          </select>

          <select
            aria-label="Filtrar por departamento"
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
          >
            <option value="all">Todos os departamentos</option>
            {allDepartments.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setReviewOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              reviewOnly
                ? 'bg-amber-50 text-amber-800 border-amber-300'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <AlertCircle className="w-3.5 h-3.5" />
            Somente para revisar
          </button>

          <span className="ml-auto text-xs text-slate-500 font-mono tabular-nums">
            {filtered.length} de {contacts.length}
          </span>
        </div>
      </div>

      {/* Data table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[820px]">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-medium text-slate-600">
                <th className="py-3 px-4">Nome</th>
                <th className="py-3 px-4">Aniversário</th>
                <th className="py-3 px-4">Próximo</th>
                <th className="py-3 px-4">Departamento / Função</th>
                <th className="py-3 px-4">Telefone</th>
                <th className="py-3 px-4">Cartão</th>
                <th className="py-3 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 px-4 text-center text-sm text-slate-500">
                    {contacts.length === 0
                      ? 'Nenhum contato cadastrado. Carregue a planilha do PDF ou importe um arquivo Excel/CSV.'
                      : 'Nenhum contato corresponde aos filtros atuais.'}
                  </td>
                </tr>
              ) : (
                filtered.map((contact) => {
                  const days = getDaysUntilBirthday(contact, now);
                  const warnings = getDataWarnings(contact);
                  const isConfirming = confirmDeleteId === contact.id;

                  return (
                    <tr key={contact.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-2.5 px-4 align-top">
                        <div className="font-medium text-slate-900">{contact.name}</div>
                        {warnings.length > 0 && (
                          <div className="text-xs text-amber-700 mt-0.5">{warnings.join(' · ')}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-4 align-top font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                        <div>{formatBirthdayDate(contact, true)}</div>
                        <div className="font-sans text-slate-500 mt-0.5">
                          {getMonthName(contact.birthMonth)}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 align-top font-mono text-xs tabular-nums whitespace-nowrap">
                        <span
                          className={
                            days === 0
                              ? 'text-emerald-700 font-semibold'
                              : days !== null && days <= 7
                                ? 'text-amber-700 font-medium'
                                : 'text-slate-600'
                          }
                        >
                          {formatCountdownLabel(days)}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 align-top text-xs text-slate-700 max-w-[230px]">
                        <div className="font-medium text-slate-800 truncate">
                          {contact.departments.join(', ') || '—'}
                        </div>
                        <div className="text-slate-500 truncate mt-0.5">
                          {contact.roles.join(', ') || '—'}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 align-top font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                        {formatDisplayPhone(contact.phone)}
                      </td>
                      <td className="py-2.5 px-4 align-top text-xs text-slate-600 whitespace-nowrap">
                        <div className="font-mono tabular-nums">{contact.cardNumber || '—'}</div>
                        <div className="text-slate-500 mt-0.5">{contact.cardUpdated}</div>
                      </td>
                      <td className="py-2.5 px-4 align-top text-right whitespace-nowrap">
                        {isConfirming ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={async () => {
                                await onDeleteContact(contact.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2.5 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-md cursor-pointer"
                            >
                              Excluir
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-md cursor-pointer"
                            >
                              Não
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                onOpenWhatsapp({
                                  title: `Parabéns para ${contact.name}`,
                                  subtitle: contact.phone
                                    ? `WhatsApp: ${formatDisplayPhone(contact.phone)}`
                                    : 'Sem número cadastrado — escolha ao abrir',
                                  contactId: contact.id,
                                  contactName: contact.name,
                                  targetPhone: contact.phone,
                                  logType: 'greeting',
                                  message: renderContactMessage(
                                    settings.greetingTemplate,
                                    contact,
                                    settings,
                                    now,
                                  ),
                                })
                              }
                              title="Enviar parabéns no WhatsApp"
                              aria-label={`Enviar parabéns no WhatsApp para ${contact.name}`}
                              className="p-2 text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                            >
                              <MessageCircle className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onEditContact(contact)}
                              title="Editar contato"
                              aria-label={`Editar ${contact.name}`}
                              className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(contact.id)}
                              title="Excluir contato"
                              aria-label={`Excluir ${contact.name}`}
                              className="p-2 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
