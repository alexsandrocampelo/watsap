import type { ContactDraft } from '../types';

export interface PdfLeaderRoleRow {
  seq: string;
  name: string;
  role: string;
  department: string;
  birthDay: number;
  birthMonth: number;
  birthYear: number;
  phone: string;
  address: string;
  cardNumber: string;
  cardUpdated: 'SIM' | 'NÃO' | 'SEM CARTÃO' | 'PENDENTE';
}

// Todos os 51 registros extraídos da planilha enviada:
// CADASTRO E ANIVERSÁRIO - LÍDERES (JARDIM PAULISTA CENTRO) - 2025
export const PDF_ROLE_ROWS: PdfLeaderRoleRow[] = [
  { seq: '1', name: 'José Cláudio', role: 'Coordenador', department: 'Obreiro', birthDay: 0, birthMonth: 0, birthYear: 0, phone: '', address: '', cardNumber: '', cardUpdated: 'PENDENTE' },
  { seq: '3', name: 'Jadison Marques Pereira', role: 'Presbítero', department: 'Obreiro', birthDay: 1, birthMonth: 11, birthYear: 1988, phone: '983141050', address: 'Rua Antônio Ferreira, nº 2776 A, Mirueira, Paulista/PE', cardNumber: '1068851', cardUpdated: 'SIM' },
  { seq: '4', name: 'Lucas Antônio Ferreira Alves', role: 'Presbítero', department: 'Obreiro', birthDay: 17, birthMonth: 5, birthYear: 1984, phone: '983116811', address: 'Rua 123, 158 - Jardim Paulista, Paulista/PE', cardNumber: '2604973', cardUpdated: 'PENDENTE' },
  { seq: '5', name: 'Atevaldo José da Silva', role: 'Presbítero', department: 'Obreiro', birthDay: 23, birthMonth: 11, birthYear: 1974, phone: '984363134', address: 'Rua B Dois, nº 75, Mirueira, Paulista/PE', cardNumber: '2703781', cardUpdated: 'PENDENTE' },
  { seq: '7', name: 'Patricia....', role: 'Esposa De Obreiro', department: 'Obreiro', birthDay: 0, birthMonth: 0, birthYear: 0, phone: '', address: '', cardNumber: '', cardUpdated: 'PENDENTE' },
  { seq: '9', name: 'Eline Soares da Silva Marques', role: 'Esposa De Obreiro', department: 'Obreiro', birthDay: 22, birthMonth: 12, birthYear: 1988, phone: '988975713', address: 'Rua Antônio Ferreira, nº 2776 A, Mirueira, Paulista/PE', cardNumber: '1106630', cardUpdated: 'SIM' },
  { seq: '10', name: 'Adriana Henrique Gomes Alves', role: 'Esposa De Obreiro', department: 'Obreiro', birthDay: 8, birthMonth: 2, birthYear: 1983, phone: '987689186', address: 'Rua 123, 158 - Jardim Paulista, Paulista/PE', cardNumber: '2604962', cardUpdated: 'PENDENTE' },
  { seq: '11', name: 'Erica Bezerra da Silva Melo', role: 'Esposa De Obreiro', department: 'Obreiro', birthDay: 21, birthMonth: 4, birthYear: 1983, phone: '996685772', address: 'Rua B Dois, nº 75, Mirueira, Paulista/PE', cardNumber: '', cardUpdated: 'PENDENTE' },
  { seq: '13', name: 'Rosilene Cosmo S. Lima', role: 'Dirigente', department: 'COI', birthDay: 24, birthMonth: 11, birthYear: 2025, phone: '988372048', address: 'Rua trinta e Seis, 175, Jardim Paulista', cardNumber: '155768', cardUpdated: 'PENDENTE' },
  { seq: '14', name: 'Elisama da Silva Barros Assis', role: 'Vice Dirigente', department: 'COI', birthDay: 16, birthMonth: 3, birthYear: 1983, phone: '988990775', address: '3º travessa são sebastião, nº 138, Jardim Paulista', cardNumber: '1635541', cardUpdated: 'PENDENTE' },
  { seq: '15', name: 'Dayse de Lyra Tomé', role: 'Secretária', department: 'COI', birthDay: 30, birthMonth: 6, birthYear: 1967, phone: '983056050', address: 'Rua Cinquenta e Seis, 49, Jardim Paulista', cardNumber: '1878753', cardUpdated: 'NÃO' },
  { seq: '16', name: 'Leania Gabriel Gabriel da Silva Pereira', role: 'Vice Secretária', department: 'COI', birthDay: 24, birthMonth: 5, birthYear: 1981, phone: '985414699', address: 'Rua Noventa e Um, 196, Jardim Paulista', cardNumber: '4098023', cardUpdated: 'PENDENTE' },
  { seq: '17', name: 'Silvana José de Araújo', role: 'Dirigente', department: 'Comissão', birthDay: 8, birthMonth: 4, birthYear: 2025, phone: '981856833', address: 'Estrada da Mirueira, 321, Mirueira', cardNumber: '415525', cardUpdated: 'PENDENTE' },
  { seq: '18', name: 'Kelly Moreira Costa', role: 'Vice Dirigente', department: 'Comissão', birthDay: 11, birthMonth: 3, birthYear: 1987, phone: '995689733', address: '', cardNumber: '1372715', cardUpdated: 'PENDENTE' },
  { seq: '19', name: 'Rochelane Belo Pereira da Silva', role: 'Secretária', department: 'Comissão', birthDay: 13, birthMonth: 1, birthYear: 1987, phone: '992369358', address: 'Rua Almirante Tamandaré, 3450, Centro - Paulista', cardNumber: '2636451', cardUpdated: 'PENDENTE' },
  { seq: '20', name: 'Tatiana Maria da Conceição Silva', role: 'Vice Secretária', department: 'Comissão', birthDay: 22, birthMonth: 8, birthYear: 1980, phone: '992664864', address: 'Via Local D, 90, AP 208, BL C, Centro (Aurora), Paulista/PE', cardNumber: '1124910', cardUpdated: 'PENDENTE' },
  { seq: '21', name: 'Marcílio José Pereira da Silva', role: 'Dirigente', department: 'União Adolescentes', birthDay: 18, birthMonth: 6, birthYear: 1984, phone: '992409152', address: 'Rua Almirante Tamandaré, 3450, Centro - Paulista', cardNumber: '2636382', cardUpdated: 'SIM' },
  { seq: '22', name: 'Rochelane Belo Pereira da Silva', role: 'Vice Dirigente', department: 'União Adolescentes', birthDay: 13, birthMonth: 1, birthYear: 1987, phone: '992369358', address: 'Rua Almirante Tamandaré, 3450, Centro - Paulista', cardNumber: '2636451', cardUpdated: 'PENDENTE' },
  { seq: '', name: 'Tafne Tayse Lima da Silva', role: 'Secretária', department: 'União Adolescentes', birthDay: 7, birthMonth: 3, birthYear: 1993, phone: '986103633', address: '', cardNumber: '1234821', cardUpdated: 'PENDENTE' },
  { seq: '', name: 'Micaías de Melo Silva', role: 'Apoio', department: 'União Adolescentes', birthDay: 14, birthMonth: 5, birthYear: 1992, phone: '986731649', address: '', cardNumber: '1285231', cardUpdated: 'PENDENTE' },
  { seq: '24', name: 'Rosangela Freitas da Silva Berto', role: 'Dirigente', department: 'Proati', birthDay: 20, birthMonth: 3, birthYear: 1975, phone: '991474443', address: 'Via Local D, 90, Centro, Paulista', cardNumber: '314458', cardUpdated: 'PENDENTE' },
  { seq: '25', name: 'Alexandre da Silva Berto', role: 'Vice Dirigente', department: 'Proati', birthDay: 19, birthMonth: 10, birthYear: 1977, phone: '991762325', address: 'Via Local D, 90, Centro, Paulista', cardNumber: '307054', cardUpdated: 'PENDENTE' },
  { seq: '26', name: 'Andrelina Henrique da Silva', role: 'Secretária', department: 'Proati', birthDay: 20, birthMonth: 3, birthYear: 2026, phone: '987688874', address: '', cardNumber: '1884075', cardUpdated: 'PENDENTE' },
  { seq: '27', name: 'Rosineide Silva de França Barros', role: 'Vice Secretária', department: 'Proati', birthDay: 9, birthMonth: 10, birthYear: 1988, phone: '988751362', address: '', cardNumber: '124491', cardUpdated: 'PENDENTE' },
  { seq: '28', name: 'Paulo Fernando Pereira da Costa', role: 'Dirigente', department: 'CEAD', birthDay: 25, birthMonth: 12, birthYear: 1984, phone: '98871-9344', address: 'Via Local H, 37, Centro (Aurora), Paulista', cardNumber: '2124895', cardUpdated: 'PENDENTE' },
  { seq: '29', name: 'Alexandre Lins de Barros', role: 'Vice Dirigente', department: 'CEAD', birthDay: 27, birthMonth: 10, birthYear: 1977, phone: '988160295', address: '', cardNumber: '3487790', cardUpdated: 'PENDENTE' },
  { seq: '30', name: 'Elizabeth Maria da Silva Santos', role: 'Secretária', department: 'CEAD', birthDay: 27, birthMonth: 11, birthYear: 1986, phone: '979030409', address: 'Via Local B, 67, Centro', cardNumber: '1300546', cardUpdated: 'PENDENTE' },
  { seq: '31', name: 'Jeane Joana da Silva', role: 'Vice Secretária', department: 'CEAD', birthDay: 15, birthMonth: 3, birthYear: 1974, phone: '986330528', address: '', cardNumber: '3337027', cardUpdated: 'PENDENTE' },
  { seq: '32', name: 'Adegilson Cabral de Melo Júnior', role: 'Dirigente', department: 'Conj. Musical', birthDay: 30, birthMonth: 6, birthYear: 1990, phone: '997714391', address: 'Rua Pedra Bonita, n° 50, Vasco da Gama, Recife', cardNumber: '1464764', cardUpdated: 'PENDENTE' },
  { seq: '33', name: 'Eronildo Ferreira dos Santos Junior', role: 'Vice Dirigente', department: 'Conj. Musical', birthDay: 16, birthMonth: 2, birthYear: 1990, phone: '996969204', address: '', cardNumber: '1709467', cardUpdated: 'PENDENTE' },
  { seq: '34', name: 'Poliana Maria da Silva Melo', role: 'Secretária', department: 'Conj. Musical', birthDay: 29, birthMonth: 11, birthYear: 1990, phone: '999597452', address: 'Rua Pedra Bonita, n° 50, Vasco da Gama, Recife', cardNumber: '11622071', cardUpdated: 'PENDENTE' },
  { seq: '', name: 'Itala Caetano Pereira', role: 'Vice Secretária', department: 'Conj. Musical', birthDay: 4, birthMonth: 6, birthYear: 1985, phone: '984545649', address: '', cardNumber: '', cardUpdated: 'PENDENTE' },
  { seq: '36', name: 'Thiago Santos do Nascimento', role: 'Dirigente', department: 'EBD', birthDay: 21, birthMonth: 10, birthYear: 1991, phone: '987630421', address: 'Rua Via Local E, 76, Cond. Aurora das Praças 906A, Paulista - PE', cardNumber: '1112676', cardUpdated: 'PENDENTE' },
  { seq: '38', name: 'Jaidete Maria da Silva Rocha', role: 'Secretária', department: 'EBD', birthDay: 17, birthMonth: 7, birthYear: 1989, phone: '992090388', address: 'Via local H 101 apartamento 303 bloco A, Aurora, Paulista', cardNumber: '3561474', cardUpdated: 'PENDENTE' },
  { seq: '39', name: 'Letícia Lima de Holanda Santana', role: 'Vice Secretária', department: 'EBD', birthDay: 24, birthMonth: 4, birthYear: 2007, phone: '91729108', address: 'Rua Almirante Tamandaré, 3425, Condomínio Vila do Frio, Bloco 10, apê 20', cardNumber: '3139608', cardUpdated: 'PENDENTE' },
  { seq: '40', name: 'Adriana Henrique Gomes Alves', role: 'Coord. de Departam.', department: 'EBD', birthDay: 8, birthMonth: 2, birthYear: 1983, phone: '987689186', address: 'Rua 123, 158 - Jardim Paulista, Paulista/PE', cardNumber: '2604962', cardUpdated: 'PENDENTE' },
  { seq: '41', name: 'Elaine Santiago da Silva Nascimento', role: 'Coord. de Departam.', department: 'EBD', birthDay: 3, birthMonth: 10, birthYear: 1992, phone: '994549699', address: 'Rua Via Local E, 76, Cond. Aurora das Praças 906A, Paulista - PE', cardNumber: '1999825', cardUpdated: 'PENDENTE' },
  { seq: '42', name: 'Adriana Henrique Gomes Alves', role: 'Dirigente', department: 'Grupo Jovem', birthDay: 8, birthMonth: 2, birthYear: 1983, phone: '987689186', address: 'Rua 123, 158 - Jardim Paulista, Paulista/PE', cardNumber: '2604962', cardUpdated: 'PENDENTE' },
  { seq: '44', name: 'Diego Ulisses Melo dos Santos', role: 'Apoio', department: 'Grupo Jovem', birthDay: 8, birthMonth: 3, birthYear: 1997, phone: '992179524', address: '', cardNumber: '1876949', cardUpdated: 'PENDENTE' },
  { seq: '45', name: 'Victoria Ingrid Cunha Pereira de Lima', role: 'Apoio', department: 'Grupo Jovem', birthDay: 16, birthMonth: 1, birthYear: 1998, phone: '973193524', address: '', cardNumber: '', cardUpdated: 'PENDENTE' },
  { seq: '', name: 'Douglas Fernandes Serpa da Silva', role: 'Dirigente', department: 'Coral', birthDay: 2, birthMonth: 12, birthYear: 2000, phone: '(81) 99514-5949', address: '', cardNumber: '1923935', cardUpdated: 'PENDENTE' },
  { seq: '', name: 'Maria de Fátima de Lira Marcelino', role: 'Secretária', department: 'Coral', birthDay: 2, birthMonth: 12, birthYear: 1973, phone: '9988181087', address: 'Rua Quarenta e Seis, n° 46, Jardim Baixo', cardNumber: '2714975', cardUpdated: 'PENDENTE' },
  { seq: '38', name: 'Jaidete Maria da Silva Rocha', role: 'Secretária', department: 'Coral', birthDay: 17, birthMonth: 7, birthYear: 1989, phone: '992090388', address: 'Via local H 101 apartamento 303 bloco A, Aurora, Paulista', cardNumber: '3561474', cardUpdated: 'PENDENTE' },
  { seq: '', name: 'Itala Caetano Pereira', role: 'Apoio', department: 'Zeladoria', birthDay: 4, birthMonth: 6, birthYear: 1985, phone: '984545649', address: '', cardNumber: '', cardUpdated: 'PENDENTE' },
  { seq: '39', name: 'Letícia Lima de Holanda Santana', role: 'Líder de Departam.', department: 'Mídia', birthDay: 24, birthMonth: 4, birthYear: 2007, phone: '91729108', address: 'Rua Almirante Tamandaré, 3425, Condomínio Vila do Frio, Bloco 10, apê 20', cardNumber: '3139608', cardUpdated: 'PENDENTE' },
  { seq: '42', name: 'Adriana Henrique Gomes Alves', role: 'Líder de Departam.', department: 'Grupo Jovem', birthDay: 8, birthMonth: 2, birthYear: 1983, phone: '987689186', address: 'Rua 123, 158 - Jardim Paulista, Paulista/PE', cardNumber: '2604962', cardUpdated: 'PENDENTE' },
  { seq: '50', name: 'Adnaldo da Silva Barros', role: 'Líder de Departam.', department: 'Materiais de Limpeza', birthDay: 30, birthMonth: 4, birthYear: 1976, phone: '987602807', address: 'Via Local B, 67, AP 310, Centro, Paulista/PE', cardNumber: '153716', cardUpdated: 'PENDENTE' },
  { seq: '51', name: 'Diego Oliveira de Santana', role: 'Líder de Departam.', department: 'Casais / Família', birthDay: 9, birthMonth: 6, birthYear: 1995, phone: '997898378', address: 'Via Local F, 55, Centro (Aurora), Paulista/PE', cardNumber: '1834953', cardUpdated: 'PENDENTE' },
  { seq: '52', name: 'Ingrid Fontes Rodrigues da Silva', role: 'Líder de Departam.', department: 'Casais / Família', birthDay: 12, birthMonth: 3, birthYear: 1995, phone: '997853397', address: 'Via Local F, 55, Centro (Aurora), Paulista/PE', cardNumber: '1676382', cardUpdated: 'PENDENTE' },
  { seq: '53', name: 'Angelmar José Pinto', role: 'Líder de Departam.', department: 'Discipulado', birthDay: 2, birthMonth: 8, birthYear: 1974, phone: '984229397', address: '', cardNumber: '2923253', cardUpdated: 'PENDENTE' },
  { seq: '', name: 'Rute Carneiro', role: 'Apoio', department: 'CEAD', birthDay: 3, birthMonth: 3, birthYear: 2026, phone: '981477762', address: '', cardNumber: '', cardUpdated: 'PENDENTE' },
];

