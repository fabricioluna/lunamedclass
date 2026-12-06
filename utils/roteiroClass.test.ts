import { describe, expect, it } from 'vitest';
import type { SimulationInfo } from '../types';
import { changePeriod, disciplineFilterOptions, disciplineLabel, disciplinesOfPeriod, groupByDiscipline, matchesDiscipline } from './roteiroClass';

const d = (id: string, periodId: string, extra: Partial<SimulationInfo> = {}) =>
  ({ id, periodId, title: id.toUpperCase(), isHidden: false, ...extra }) as SimulationInfo;
const disciplines = [d('uc8', 'p4'), d('uc9', 'p5'), d('hm5', 'p5'), d('oculta', 'p5', { isHidden: true })];

describe('período e UC do roteiro', () => {
  it('UCs do período, sem as ocultas', () => {
    expect(disciplinesOfPeriod(disciplines, 'p5').map((x) => x.id)).toEqual(['uc9', 'hm5']);
  });

  it('trocar de período mantém a UC só se ela for do período novo', () => {
    expect(changePeriod({ periodId: 'p5', disciplineId: 'uc9' }, 'p4', disciplines)).toEqual({ periodId: 'p4', disciplineId: '' });
    expect(changePeriod({ periodId: '', disciplineId: 'uc9' }, 'p5', disciplines)).toEqual({ periodId: 'p5', disciplineId: 'uc9' });
  });

  it('nome da UC; vazio quando não informada ou desconhecida', () => {
    expect(disciplineLabel(disciplines, 'uc9')).toBe('UC9');
    expect(disciplineLabel(disciplines, '')).toBe('');
    expect(disciplineLabel(disciplines, 'x')).toBe('');
  });

  it('filtro só com as UCs presentes, na ordem do cadastro, "Sem UC" no fim', () => {
    const items = [{ disciplineId: 'uc9' }, {}, { disciplineId: 'uc8' }, { disciplineId: 'apagada' }];
    expect(disciplineFilterOptions(items, disciplines)).toEqual([
      { id: 'uc8', label: 'UC8' }, { id: 'uc9', label: 'UC9' }, { id: 'apagada', label: 'apagada' }, { id: '', label: 'Sem UC' },
    ]);
  });

  it('filtrar e agrupar', () => {
    const items = [{ t: 'a', disciplineId: 'uc9' }, { t: 'b' }, { t: 'c', disciplineId: 'uc9' }];
    expect(items.filter((i) => matchesDiscipline(i, ''))).toEqual([{ t: 'b' }]);
    expect(items.filter((i) => matchesDiscipline(i, null))).toHaveLength(3);
    expect(groupByDiscipline(items, disciplines).map((g) => [g.label, g.items.map((i) => i.t)])).toEqual([['UC9', ['a', 'c']], ['Sem UC', ['b']]]);
  });
});
