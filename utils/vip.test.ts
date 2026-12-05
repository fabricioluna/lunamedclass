import { describe, it, expect } from 'vitest';
import { isVipActive, vipUntilFromPreset, vipUntilFromDateInput } from './vip';

const now = new Date(2026, 11, 5, 10, 0, 0);

describe('isVipActive', () => {
  it('sem documento ou sem data não é VIP', () => {
    expect(isVipActive(null, now)).toBe(false);
    expect(isVipActive({ validUntil: null }, now)).toBe(false);
  });
  it('vale até a data e vence depois dela', () => {
    expect(isVipActive({ validUntil: new Date(2026, 11, 6) }, now)).toBe(true);
    expect(isVipActive({ validUntil: new Date(2026, 11, 5, 9, 59) }, now)).toBe(false);
    expect(isVipActive({ validUntil: now }, now)).toBe(false);
  });
});

describe('prazos do Admin', () => {
  it('30 dias e 6 meses terminam no fim do dia', () => {
    const d30 = vipUntilFromPreset('30d', now);
    expect([d30.getFullYear(), d30.getMonth(), d30.getDate(), d30.getHours()]).toEqual([2027, 0, 4, 23]);
    const m6 = vipUntilFromPreset('6m', now);
    expect([m6.getFullYear(), m6.getMonth(), m6.getDate()]).toEqual([2027, 5, 5]);
  });
  it('data do formulário vale até o fim do dia', () => {
    const d = vipUntilFromDateInput('2027-03-15');
    expect(d && [d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()]).toEqual([2027, 2, 15, 23, 59]);
  });
  it('data inválida vira null', () => {
    expect(vipUntilFromDateInput('')).toBeNull();
    expect(vipUntilFromDateInput('15/03/2027')).toBeNull();
  });
});