export function buildUniquePdfLeaders(): ContactDraft[] {
  const byName = new Map<string, ContactDraft>();

  for (const row of PDF_ROLE_ROWS) {
    const key = row.name.trim().toLowerCase();
    const existing = byName.get(key);
    if (!existing) {
      const notesList: string[] = [];
      if (row.birthYear >= 2025) {
        notesList.push('Ano de nascimento parece ser ano de cadastro — revise o ano.');
      }
      if (row.phone && row.phone.replace(/\D/g, '').length === 8) {
        notesList.push('Telefone com 8 dígitos — verifique se falta o dígito 9.');
      }
      if (row.phone && row.phone.replace(/\D/g, '').length === 10 && !row.phone.includes('(')) {
        notesList.push('Telefone com 10 dígitos — verifique se há dígito extra.');
      }
      if (row.birthDay === 0 || row.birthMonth === 0) {
        notesList.push('Data de nascimento ausente na planilha original.');
      }
      if (!row.phone) {
        notesList.push('Telefone ausente na planilha original.');
      }

      byName.set(key, {
        name: row.name,
        birthDay: row.birthDay,
        birthMonth: row.birthMonth,
        birthYear: row.birthYear,
        phone: row.phone,
        roles: row.role ? [row.role] : [],
        departments: row.department ? [row.department] : [],
        address: row.address,
        cardNumber: row.cardNumber,
        cardUpdated: row.cardUpdated,
        notes: notesList.join(' '),
        sourceRef: 'pdf-jardim-paulista',
      });
    } else {
      if (row.role && !existing.roles.includes(row.role) && existing.roles.length < 10) {
        existing.roles.push(row.role);
      }
      if (row.department && !existing.departments.includes(row.department) && existing.departments.length < 10) {
        existing.departments.push(row.department);
      }
      if (!existing.phone && row.phone) existing.phone = row.phone;
      if (!existing.address && row.address) existing.address = row.address;
      if (!existing.cardNumber && row.cardNumber) existing.cardNumber = row.cardNumber;
      if (existing.cardUpdated === 'PENDENTE' && row.cardUpdated !== 'PENDENTE') {
        existing.cardUpdated = row.cardUpdated;
      }
    }
  }

  return Array.from(byName.values());
}

export const PDF_UNIQUE_LEADERS_COUNT = buildUniquePdfLeaders().length;
export const PDF_TOTAL_ROLE_ROWS_COUNT = PDF_ROLE_ROWS.length;
