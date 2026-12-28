import { QuizResult } from '../types';

// Decisão "por enquanto" (2026-08-06, com o usuário): só Simulado Teórico contava pra
// nota/estatística/pesquisa. Lab e OSCE (estático/RPG/IA) ficaram de fora até a confiabilidade
// desses modos ser revisada. Reversível: adicionar o tipo de volta em COUNTED_RESULT_TYPES.
//
// Revisto em 2026-08-18 (item 6.5): `laboratorio` VOLTA A CONTAR, porque o usuário testou os
// flashcards e não achou o desempenho no dashboard — o Lab agora grava **1 resultado por
// sessão** de flashcards (não 1 por lâmina; ver D11 no PLANO: 1 doc por lâmina daria ~4.000
// leituras por abertura do dashboard num semestre).
//
// Revisto em 2026-12-28 (plano de reorganização): o OSCE estático VOLTA A CONTAR, 1 resultado por
// estação ou por prova. RPG e Paciente Virtual saíram do site. O banco VIP ('banco') também é gravado,
// mas fica fora das estatísticas do admin, que são das disciplinas.
export const COUNTED_RESULT_TYPES: NonNullable<QuizResult['type']>[] = ['teorico', 'laboratorio', 'osce-estatico'];

// Nome do tipo como o aluno e o admin leem.
export const RESULT_TYPE_LABELS: Record<NonNullable<QuizResult['type']>, string> = {
  teorico: 'Simulado', laboratorio: 'Flashcards', osce: 'OSCE', 'osce-rpg': 'OSCE', 'osce-estatico': 'OSCE', banco: 'Banco VIP',
};

// A nota do OSCE é de 0 a 10, e não uma contagem de questões: entra na média, nunca na soma de
// acertos e erros.
export const isGradeResult = (type?: QuizResult['type']): boolean => !!type && type.startsWith('osce');

export const isCountedResultType = (type?: QuizResult['type']): boolean =>
  !!type && COUNTED_RESULT_TYPES.includes(type);
