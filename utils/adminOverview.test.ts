import { describe, expect, it } from 'vitest';
import type { OsceStation, Question, SimulationInfo } from '../types';
import { contentMap, isGap, vipsExpiringSoon } from './adminOverview';

const discipline = (id: string, category: SimulationInfo['category']) => ({ id, title: id, periodId: '1', category }) as SimulationInfo;
const question = (disciplineId: string, unit?: 'N1' | 'N2') => ({ disciplineId, unit }) as Question;

describe('mapa de conteúdo', () => {
  const cells = contentMap(
    [discipline('uc', 'UC'), discipline('hm', 'HABMED')],
    [question('uc'), question('uc', 'N2'), question('hm'), question('hm', 'N1')],
    [{ disciplineId: 'hm', mode: 'clinical' }, { disciplineId: 'hm', mode: 'guided', unit: 'N2' }] as OsceStation[]
  );
  it('conta por unidade, sem unidade gravada = N1, e ignora estação arquivada', () => {
    expect(cells.map((c) => [c.disciplineId, c.unit, c.questions, c.stations])).toEqual([
      ['uc', null, 2, null], ['hm', 'N1', 2, 1], ['hm', 'N2', 0, 0],
    ]);
    expect(cells.map(isGap)).toEqual([false, false, true]);
  });
});

describe('VIP perto de vencer', () => {
  it('só os próximos 7 dias, em ordem', () => {
    const now = new Date('2026-12-28T12:00:00Z');
    const inDays = (n: number) => ({ validUntil: new Date(now.getTime() + n * 86_400_000) });
    expect(vipsExpiringSoon([inDays(6), inDays(1), inDays(8), inDays(-1), { validUntil: null }], now)).toEqual([inDays(1), inDays(6)]);
  });
});
