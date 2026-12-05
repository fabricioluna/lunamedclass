import { describe, it, expect } from 'vitest';
import { trialDayId, trialSlotIds, freeTrialSlots, isAiMode, TRIAL_DAILY_LIMIT } from './aiTrial';

describe('trialDayId (horário de Brasília)', () => {
  it('meio do dia', () => {
    expect(trialDayId(new Date('2026-12-05T15:00:00Z'))).toBe('2026-12-5');
  });
  it('22h em Brasília (01h UTC do dia seguinte) ainda é o mesmo dia', () => {
    expect(trialDayId(new Date('2026-12-06T01:00:00Z'))).toBe('2026-12-5');
  });
  it('vira à meia-noite de Brasília (03h UTC)', () => {
    expect(trialDayId(new Date('2026-12-06T03:00:00Z'))).toBe('2026-12-6');
  });
  it('virada de ano', () => {
    expect(trialDayId(new Date('2027-01-01T02:59:59Z'))).toBe('2026-12-31');
  });
});

describe('vagas do dia', () => {
  it('são 10, numeradas de 1 a 10', () => {
    const ids = trialSlotIds('2026-12-5');
    expect(ids).toHaveLength(TRIAL_DAILY_LIMIT);
    expect(ids[0]).toBe('2026-12-5_1');
    expect(ids[9]).toBe('2026-12-5_10');
  });
  it('livres = as que ainda não foram usadas', () => {
    expect(freeTrialSlots('2026-12-5', ['2026-12-5_1', '2026-12-5_3'])[0]).toBe('2026-12-5_2');
    expect(freeTrialSlots('2026-12-5', trialSlotIds('2026-12-5'))).toEqual([]);
  });
});

it('isAiMode: só RPG com IA e Paciente Virtual', () => {
  expect(isAiMode('rpg')).toBe(true);
  expect(isAiMode('ai')).toBe(true);
  expect(isAiMode('guided')).toBe(false);
  expect(isAiMode('clinical')).toBe(false);
});
