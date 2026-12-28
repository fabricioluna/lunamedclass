import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { SimulationInfo } from '../../types';
import OsceExamView from './OsceExamView';

const stations = ['a', 'b', 'c'].map((id) => ({
  mode: 'clinical', id, firebaseId: id, disciplineId: 'hm1', unit: 'N1', theme: id, title: `Estação ${id}`, scenario: 's', task: 't', checklist: [],
  steps: [{ action: `passo 1${id}` }, { action: `passo 2${id}` }], distractors: [],
}));
vi.mock('../../services/osceService', () => ({ fetchOsceStationsOnce: async () => [...stations, { ...stations[0], id: 'x', unit: 'N2' }, { ...stations[0], id: 'g', mode: 'guided' }] }));
vi.mock('../../services/reportsService', () => ({ sendReport: vi.fn(), DuplicateReportError: class extends Error {} }));
vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ currentUser: { uid: 'u' } }) }));

const discipline = { id: 'hm1', title: 'HM1', category: 'HABMED' } as SimulationInfo;

beforeEach(() => { window.scrollTo = () => {}; });

describe('modo prova do OSCE', () => {
  it('passa pelas estações sem corrigir no meio, entrega no fim do tempo e grava uma nota só', async () => {
    const onSaveResult = vi.fn();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(<OsceExamView discipline={discipline} unit="N1" onBack={() => {}} onSaveResult={onSaveResult} />);
    fireEvent.click(await screen.findByRole('button', { name: /Começar com 3 estações/ }));

    for (const n of [1, 2]) {
      expect(screen.getByText(`Estação ${n} de 3`)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /^passo 1/ }));
      fireEvent.click(screen.getByRole('button', { name: /^passo 2/ }));
      fireEvent.click(screen.getByRole('button', { name: /Concluir estação/ }));
      expect(screen.queryByText(/Gabarito Oficial/)).not.toBeInTheDocument();
    }
    expect(onSaveResult).not.toHaveBeenCalled();

    // Última: em branco até o tempo acabar.
    act(() => { vi.advanceTimersByTime(5 * 60 * 1000 + 2000); });
    vi.useRealTimers();
    expect(await screen.findByText('Resultado da prova')).toBeInTheDocument();
    expect(screen.getByText('6,7')).toBeInTheDocument();
    expect(onSaveResult).toHaveBeenCalledTimes(1);
    expect(onSaveResult.mock.calls[0][0]).toBe(6.7);
    expect(onSaveResult.mock.calls[0][2]).toBe(3);
  });
});
