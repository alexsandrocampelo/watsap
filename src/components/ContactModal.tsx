import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { CardStatus, ContactDraft, ContactRecord } from '../types';
import { FIELD_LIMITS } from '../types';
import { MONTHS_PT, sanitizeContactDraft } from '../utils/birthday';

interface ContactModalProps {
  open: boolean;
  editing: ContactRecord | null;
  onClose: () => void;
  onSave: (draft: ContactDraft, existingId?: string) => Promise<void>;
}

const CARD_STATUS_OPTIONS: CardStatus[] = ['PENDENTE', 'SIM', 'NÃO', 'SEM CARTÃO'];

export function ContactModal({ open, editing, onClose, onSave }: ContactModalProps) {
  const [name, setName] = useState('');
  const [birthDay, setBirthDay] = useState('');
  const [birthMonth, setBirthMonth] = useState('0');
  const [birthYear, setBirthYear] = useState('');
  const [phone, setPhone] = useState('');
  const [rolesText, setRolesText] = useState('');
  const [departmentsText, setDepartmentsText] = useState('');
  const [address, setAddress] = useState('');
  const [cardNumber, setCardNumber] = useState('');
  const [cardUpdated, setCardUpdated] = useState<CardStatus>('PENDENTE');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editing) {
      setName(editing.name);
      setBirthDay(editing.birthDay ? String(editing.birthDay) : '');
      setBirthMonth(String(editing.birthMonth || 0));
      setBirthYear(editing.birthYear ? String(editing.birthYear) : '');
      setPhone(editing.phone);
      setRolesText(editing.roles.join(', '));
      setDepartmentsText(editing.departments.join(', '));
      setAddress(editing.address);
      setCardNumber(editing.cardNumber);
      setCardUpdated(editing.cardUpdated);
      setNotes(editing.notes);
    } else {
      setName('');
      setBirthDay('');
      setBirthMonth('0');
      setBirthYear('');
      setPhone('');
      setRolesText('');
      setDepartmentsText('');
      setAddress('');
      setCardNumber('');
      setCardUpdated('PENDENTE');
      setNotes('');
    }
  }, [open, editing]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Informe o nome completo da pessoa.');
      return;
    }

    const dayNum = birthDay ? Number(birthDay) : 0;
    const monthNum = Number(birthMonth) || 0;
    const yearNum = birthYear ? Number(birthYear) : 0;

    if ((dayNum !== 0 && (dayNum < 1 || dayNum > 31)) || (dayNum > 0 && monthNum === 0)) {
      setError('Informe um dia válido (1 a 31) junto com o mês de aniversário.');
      return;
    }
    if (yearNum !== 0 && (yearNum < 1900 || yearNum > 2100)) {
      setError('O ano de nascimento deve estar entre 1900 e 2100 (ou deixe em branco).');
      return;
    }

    const draft = sanitizeContactDraft({
      name: trimmedName,
      birthDay: dayNum,
      birthMonth: monthNum,
      birthYear: yearNum,
      phone,
      roles: rolesText.split(',').map((s) => s.trim()).filter(Boolean),
      departments: departmentsText.split(',').map((s) => s.trim()).filter(Boolean),
      address,
      cardNumber,
      cardUpdated,
      notes,
      sourceRef: editing?.sourceRef || 'manual',
    });

    setSaving(true);
    setError('');
    try {
      await onSave(draft, editing?.id);
      onClose();
    } catch {
      setError('Não foi possível salvar o contato. Tente novamente.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contact-modal-title"
    >
      <div className="w-full max-w-xl bg-white border border-slate-200 rounded-xl shadow-lg max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <h2 id="contact-modal-title" className="text-base font-semibold text-slate-900">
            {editing ? 'Editar contato' : 'Novo contato na planilha'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            aria-label="Fechar janela"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-4">
          {error && (
            <div className="px-3.5 py-2.5 text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="c-name" className="block text-xs font-medium text-slate-700 mb-1.5">
              Nome completo
            </label>
            <input
              id="c-name"
              type="text"
              required
              maxLength={FIELD_LIMITS.nameMax}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex.: Maria de Fátima da Silva"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="c-day" className="block text-xs font-medium text-slate-700 mb-1.5">
                Dia
              </label>
              <input
                id="c-day"
                type="number"
                min={1}
                max={31}
                value={birthDay}
                onChange={(e) => setBirthDay(e.target.value)}
                placeholder="Ex.: 25"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>

            <div>
              <label htmlFor="c-month" className="block text-xs font-medium text-slate-700 mb-1.5">
                Mês
              </label>
              <select
                id="c-month"
                value={birthMonth}
                onChange={(e) => setBirthMonth(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              >
                <option value="0">Sem mês</option>
                {MONTHS_PT.map((label, idx) => (
                  <option key={label} value={String(idx + 1)}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="c-year" className="block text-xs font-medium text-slate-700 mb-1.5">
                Ano (opcional)
              </label>
              <input
                id="c-year"
                type="number"
                min={1900}
                max={2100}
                value={birthYear}
                onChange={(e) => setBirthYear(e.target.value)}
                placeholder="Ex.: 1984"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="c-phone" className="block text-xs font-medium text-slate-700 mb-1.5">
                Telefone / WhatsApp
              </label>
              <input
                id="c-phone"
                type="tel"
                maxLength={FIELD_LIMITS.phoneMax}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Ex.: (81) 98871-9344"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>
            <div>
              <label htmlFor="c-card-status" className="block text-xs font-medium text-slate-700 mb-1.5">
                Cartão atualizado
              </label>
              <select
                id="c-card-status"
                value={cardUpdated}
                onChange={(e) => setCardUpdated(e.target.value as CardStatus)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              >
                {CARD_STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="c-dept" className="block text-xs font-medium text-slate-700 mb-1.5">
                Departamento(s)
              </label>
              <input
                id="c-dept"
                type="text"
                value={departmentsText}
                onChange={(e) => setDepartmentsText(e.target.value)}
                placeholder="Separe por vírgula (ex.: EBD, Coral)"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>
            <div>
              <label htmlFor="c-role" className="block text-xs font-medium text-slate-700 mb-1.5">
                Função / Cargo
              </label>
              <input
                id="c-role"
                type="text"
                value={rolesText}
                onChange={(e) => setRolesText(e.target.value)}
                placeholder="Ex.: Dirigente, Secretária"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor="c-address" className="block text-xs font-medium text-slate-700 mb-1.5">
                Endereço
              </label>
              <input
                id="c-address"
                type="text"
                maxLength={FIELD_LIMITS.addressMax}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Rua, número, bairro, cidade"
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>
            <div>
              <label htmlFor="c-card" className="block text-xs font-medium text-slate-700 mb-1.5">
                Nº do cartão
              </label>
              <input
                id="c-card"
                type="text"
                maxLength={FIELD_LIMITS.cardNumberMax}
                value={cardNumber}
                onChange={(e) => setCardNumber(e.target.value)}
                placeholder="Ex.: 2124895"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600"
              />
            </div>
          </div>

          <div>
            <label htmlFor="c-notes" className="block text-xs font-medium text-slate-700 mb-1.5">
              Observações
            </label>
            <textarea
              id="c-notes"
              rows={2}
              maxLength={FIELD_LIMITS.notesMax}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Anotações úteis para o lembrete"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 resize-none"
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
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {saving ? 'Salvando...' : editing ? 'Salvar alterações' : 'Adicionar contato'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
