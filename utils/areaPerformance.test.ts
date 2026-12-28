import { describe, expect, it } from 'vitest';
import type { QuizResult } from '../types';
import { answersFromBank, answersFromResults, percent, performanceByArea } from './areaPerformance';
import { DEFAULT_SUBAREAS } from './classification';

const answer = (areaId: string, subareaId: string, correct: number, total: number) => ({ areaId, subareaId, correct, total });

describe('desempenho por área', () => {
  it('soma por área e subárea, da pior para a melhor', () => {
    const rows = performanceByArea([
      answer('clinica', 'clinica-cardiologia', 8, 10), answer('clinica', 'clinica-pneumologia', 1, 5),
      answer('go', 'go-parto', 2, 10),
    ], DEFAULT_SUBAREAS);
    expect(rows.map((r) => [r.id, percent(r)])).toEqual([['go', 20], ['clinica', 60]]);
    expect(rows[1].subareas.map((s) => s.id)).toEqual(['clinica-pneumologia', 'clinica-cardiologia']);
  });

  it('uma resposta só não vira ponto fraco', () => {
    const rows = performanceByArea([answer('go', 'go-parto', 0, 1), answer('clinica', 'clinica-cardiologia', 6, 10)], DEFAULT_SUBAREAS);
    expect(rows.map((r) => r.id)).toEqual(['clinica', 'go']);
  });

  it('subárea apagada conta na área', () => {
    const [row] = performanceByArea([answer('go', 'sumiu', 1, 2)], DEFAULT_SUBAREAS);
    expect(row).toMatchObject({ id: 'go', correct: 1, total: 2, subareas: [] });
  });

  it('dos simulados, só entram respostas teóricas com área', () => {
    const base: QuizResult = { score: 1, total: 1, date: '' };
    const detail = { questionId: 'q', isCorrect: true, theme: 't' };
    expect(answersFromResults([
      { ...base, type: 'teorico', details: [{ ...detail, areaId: 'go', subareaId: 'go-parto' }] },
      { ...base, type: 'teorico', details: [detail] },
      { ...base, type: 'banco', details: [{ ...detail, areaId: 'go' }] },
      { ...base, type: 'teorico' },
    ])).toEqual([answer('go', 'go-parto', 1, 1)]);
  });

  it('do banco, ignora resposta a versão antiga da questão', () => {
    const entry = { id: 'a', version: 2, areaId: 'go', subareaId: 'go-parto', type: 'exam' as const, difficulty: 1 as const, theme: '' };
    const state = { version: 2, seen: 3, correct: 2, lastCorrect: true, confidence: null };
    expect(answersFromBank([entry], { answers: { a: state }, marked: {} })).toEqual([answer('go', 'go-parto', 2, 3)]);
    expect(answersFromBank([entry], { answers: { a: { ...state, version: 1 } }, marked: {} })).toEqual([]);
  });
});
