import { describe, expect, it } from 'vitest';
import type { BankQuestion } from '../types';
import { DEFAULT_SUBAREAS } from './classification';
import {
  currentAnswer, emptyBankProgress, emptyBankQuestion, encodeAnswer, encodeIndexEntry, filterBank, findSimilar, nextAnswerState,
  NO_BANK_FILTERS, parseBankIndex, parseBankProgress, parseBankSession, pickBalanced, pickQuick, publishProblems,
  type BankAnswerState, type BankIndexEntry, type BankProgress,
} from './questionBank';

const entry = (id: string, extra: Partial<BankIndexEntry> = {}): BankIndexEntry => ({
  id, version: 1, areaId: 'clinica', subareaId: 'clinica-cardiologia', type: 'diagnosis', difficulty: 2, theme: 'IAM', ...extra,
});
const answered = (extra: Partial<BankAnswerState> = {}): BankAnswerState => ({ version: 1, seen: 1, correct: 1, lastCorrect: true, confidence: 'sure', ...extra });
const progress = (answers: BankProgress['answers'], marked: BankProgress['marked'] = {}): BankProgress => ({ answers, marked });
const ids = (list: BankIndexEntry[]) => list.map((e) => e.id).sort();

const complete: BankQuestion = {
  ...emptyBankQuestion('q', 0), areaId: 'clinica', subareaId: 'clinica-cardiologia', theme: 'IAM',
  q: 'Homem de 58 anos com dor torácica há 2 horas. Qual a conduta?', options: ['AAS', 'Alta', 'Repouso', 'Antiácido'],
  explanation: 'Porque sim.', optionNotes: ['', 'x', 'x', 'x'], references: [{ text: 'SBC', year: 2025 }],
};

describe('índice e progresso gravados como texto', () => {
  it('o índice vai e volta igual, inclusive com barra no tema', () => {
    const e = entry('a', { theme: 'IAM com supra | VD' });
    expect(parseBankIndex({ a: encodeIndexEntry(e) })).toEqual([e]);
  });
  it('ignora lixo no índice', () => {
    expect(parseBankIndex({ a: 'x', b: 3, c: '1|clinica|s|nada|2|t', d: '1|clinica|s|exam|9|t' })).toEqual([]);
    expect(parseBankIndex(undefined)).toEqual([]);
  });
  it('o progresso vai e volta igual, com e sem confiança', () => {
    const p = progress({ a: answered(), b: answered({ lastCorrect: false, correct: 0, confidence: null }) }, { a: true });
    expect(parseBankProgress({ answers: { a: encodeAnswer(p.answers.a), b: encodeAnswer(p.answers.b) }, marked: { a: true } })).toEqual(p);
    expect(parseBankProgress(undefined)).toEqual(emptyBankProgress());
  });
  it('questão corrigida volta a ser inédita', () => {
    const p = progress({ a: answered() });
    expect(currentAnswer(entry('a'), p)).not.toBeNull();
    expect(currentAnswer(entry('a', { version: 2 }), p)).toBeNull();
  });
  it('soma as respostas', () => {
    const first = nextAnswerState(null, 1, false, 'guess');
    expect(nextAnswerState(first, 1, true, 'sure')).toEqual({ version: 1, seen: 2, correct: 1, lastCorrect: true, confidence: 'sure' });
  });
});

