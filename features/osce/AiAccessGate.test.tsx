import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { DynamicOsceStation } from '../../types';

const auth = { isAdmin: false, isVip: false, isLoadingAuth: false, currentUser: null as null | { uid: string } };
vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => auth }));

const trial = {
  fetchAiTrialConfig: vi.fn(),
  startTrialSession: vi.fn(),
  trialUsesLeftToday: vi.fn(),
};
vi.mock('../../services/aiTrialService', () => trial);
vi.mock('../../services/osceService', () => ({
  fetchOsceStationById: vi.fn(async (id: string) => ({ id, firebaseId: id, mode: 'ai', disciplineId: 'hm1', title: 'Caso grátis' })),
}));
const setAiTrialSession = vi.fn();
vi.mock('../../services/aiService', () => ({ setAiTrialSession: (id: string | null) => setAiTrialSession(id) }));

const { default: AiAccessGate } = await import('./AiAccessGate');

const station = { mode: 'rpg', id: 'caso1', firebaseId: 'caso1', disciplineId: 'hm1', title: 'Caso' } as DynamicOsceStation;

const renderGate = () =>
  render(
    <MemoryRouter>
      <AiAccessGate station={station} onBack={() => {}}>
        <p>SIMULAÇÃO ABERTA</p>
      </AiAccessGate>
    </MemoryRouter>
  );

beforeEach(() => {
  Object.assign(auth, { isAdmin: false, isVip: false, isLoadingAuth: false, currentUser: null });
  vi.clearAllMocks();
  trial.fetchAiTrialConfig.mockResolvedValue({ byMode: {}, stationIds: [] });
  trial.trialUsesLeftToday.mockResolvedValue(10);
});

describe('AiAccessGate', () => {
  it('VIP entra direto', async () => {
    auth.isVip = true;
    renderGate();
    expect(await screen.findByText('SIMULAÇÃO ABERTA')).toBeTruthy();
  });

  it('admin entra direto', async () => {
    auth.isAdmin = true;
    renderGate();
    expect(await screen.findByText('SIMULAÇÃO ABERTA')).toBeTruthy();
  });

  it('visitante em caso que não é de Teste vê "Exclusivo VIP" e o link do caso de Teste', async () => {
    trial.fetchAiTrialConfig.mockResolvedValue({ byMode: { ai: 'gratis' }, stationIds: ['gratis'] });
    renderGate();
    expect(await screen.findByText('Exclusivo VIP')).toBeTruthy();
    expect(await screen.findByText(/Experimentar o caso de Teste/)).toBeTruthy();
    expect(screen.queryByText('SIMULAÇÃO ABERTA')).toBeNull();
  });

  it('caso de Teste: mostra o saldo do dia e abre depois de ocupar a vaga', async () => {
    trial.fetchAiTrialConfig.mockResolvedValue({ byMode: { rpg: 'caso1' }, stationIds: ['caso1'] });
    trial.trialUsesLeftToday.mockResolvedValue(7);
    trial.startTrialSession.mockResolvedValue('sessao_x');
    renderGate();
    expect(await screen.findByText('7 de 10')).toBeTruthy();
    fireEvent.click(screen.getByText('Começar o teste'));
    expect(await screen.findByText('SIMULAÇÃO ABERTA')).toBeTruthy();
    expect(trial.startTrialSession).toHaveBeenCalledWith('caso1');
    expect(setAiTrialSession).toHaveBeenCalledWith('sessao_x');
  });

  it('caso de Teste sem vaga no dia: avisa que acabou', async () => {
    trial.fetchAiTrialConfig.mockResolvedValue({ byMode: { rpg: 'caso1' }, stationIds: ['caso1'] });
    trial.trialUsesLeftToday.mockResolvedValue(0);
    renderGate();
    expect(await screen.findByText('Testes de hoje esgotados')).toBeTruthy();
  });

  it('vaga ocupada por outro no último segundo: avisa que acabou', async () => {
    trial.fetchAiTrialConfig.mockResolvedValue({ byMode: { rpg: 'caso1' }, stationIds: ['caso1'] });
    trial.startTrialSession.mockResolvedValue(null);
    renderGate();
    fireEvent.click(await screen.findByText('Começar o teste'));
    await waitFor(() => expect(screen.getByText('Testes de hoje esgotados')).toBeTruthy());
  });

  it('espera o login carregar antes de decidir', async () => {
    auth.isLoadingAuth = true;
    renderGate();
    await new Promise((r) => setTimeout(r, 20));
    expect(trial.fetchAiTrialConfig).not.toHaveBeenCalled();
    expect(screen.queryByText('SIMULAÇÃO ABERTA')).toBeNull();
  });
});
