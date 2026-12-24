import type { ContactRecord, ReminderSettings } from '../types';
import { DEFAULT_WHATSAPP_GROUP_URL, normalizeWhatsappDigits } from './birthday';

interface ScriptContactEntry {
  nome: string;
  dia: number;
  mes: number;
  ano: number;
  departamento: string;
  telefone: string;
  waDigits: string;
}

export function buildAppsScriptCode(
  contacts: ContactRecord[],
  settings: ReminderSettings,
  recipientEmail: string,
): string {
  const email = recipientEmail.trim() || 'alexsandroinformacoes@gmail.com';
  const org = settings.organizationTitle || 'Jardim Paulista Centro';
  const timezone = settings.timezone || 'America/Recife';
  const leadDays = settings.leadDays.length ? settings.leadDays : [0, 1, 3];
  const [hourStr = '08', minStr = '00'] = (settings.reminderTime || '08:00').split(':');
  const triggerHour = Math.max(0, Math.min(23, Number(hourStr) || 8));
  const triggerMin = Math.max(0, Math.min(59, Number(minStr) || 0));

  const list: ScriptContactEntry[] = contacts
    .filter((c) => c.birthDay > 0 && c.birthMonth > 0)
    .map((c) => ({
      nome: c.name,
      dia: c.birthDay,
      mes: c.birthMonth,
      ano: c.birthYear || 0,
      departamento: c.departments.join(', ') || 'Liderança',
      telefone: c.phone || '',
      waDigits: normalizeWhatsappDigits(
        c.phone,
        settings.defaultCountryCode || '55',
        settings.defaultAreaCode || '81',
      ),
    }))
    .sort((a, b) => a.mes - b.mes || a.dia - b.dia || a.nome.localeCompare(b.nome));

  return [
    '// =====================================================================',
    `// Lembretes automáticos de aniversário — ${org}`,
    `// Envia todos os dias para: ${email} (sem precisar abrir o site)`,
    '//',
    '// COMO ATIVAR UMA ÚNICA VEZ:',
    '// 1. Acesse https://script.google.com e clique em "Novo projeto".',
    '// 2. Apague o código inicial, cole tudo abaixo e clique em Salvar.',
    '// 3. No menu superior, selecione "instalarGatilhoDiario" e clique em Executar.',
    '// 4. Aceite a permissão da sua própria conta Google.',
    '// Pronto! Todos os dias você receberá o e-mail automaticamente.',
    '// =====================================================================',
    '',
    `var DESTINO_EMAIL = ${JSON.stringify(email)};`,
    `var ORGANIZACAO = ${JSON.stringify(org)};`,
    `var GRUPO_WHATSAPP_URL = ${JSON.stringify(DEFAULT_WHATSAPP_GROUP_URL)};`,
    `var FUSO_HORARIO = ${JSON.stringify(timezone)};`,
    `var ANTECEDENCIAS_DIAS = ${JSON.stringify(leadDays)};`,
    `var HORA_ENVIO = ${triggerHour};`,
    `var MINUTO_ENVIO = ${triggerMin};`,
    `var ANIVERSARIANTES = ${JSON.stringify(list, null, 2)};`,
    '',
    'function diasAteAniversario_(dia, mes, anoHoje, mesHoje, diaHoje) {',
    '  var hojeUtc = Date.UTC(anoHoje, mesHoje - 1, diaHoje);',
    '  var maxDiaEsteAno = new Date(Date.UTC(anoHoje, mes, 0)).getUTCDate();',
    '  var alvoUtc = Date.UTC(anoHoje, mes - 1, Math.min(dia, maxDiaEsteAno));',
    '  if (alvoUtc < hojeUtc) {',
    '    var maxDiaProximo = new Date(Date.UTC(anoHoje + 1, mes, 0)).getUTCDate();',
    '    alvoUtc = Date.UTC(anoHoje + 1, mes - 1, Math.min(dia, maxDiaProximo));',
    '  }',
    '  return Math.round((alvoUtc - hojeUtc) / 86400000);',
    '}',
    '',
    'function pad2_(n) {',
    '  return (n < 10 ? "0" : "") + n;',
    '}',
    '',
    'function verificarEEnviarAniversarios() {',
    '  var agora = new Date();',
    '  var anoHoje = Number(Utilities.formatDate(agora, FUSO_HORARIO, "yyyy"));',
    '  var mesHoje = Number(Utilities.formatDate(agora, FUSO_HORARIO, "MM"));',
    '  var diaHoje = Number(Utilities.formatDate(agora, FUSO_HORARIO, "dd"));',
    '',
    '  var encontrados = [];',
    '  for (var i = 0; i < ANIVERSARIANTES.length; i++) {',
    '    var c = ANIVERSARIANTES[i];',
    '    var dias = diasAteAniversario_(c.dia, c.mes, anoHoje, mesHoje, diaHoje);',
    '    if (ANTECEDENCIAS_DIAS.indexOf(dias) !== -1) {',
    '      encontrados.push({ contato: c, dias: dias });',
    '    }',
    '  }',
    '',
    '  if (encontrados.length === 0) {',
    '    return;',
    '  }',
    '',
    '  encontrados.sort(function (a, b) {',
    '    return a.dias - b.dias || a.contato.nome.localeCompare(b.contato.nome);',
    '  });',
    '',
    '  var linhas = [',
    '    "Lembrete automático de aniversários (" + pad2_(diaHoje) + "/" + pad2_(mesHoje) + "/" + anoHoje + ")",',
    '    ORGANIZACAO,',
    '    ""',
    '  ];',
    '',
    '  for (var j = 0; j < encontrados.length; j++) {',
    '    var item = encontrados[j];',
    '    var p = item.contato;',
    '    var prazo = item.dias === 0 ? "HOJE" : item.dias === 1 ? "Amanhã" : "Em " + item.dias + " dias";',
    '    linhas.push("• " + prazo + " (" + pad2_(p.dia) + "/" + pad2_(p.mes) + ") — " + p.nome + " (" + p.departamento + ")");',
    '    if (p.telefone) linhas.push("  Telefone: " + p.telefone);',
    '    if (p.waDigits) {',
    '      var primeiro = p.nome.split(/\\s+/)[0] || p.nome;',
    '      var msg = encodeURIComponent("Feliz aniversário, " + primeiro + "! Que Deus abençoe grandemente sua vida e seu ministério!");',
    '      linhas.push("  Enviar parabéns no WhatsApp: https://wa.me/" + p.waDigits + "?text=" + msg);',
    '    }',
    '    linhas.push("");',
    '  }',
    '',
    '  linhas.push("Abrir grupo do WhatsApp: " + GRUPO_WHATSAPP_URL);',
    '',
    '  var assunto = "🎂 " + encontrados.length + " lembrete(s) de aniversário — " + ORGANIZACAO;',
    '  MailApp.sendEmail({',
    '    to: DESTINO_EMAIL,',
    '    subject: assunto,',
    '    body: linhas.join("\\n")',
    '  });',
    '}',
    '',
    'function testarEnvioAgora() {',
    '  MailApp.sendEmail({',
    '    to: DESTINO_EMAIL,',
    '    subject: "Teste automático ativo — " + ORGANIZACAO,',
    '    body: "Seu lembrete automático de aniversários foi ativado com sucesso! Total de contatos monitorados: " + ANIVERSARIANTES.length + "."',
    '  });',
    '}',
    '',
    'function instalarGatilhoDiario() {',
    '  var gatilhos = ScriptApp.getProjectTriggers();',
    '  for (var i = 0; i < gatilhos.length; i++) {',
    '    if (gatilhos[i].getHandlerFunction() === "verificarEEnviarAniversarios") {',
    '      ScriptApp.deleteTrigger(gatilhos[i]);',
    '    }',
    '  }',
    '',
    '  ScriptApp.newTrigger("verificarEEnviarAniversarios")',
    '    .timeBased()',
    '    .everyDays(1)',
    '    .atHour(HORA_ENVIO)',
    '    .nearMinute(MINUTO_ENVIO)',
    '    .inTimezone(FUSO_HORARIO)',
    '    .create();',
    '',
    '  testarEnvioAgora();',
    '}',
    '',
  ].join('\n');
}

export function downloadAppsScriptFile(code: string) {
  const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'aniversarios-automatico.gs';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
