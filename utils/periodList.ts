import type { Period } from '../types';

const numberOf = (period: Period) => parseInt(period.name, 10) || 0;

// Do 1º ao 12º, qualquer que seja a ordem gravada no Firestore.
export const sortPeriods = (periods: readonly Period[]): Period[] =>
  [...periods].sort((a, b) => numberOf(a) - numberOf(b));
