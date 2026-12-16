import { describe, expect, it } from 'vitest';
import { DEFAULT_PLANTAO_LIMIT, monthKey, parseLimitInput, parsePlantaoLimit, remainingAttendances } from './plantao';
import { DEFAULT_MONTHLY_LIMIT } from '../api/_lib/plantao';

describe('limite mensal do Plantão Virtual', () => {
  it('padrão 10, igual ao do servidor, quando o admin não configurou', () => {
    expect(DEFAULT_PLANTAO_LIMIT).toBe(10);
    expect(DEFAULT_PLANTAO_LIMIT).toBe(DEFAULT_MONTHLY_LIMIT);
    expect(parsePlantaoLimit(null)).toBe(10);
    expect(parsePlantaoLimit({ monthlyLimit: 'x' })).toBe(10);
    expect(parsePlantaoLimit({ monthlyLimit: 15 })).toBe(15);
  });
  it('campo do admin aceita só inteiro de 1 a 100', () => {
    expect(parseLimitInput('12')).toBe(12);
    expect(parseLimitInput(' 1 ')).toBe(1);
    for (const bad of ['0', '101', '2,5', '', 'dez']) expect(parseLimitInput(bad)).toBeNull();
  });
  it('mês em UTC e saldo nunca negativo', () => {
    expect(monthKey(new Date('2026-12-31T23:30:00-03:00'))).toBe('2027-01');
    expect(remainingAttendances(3, 10)).toBe(7);
    expect(remainingAttendances(12, 10)).toBe(0);
  });
});
