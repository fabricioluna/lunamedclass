import type { SimulationInfo } from '../types';

// Período e UC (disciplina) do roteiro, ambos opcionais (item 6.26, complemento de 2026-12-06):
// organizam "Meus roteiros", a turma, os modelos e o banco público. '' = não informado.

export interface RoteiroClass {
  periodId: string;
  disciplineId: string;
}

export const NO_DISCIPLINE = '';

export const disciplinesOfPeriod = (disciplines: SimulationInfo[], periodId: string) =>
  disciplines.filter((d) => d.periodId === periodId && !d.isHidden);

// Trocar o período apaga a UC se ela não for do período novo.
export const changePeriod = (current: RoteiroClass, periodId: string, disciplines: SimulationInfo[]): RoteiroClass => ({
  periodId,
  disciplineId: disciplinesOfPeriod(disciplines, periodId).some((d) => d.id === current.disciplineId) ? current.disciplineId : NO_DISCIPLINE,
});

export const disciplineLabel = (disciplines: SimulationInfo[], disciplineId: string | undefined) =>
  (disciplineId && disciplines.find((d) => d.id === disciplineId)?.title) || '';

// Opções do filtro: só as UCs que aparecem na lista, na ordem do cadastro; "Sem UC" no fim se houver.
export const disciplineFilterOptions = (
  items: { disciplineId?: string }[],
  disciplines: SimulationInfo[]
): { id: string; label: string }[] => {
  const present = new Set(items.map((i) => i.disciplineId || NO_DISCIPLINE));
  const known = disciplines.filter((d) => present.has(d.id)).map((d) => ({ id: d.id, label: d.title }));
  const unknown = [...present].filter((id) => id && !disciplines.some((d) => d.id === id)).map((id) => ({ id, label: id }));
  return [...known, ...unknown, ...(present.has(NO_DISCIPLINE) ? [{ id: NO_DISCIPLINE, label: 'Sem UC' }] : [])];
};

export const matchesDiscipline = (item: { disciplineId?: string }, filter: string | null) =>
  filter === null || (item.disciplineId || NO_DISCIPLINE) === filter;

// Agrupa mantendo a ordem das opções do filtro.
export const groupByDiscipline = <T extends { disciplineId?: string }>(items: T[], disciplines: SimulationInfo[]) =>
  disciplineFilterOptions(items, disciplines).map((option) => ({
    ...option,
    items: items.filter((i) => (i.disciplineId || NO_DISCIPLINE) === option.id),
  }));
