import { CheckCircle2, Download, FileJson, MessageCircle, Puzzle } from 'lucide-react';
import type { ContactRecord, ReminderSettings } from '../types';
import { PDF_UNIQUE_LEADERS_COUNT } from '../data/pdfLeadersSeed';
import {
  DEFAULT_WHATSAPP_GROUP_URL,
  formatBirthdayDate,
  formatCountdownLabel,
  getDaysUntilBirthday,
} from '../utils/birthday';
import { downloadExtensionDataJson, downloadExtensionZip } from '../utils/extensionBuilder';

interface ExtensionViewProps {
  contacts: ContactRecord[];
  settings: ReminderSettings;
  onNotify: (text: string, kind?: 'ok' | 'err') => void;
}

export function ExtensionView({ contacts, settings, onNotify }: ExtensionViewProps) {
  const now = new Date();
  const includedCount = contacts.length > 0 ? contacts.length : PDF_UNIQUE_LEADERS_COUNT;
  const targetPhone = settings.myWhatsapp || '+55 81 8311-6811';

  const previewList = [...contacts]
    .map((c) => ({ c, days: getDaysUntilBirthday(c, now) }))
    .filter((x): x is { c: ContactRecord; days: number } => x.days !== null)
    .sort((a, b) => a.days - b.days)
    .slice(0, 3);

  function handleDownloadZip() {
    downloadExtensionZip(contacts, settings);
    onNotify('Extensão pronta! Extraia o .zip e carregue em chrome://extensions.', 'ok');
  }

  function handleDownloadJson() {
    downloadExtensionDataJson(contacts, settings);
    onNotify('Arquivo aniversarios-dados.json baixado para atualizar sua extensão.', 'ok');
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      <div className="lg:col-span-2 space-y-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex items-start gap-4">
            <div className="w-11 h-11 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
              <Puzzle className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-lg font-semibold text-slate-900">
                Extensão direta para o WhatsApp Web
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Instale no Chrome, Edge ou Brave e tenha o painel de aniversariantes funcionando <strong>dentro do próprio WhatsApp Web</strong> — sem precisar de API paga ou chaves secretas.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border border-slate-200 rounded-lg p-4 bg-slate-50/70 text-xs">
            <div>
              <div className="text-slate-500">Contatos incluídos</div>
              <div className="mt-1 font-mono font-semibold text-slate-900 tabular-nums">
                {includedCount} líderes
              </div>
            </div>
            <div>
              <div className="text-slate-500">Número de lembrete</div>
              <div className="mt-1 font-mono font-semibold text-slate-900 tabular-nums">
                {targetPhone}
              </div>
            </div>
            <div>
              <div className="text-slate-500">Aviso diário</div>
              <div className="mt-1 font-mono font-semibold text-slate-900 tabular-nums">
                {settings.reminderTime || '08:00'} (local)
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleDownloadZip}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Baixar extensão (.zip)
            </button>

            <button
              type="button"
              onClick={handleDownloadJson}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileJson className="w-4 h-4" />
              Atualizar só a lista (.json)
            </button>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="text-base font-semibold text-slate-900">Como instalar em 3 passos</h3>
          <ol className="divide-y divide-slate-100 text-sm text-slate-700">
            <li className="py-3 flex gap-3">
              <span className="font-mono text-xs font-semibold text-emerald-700 pt-0.5 w-5 shrink-0">
                01.
              </span>
              <div>
                <div className="font-medium text-slate-900">Extraia o arquivo .zip</div>
                <p className="text-xs text-slate-600 mt-0.5">
                  Salve a pasta <span className="font-mono">extensao-aniversarios-whatsapp</span> em um local fixo no computador (por exemplo, em Documentos).
                </p>
              </div>
            </li>
            <li className="py-3 flex gap-3">
              <span className="font-mono text-xs font-semibold text-emerald-700 pt-0.5 w-5 shrink-0">
                02.
              </span>
              <div>
                <div className="font-medium text-slate-900">Abra as extensões do navegador</div>
                <p className="text-xs text-slate-600 mt-0.5">
                  Acesse <span className="font-mono text-slate-900">chrome://extensions</span> (ou <span className="font-mono text-slate-900">edge://extensions</span>) e ative <strong>Modo do desenvolvedor</strong> no canto superior direito.
                </p>
              </div>
            </li>
            <li className="py-3 flex gap-3">
              <span className="font-mono text-xs font-semibold text-emerald-700 pt-0.5 w-5 shrink-0">
                03.
              </span>
              <div>
                <div className="font-medium text-slate-900">Carregue a pasta e abra o WhatsApp Web</div>
                <p className="text-xs text-slate-600 mt-0.5">
                  Clique em <strong>Carregar sem compactação</strong>, escolha a pasta extraída e abra <span className="font-mono text-slate-900">web.whatsapp.com</span>. O botão <strong>Aniversários</strong> aparecerá no canto inferior direito.
                </p>
              </div>
            </li>
          </ol>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h3 className="text-base font-semibold text-slate-900">O que a extensão faz dentro do WhatsApp</h3>
          <ul className="space-y-2 text-sm text-slate-600">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <span>Mostra os aniversariantes de hoje e dos próximos dias sem sair do WhatsApp Web.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <span>Abre a conversa com <strong>{targetPhone}</strong> já com o resumo de lembrete preenchido.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <span>
                Copia o aviso do dia e abre direto seu grupo:{' '}
                <a
                  href={DEFAULT_WHATSAPP_GROUP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-emerald-700 hover:underline font-medium break-all"
                >
                  {DEFAULT_WHATSAPP_GROUP_URL}
                </a>
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <span>Permite clicar em <strong>Colar</strong> para preencher a mensagem de parabéns direto na caixa de texto do chat aberto, ou <strong>Parabéns</strong> para abrir o contato automaticamente.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <span>Envia notificação diária automática às <strong>{settings.reminderTime || '08:00'}</strong> enquanto o navegador estiver aberto.</span>
            </li>
          </ul>
        </section>
      </div>

      {/* Prévia visual do widget injetado no WhatsApp Web */}
      <aside className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="text-xs font-medium text-slate-500">Prévia dentro do WhatsApp Web</div>
        <div className="border border-slate-300 rounded-xl overflow-hidden bg-slate-50">
          <div className="px-3.5 py-2.5 bg-white border-b border-slate-200">
            <div className="text-xs font-semibold text-slate-900">Aniversários</div>
            <div className="text-[11px] text-slate-500">
              {settings.organizationTitle || 'Jardim Paulista Centro'}
            </div>
          </div>

          <div className="p-3 space-y-2.5">
            <div className="w-full py-2 px-2.5 rounded-lg bg-emerald-700 text-white text-[11px] font-medium text-center">
              Enviar lembrete para {targetPhone}
            </div>

            <div className="divide-y divide-slate-200 bg-white border border-slate-200 rounded-lg">
              {(previewList.length > 0
                ? previewList
                : [
                    {
                      c: {
                        name: 'Paulo Fernando Pereira da Costa',
                        birthDay: 25,
                        birthMonth: 12,
                        departments: ['CEAD'],
                      },
                      days: 2,
                    },
                    {
                      c: {
                        name: 'Rochelane Belo Pereira da Silva',
                        birthDay: 13,
                        birthMonth: 1,
                        departments: ['Comissão'],
                      },
                      days: 21,
                    },
                  ]
              ).map(({ c, days }) => (
                <div key={c.name} className="px-2.5 py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11.5px] font-semibold text-slate-900 truncate">
                      {c.name}
                    </div>
                    <div className="text-[10.5px] text-slate-500 font-mono tabular-nums truncate">
                      {formatBirthdayDate(
                        { birthDay: c.birthDay, birthMonth: c.birthMonth, birthYear: 0 },
                        false,
                      )}{' '}
                      · {formatCountdownLabel(days)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="px-2 py-1 text-[10px] font-medium bg-white border border-slate-300 rounded text-slate-700">
                      Colar
                    </span>
                    <span className="px-2 py-1 text-[10px] font-medium bg-emerald-50 border border-emerald-200 rounded text-emerald-800">
                      Parabéns
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <div className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg">
            <MessageCircle className="w-3.5 h-3.5" />
            Aniversários ({previewList.filter((x) => x.days <= 7).length})
          </div>
        </div>
      </aside>
    </div>
  );
}
