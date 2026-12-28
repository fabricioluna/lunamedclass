import { describe, expect, it } from 'vitest';
import { PERIODS } from '../data/periods';
import { sortPeriods } from './periodList';

describe('periodList', () => {
  it('ordena do 1º ao 12º sem alterar a lista original', () => {
    const before = PERIODS.map((p) => p.id);
    expect(sortPeriods(PERIODS).map((p) => p.id)).toEqual(Array.from({ length: 12 }, (_, i) => `periodo${i + 1}`));
    expect(PERIODS.map((p) => p.id)).toEqual(before);
  });
});
