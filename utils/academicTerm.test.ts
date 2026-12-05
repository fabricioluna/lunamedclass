import { describe, it, expect } from 'vitest';
import {
  termIdFor, periodChangesUsed, remainingPeriodChanges, nextPeriodChanges, releaseOnePeriodChange,
} from './academicTerm';

const jan = new Date('2026-01-10T12:00:00Z');
const jun30 = new Date('2026-06-30T23:59:59Z');
const jul1 = new Date('2026-07-01T00:00:00Z');
const dez = new Date('2026-12-05T12:00:00Z');

describe('termIdFor', () => {
  it('janeiro a junho é o 1º semestre; julho a dezembro, o 2º', () => {
    expect(termIdFor(jan)).toBe('2026-1');
    expect(termIdFor(jun30)).toBe('2026-1');
    expect(termIdFor(jul1)).toBe('2026-2');
    expect(termIdFor(dez)).toBe('2026-2');
  });
});

describe('trocas de período por semestre', () => {
  it('sem registro: 0 usadas, 2 restantes', () => {
    expect(periodChangesUsed(undefined, dez)).toBe(0);
    expect(remainingPeriodChanges(null, dez)).toBe(2);
  });

  it('registro do semestre atual conta', () => {
    expect(remainingPeriodChanges({ term: '2026-2', count: 1 }, dez)).toBe(1);
    expect(remainingPeriodChanges({ term: '2026-2', count: 2 }, dez)).toBe(0);
  });

  it('registro de semestre anterior zera', () => {
    expect(remainingPeriodChanges({ term: '2026-1', count: 2 }, dez)).toBe(2);
    expect(nextPeriodChanges({ term: '2026-1', count: 2 }, dez)).toEqual({ term: '2026-2', count: 1 });
  });

  it('próxima troca soma 1 no semestre atual', () => {
    expect(nextPeriodChanges(null, dez)).toEqual({ term: '2026-2', count: 1 });
    expect(nextPeriodChanges({ term: '2026-2', count: 1 }, dez)).toEqual({ term: '2026-2', count: 2 });
  });

  it('admin devolve uma troca só se houver troca usada no semestre', () => {
    expect(releaseOnePeriodChange({ term: '2026-2', count: 2 }, dez)).toEqual({ term: '2026-2', count: 1 });
    expect(releaseOnePeriodChange({ term: '2026-1', count: 2 }, dez)).toBeNull();
    expect(releaseOnePeriodChange(undefined, dez)).toBeNull();
  });
});
