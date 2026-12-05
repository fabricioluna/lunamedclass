// Limite de troca de período pelo próprio aluno (item 6.27). A autoridade é a Security Rule de
// users/{uid} em firestore.rules — estas funções só calculam o que a tela mostra e o que o app
// grava, com a MESMA conta da regra (request.time é UTC lá, por isso UTC aqui).

export const MAX_PERIOD_CHANGES_PER_TERM = 2;

export interface PeriodChanges {
  term: string; // "2026-2" = 2º semestre de 2026
  count: number;
}

// 1º semestre = janeiro a junho; 2º = julho a dezembro (decisão do usuário, 2026-12-05).
export const termIdFor = (date: Date): string =>
  `${date.getUTCFullYear()}-${date.getUTCMonth() < 6 ? 1 : 2}`;

export const periodChangesUsed = (changes: PeriodChanges | null | undefined, now: Date): number =>
  changes && changes.term === termIdFor(now) ? changes.count : 0;

export const remainingPeriodChanges = (changes: PeriodChanges | null | undefined, now: Date): number =>
  Math.max(0, MAX_PERIOD_CHANGES_PER_TERM - periodChangesUsed(changes, now));

export const nextPeriodChanges = (changes: PeriodChanges | null | undefined, now: Date): PeriodChanges => ({
  term: termIdFor(now),
  count: periodChangesUsed(changes, now) + 1,
});

// Admin libera uma troca a mais: devolve uma do semestre atual. Null = nada a devolver (o aluno
// ainda não trocou neste semestre, então já tem as 2).
export const releaseOnePeriodChange = (changes: PeriodChanges | null | undefined, now: Date): PeriodChanges | null => {
  const used = periodChangesUsed(changes, now);
  return used > 0 ? { term: termIdFor(now), count: used - 1 } : null;
};
