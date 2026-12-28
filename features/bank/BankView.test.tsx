import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { BankQuestion } from '../../types';
import { DEFAULT_SUBAREAS } from '../../utils/classification';
import { emptyBankProgress, emptyBankQuestion, type BankIndexEntry } from '../../utils/questionBank';
import BankView from './BankView';

const state = vi.hoisted(() => ({ vip: true, entries: [] as unknown[], questions: [] as unknown[] }));
const bank = vi.hoisted(() => ({
  fetchBankIndex: vi.fn(async () => state.entries), fetchBankProgress: vi.fn(), fetchBankQuestions: vi.fn(),
  saveBankAnswers: vi.fn(async () => {}), setBankMark: vi.fn(async () => {}), resetBankProgress: vi.fn(async () => {}),
}));
const saveQuizResult = vi.hoisted(() => vi.fn(async (_result: object) => {}));

vi.mock('../../services/bankService', () => bank);
vi.mock('../../services/resultsService', () => ({ saveQuizResult }));
vi.mock('../../services/reportsService', () => ({ sendReport: vi.fn(), DuplicateReportError: class extends Error {} }));
vi.mock('../../contexts/AuthContext', () => ({ useAuth: () => ({ currentUser: { uid: 'u1', email: 'a@b.c' }, isVip: state.vip, isAdmin: false }) }));
vi.mock('../../contexts/DataContext', () => ({ useData: () => ({ subareasConhecimento: DEFAULT_SUBAREAS }) }));

const question = (id: string, extra: Partial<BankQuestion> = {}): BankQuestion => ({
  ...emptyBankQuestion(id, 0), status: 'published', areaId: 'go', subareaId: 'go-parto', theme: 'Parto', q: `Enunciado ${id}`,
  options: ['certa', 'errada 1', 'errada 2', 'errada 3'], answer: 0, explanation: 'Porque é a certa.', optionNotes: ['', 'nota 1', 'nota 2', 'nota 3'],
  references: [{ text: 'Ministério da Saúde', year: 2025 }], ...extra,
});

const fill = (questions: BankQuestion[]) => {
  state.questions = questions;
  state.entries = questions.map(({ id, version, areaId, subareaId, type, difficulty, theme }): BankIndexEntry => ({ id, version, areaId, subareaId, type, difficulty, theme }));
  bank.fetchBankQuestions.mockImplementation(async (ids: string[]) => ids.map((id) => questions.find((q) => q.id === id)!).filter(Boolean));
};
const show = () => render(<MemoryRouter><BankView /></MemoryRouter>);
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  window.scrollTo = () => {};
  localStorage.clear();
  vi.clearAllMocks();
  state.vip = true;
  bank.fetchBankProgress.mockResolvedValue(emptyBankProgress());
  fill([question('a'), question('b')]);
});

describe('banco de questões VIP', () => {
  it('quem não é VIP não abre nem lê o banco', () => {
    state.vip = false;
    show();
    expect(screen.getByText('Exclusivo VIP')).toBeInTheDocument();
    expect(bank.fetchBankIndex).not.toHaveBeenCalled();
  });

  it('avisa quando ainda não há questões', async () => {
    fill([]);
    show();
    expect(await screen.findByText('As primeiras questões estão em revisão.')).toBeInTheDocument();
  });

  it('treino: corrige na hora, guarda a confiança e grava um resultado só', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Começar' }));
    await screen.findByText(/Questão 1 de 2/);
    expect(screen.queryByText('Porque é a certa.')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: /errada 1/ }));
    click('Chutei');
    expect(screen.getByText('Você errou.')).toBeInTheDocument();
    expect(screen.getByText('nota 1')).toBeInTheDocument();
    const [, saved] = bank.saveBankAnswers.mock.calls[0] as unknown as [string, Record<string, unknown>];
    expect(Object.values(saved)).toEqual([{ version: 1, seen: 1, correct: 0, lastCorrect: false, confidence: 'guess' }]);

    click('Próxima');
    fireEvent.click(screen.getByRole('radio', { name: /certa/ }));
    click('Tenho certeza');
    click('Terminar treino');
    expect(await screen.findByText('50% de acertos')).toBeInTheDocument();
    expect(saveQuizResult).toHaveBeenCalledTimes(1);
    expect(saveQuizResult.mock.calls[0][0]).toMatchObject({ type: 'banco', score: 1, total: 2, userId: 'u1' });
    expect(localStorage.getItem('bank_session_u1')).toBeNull();
  });

  it('simulado: não mostra a correção antes de entregar e a em branco conta como erro', async () => {
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Fazer simulado' }));
    await screen.findByText(/Questão 1 de 2/);
    fireEvent.click(screen.getByRole('radio', { name: /errada 2/ }));
    fireEvent.click(screen.getByRole('radio', { name: /certa/ }));
    expect(screen.queryByText('Porque é a certa.')).not.toBeInTheDocument();
    expect(bank.saveBankAnswers).not.toHaveBeenCalled();

    click('Próxima');
    click('Entregar simulado');
    expect(screen.getByRole('alert')).toHaveTextContent('Faltam 1');
    click('Terminar mesmo assim');
    expect(await screen.findByText('50% de acertos')).toBeInTheDocument();
    expect(bank.saveBankAnswers).toHaveBeenCalledTimes(1);
    expect(saveQuizResult.mock.calls[0][0]).toMatchObject({ score: 1, total: 2 });
  });

  it('sair no meio guarda o treino, e uma questão corrigida perde a resposta antiga', async () => {
    fill([question('a')]);
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Começar' }));
    await screen.findByText(/Questão 1 de 1/);
    fireEvent.click(screen.getByRole('radio', { name: /certa/ }));
    click('Estou em dúvida');
    click(/Sair e continuar depois/);
    expect(await screen.findByText(/1 de 1 respondidas/)).toBeInTheDocument();

    fill([question('a', { version: 2 })]);
    click('Continuar');
    await screen.findByText(/Questão 1 de 1/);
    expect(screen.queryByText('Você acertou.')).not.toBeInTheDocument();
  });

  it('falha ao abrir mostra botão para tentar de novo', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    bank.fetchBankIndex.mockRejectedValueOnce(new Error('rede'));
    show();
    fireEvent.click(await screen.findByRole('button', { name: 'Tentar de novo' }));
    await waitFor(() => expect(within(document.body).getByText('Montar meu treino')).toBeInTheDocument());
  });
});