describe('montagem do treino', () => {
  const bank = [
    entry('cardio'), entry('pneumo', { subareaId: 'clinica-pneumologia', type: 'exam' }),
    entry('parto', { areaId: 'go', subareaId: 'go-parto', difficulty: 3 }), entry('gine', { areaId: 'go', subareaId: 'go-ginecologia' }),
  ];
  const p = progress({ cardio: answered(), pneumo: answered({ confidence: 'guess' }), parto: answered({ lastCorrect: false }) }, { gine: true });
  const pick = (f: Partial<typeof NO_BANK_FILTERS>) => ids(filterBank(bank, p, { ...NO_BANK_FILTERS, ...f }));

  it('filtra por área, subárea, tipo e dificuldade', () => {
    expect(pick({})).toHaveLength(4);
    expect(pick({ areaIds: ['go'] })).toEqual(['gine', 'parto']);
    expect(pick({ areaIds: ['go', 'clinica'], subareaIds: ['go-parto'] })).toEqual(['cardio', 'parto', 'pneumo']);
    expect(pick({ types: ['exam'] })).toEqual(['pneumo']);
    expect(pick({ difficulties: [3] })).toEqual(['parto']);
  });
  it('separa as pilhas: chute certo também volta', () => {
    expect(pick({ pile: 'unseen' })).toEqual(['gine']);
    expect(pick({ pile: 'review' })).toEqual(['parto', 'pneumo']);
    expect(pick({ pile: 'marked' })).toEqual(['gine']);
  });
  it('treino rápido prefere inéditas, depois erradas ou chutadas', () => {
    expect(pickQuick(bank, p, 1).map((e) => e.id)).toEqual(['gine']);
    expect(ids(pickQuick(bank, p, 3))).toEqual(['gine', 'parto', 'pneumo']);
    expect(pickQuick(bank, p, 10)).toHaveLength(4);
  });
  it('simulado reveza as áreas mesmo quando uma tem muito mais questões', () => {
    const big = [...Array.from({ length: 50 }, (_, i) => entry(`c${i}`)), entry('g1', { areaId: 'go' }), entry('g2', { areaId: 'go' }), entry('p1', { areaId: 'pediatria' })];
    const chosen = pickBalanced(big, 6);
    expect(new Set(chosen.map((e) => e.id)).size).toBe(6);
    expect(chosen.filter((e) => e.areaId === 'go')).toHaveLength(2);
    expect(chosen.filter((e) => e.areaId === 'pediatria')).toHaveLength(1);
    expect(pickBalanced(big, 500)).toHaveLength(53);
  });
});

describe('sessão guardada no navegador', () => {
  it('recusa o que não for uma sessão completa', () => {
    const session = { mode: 'exam', title: 'T', ids: ['a'], versions: { a: 1 }, answers: {}, startedAt: 1 };
    expect(parseBankSession(JSON.stringify(session))).toEqual(session);
    expect(parseBankSession(JSON.stringify({ ...session, ids: [] }))).toBeNull();
    expect(parseBankSession(JSON.stringify({ ...session, answers: { a: 'x' } }))).toBeNull();
    expect(parseBankSession('{')).toBeNull();
    expect(parseBankSession(null)).toBeNull();
  });
});

describe('revisão antes de publicar', () => {
  it('questão completa pode ser publicada', () => {
    expect(publishProblems(complete, DEFAULT_SUBAREAS)).toEqual([]);
  });
  it('aponta cada falta', () => {
    expect(publishProblems(emptyBankQuestion('n', 0), DEFAULT_SUBAREAS)).toHaveLength(7);
    expect(publishProblems({ ...complete, options: ['AAS', 'aas ', 'b', 'c'] }, DEFAULT_SUBAREAS)).toEqual(['Há alternativas repetidas.']);
    expect(publishProblems({ ...complete, references: [{ text: 'SBC', year: null }] }, DEFAULT_SUBAREAS)).toEqual(['Informe ao menos uma referência com o ano.']);
    expect(publishProblems({ ...complete, answer: 1 }, DEFAULT_SUBAREAS)).toEqual(['Explique por que cada alternativa errada está errada.']);
  });
  it('avisa enunciado quase igual, mas não o próprio nem um diferente', () => {
    const text = 'Homem de 58 anos chega ao pronto-socorro com dor torácica opressiva irradiada para o braço esquerdo há duas horas';
    const others = [{ id: 'a', q: `${text}, sudoreico` }, { id: 'b', q: 'Gestante de 32 semanas com pressão alta e cefaleia intensa procura a maternidade' }];
    expect(findSimilar('x', text, others)?.id).toBe('a');
    expect(findSimilar('a', text, others)).toBeNull();
    expect(findSimilar('x', 'Qual a conduta?', others)).toBeNull();
  });
});
