import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import DisciplineView from './DisciplineView';
import { fetchOsceStationsOnce } from '../services/osceService';
import type { DisciplineCategory, SimulationInfo } from '../types';

vi.mock('../services/osceService', () => ({ fetchOsceStationsOnce: vi.fn() }));

const discipline = (category: DisciplineCategory, lockedFeatures?: string[]): SimulationInfo => ({
  id: 'd1', periodId: 'periodo1', title: 'Disciplina', category, description: '', meta: '', icon: '📘',
  status: 'active', themes: [], lockedFeatures,
});

const open = (category: DisciplineCategory, unit?: 'N1' | 'N2', lockedFeatures?: string[]) => {
  const onSelectOption = vi.fn();
  render(<DisciplineView disciplineId="d1" disciplines={[discipline(category, lockedFeatures)]} onSelectOption={onSelectOption} />);
  if (unit) fireEvent.click(screen.getByRole('button', { name: new RegExp(`Unidade ${unit}`) }));
  return onSelectOption;
};
const cards = () => screen.getAllByRole('button').map((b) => b.querySelector('h3')?.textContent);

describe('DisciplineView', () => {
  beforeEach(() => {
    vi.mocked(fetchOsceStationsOnce).mockReset().mockResolvedValue([
      { mode: 'clinical', disciplineId: 'd1', unit: 'N1' },
      { mode: 'guided', disciplineId: 'd1', unit: 'N2' },
    ] as never);
  });

  it('UC tem só simulado teórico e materiais', () => {
    open('UC');
    expect(cards()).toEqual(['Simulado Teórico', 'Central de Materiais']);
    expect(fetchOsceStationsOnce).not.toHaveBeenCalled();
  });

  it.each(['IESC', 'UCCG'] as const)('%s tem só simulado teórico e materiais', (category) => {
    open(category, 'N1');
    expect(cards()).toEqual(['Simulado Teórico', 'Central de Materiais']);
  });

  it('HabMed também tem OSCE, que abre na unidade escolhida', async () => {
    const onSelectOption = open('HABMED', 'N1');
    expect(cards()).toEqual(['Simulado Teórico', 'Simulado OSCE', 'Central de Materiais']);
    await waitFor(() => expect(fetchOsceStationsOnce).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', { name: /Simulado OSCE/ }));
    expect(onSelectOption).toHaveBeenCalledWith('osce', 'N1');
  });

  it('OSCE sem estação estática na unidade fica "em breve" (RPG Guiado não conta)', async () => {
    const onSelectOption = open('HABMED', 'N2');
    await screen.findByText(/Em breve/);
    fireEvent.click(screen.getByRole('button', { name: /Simulado OSCE/ }));
    expect(onSelectOption).not.toHaveBeenCalled();
  });

  it('respeita a trava do admin', () => {
    vi.spyOn(window, 'alert').mockImplementation(() => {});
    const onSelectOption = open('UC', undefined, ['quiz']);
    fireEvent.click(screen.getByRole('button', { name: /Simulado Teórico/ }));
    expect(onSelectOption).not.toHaveBeenCalled();
  });
});
