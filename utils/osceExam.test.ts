import { describe, expect, it } from 'vitest';
import type { StaticOsceStation } from '../types';
import { calculateOsceScore } from './osceScoring';
import { examAverage, pickExamStations } from './osceExam';

const station = (id: string, theme: string) => ({ id, theme }) as StaticOsceStation;

describe('modo prova do OSCE', () => {
  it('varia os temas antes de repetir', () => {
    const stations = [...['a', 'b', 'c', 'd'].map((id) => station(id, 'Sinais vitais')), station('e', 'Biossegurança'), station('f', 'Anamnese')];
    expect(new Set(pickExamStations(stations, 3).map((s) => s.theme)).size).toBe(3);
    expect(new Set(pickExamStations(stations, 10).map((s) => s.id)).size).toBe(6);
  });
  it('média com uma casa, e estação em branco vale zero', () => {
    const of = (selected: string[]) => ({ station: station('a', 't'), result: calculateOsceScore(['A', 'B'], selected), timeSpent: 1 });
    expect(examAverage([of(['A', 'B']), of([]), of(['A', 'B'])])).toBe(6.7);
    expect(examAverage([])).toBe(0);
  });
});
