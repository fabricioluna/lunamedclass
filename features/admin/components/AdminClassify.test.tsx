import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import AdminClassify from './AdminClassify';
import type { Question, SimulationInfo } from '../../../types';
import { DEFAULT_SUBAREAS } from '../../../utils/classification';

const suggest = vi.hoisted(() => vi.fn());
const save = vi.hoisted(() => vi.fn());
vi.mock('../../../services/classificationService', () => ({ suggestClassification: suggest }));
vi.mock('../../../services/questionsService', () => ({ saveClassifications: save }));

const question = (id: string, extra: Partial<Question> = {}): Question => ({
  id, firebaseId: id, disciplineId: 'ucvii', theme: 'Tema', q: `Pergunta ${id}`, options: ['a', 'b', 'c', 'd'], answer: 0,
  explanation: '', tag: 'Teórica', isPractical: false, ...extra,
});
const disciplines = [{ id: 'ucvii', title: 'UCVII' }] as SimulationInfo[];
const subareas = [...DEFAULT_SUBAREAS];
const renderIt = (questions: Question[]) => render(<AdminClassify questions={questions} disciplines={disciplines} subareas={subareas} />);
const pickDiscipline = () => fireEvent.change(screen.getByLabelText('Disciplina para classificar'), { target: { value: 'ucvii' } });

beforeEach(() => {
  localStorage.clear();
  suggest.mockReset();
  save.mockReset().mockResolvedValue(undefined);
});

describe('AdminClassify', () => {
  it('sugere em lotes de 25, só o que falta, e não grava nada sozinho', async () => {
    suggest.mockImplementation(async (batch: Question[]) => ({ suggestions: batch.map(() => ({ subareaId: 'go-parto', sure: true })), costUsd: 0.01 }));
    renderIt([
      question('ok', { subareaConhecimentoId: 'go-parto', areaConhecimentoId: 'go' }),
      ...Array.from({ length: 30 }, (_, i) => question(`q${i}`)),
    ]);
    expect(screen.getByText(/1 de 31 questões classificadas/)).toBeInTheDocument();
    pickDiscipline();
    fireEvent.click(screen.getByRole('button', { name: /Pedir sugestões à IA \(30\)/ }));
    await screen.findByRole('button', { name: 'Gravar estas 30' });
    expect(suggest.mock.calls.map(([batch]) => batch.length)).toEqual([25, 5]);
    expect(save).not.toHaveBeenCalled();
  });

  it('grava a correção do admin e pula a que ficou sem classificação', async () => {
    suggest.mockResolvedValue({ suggestions: ['go-parto', 'go-parto', 'go-parto'].map((subareaId) => ({ subareaId, sure: true })), costUsd: 0 });
    renderIt([question('a'), question('b'), question('c')]);
    pickDiscipline();
    fireEvent.click(screen.getByRole('button', { name: /Pedir sugestões/ }));
    await screen.findByRole('button', { name: 'Gravar estas 3' });
    const rows = screen.getAllByLabelText('Subárea da questão');
    fireEvent.change(rows[0], { target: { value: 'basico-anatomia' } });
    fireEvent.change(rows[1], { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Gravar estas 2' }));
    await waitFor(() => expect(save).toHaveBeenCalledWith([
      { firebaseId: 'a', areaConhecimentoId: 'basico', subareaConhecimentoId: 'basico-anatomia' },
      { firebaseId: 'c', areaConhecimentoId: 'go', subareaConhecimentoId: 'go-parto' },
    ]));
    expect(await screen.findByText('2 questões classificadas.')).toBeInTheDocument();
  });

  it('se a IA falhar no meio, mantém o que já veio, até depois de sair da tela', async () => {
    suggest
      .mockImplementationOnce(async (batch: Question[]) => ({ suggestions: batch.map(() => ({ subareaId: 'go-parto', sure: false })), costUsd: 0 }))
      .mockRejectedValueOnce(new Error('A IA não respondeu agora.'));
    const questions = Array.from({ length: 30 }, (_, i) => question(`q${i}`));
    const view = renderIt(questions);
    pickDiscipline();
    fireEvent.click(screen.getByRole('button', { name: /Pedir sugestões/ }));
    expect(await screen.findByText(/A IA não respondeu agora/)).toBeInTheDocument();
    view.unmount();
    renderIt(questions);
    pickDiscipline();
    expect(screen.getByText(/A IA ficou em dúvida/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Pedir sugestões à IA \(5\)/ })).toBeInTheDocument();
  });

  it('se a gravação falhar, a conferência continua na tela', async () => {
    suggest.mockResolvedValue({ suggestions: [{ subareaId: 'go-parto', sure: true }], costUsd: 0 });
    save.mockRejectedValue(new Error('offline'));
    renderIt([question('a')]);
    pickDiscipline();
    fireEvent.click(screen.getByRole('button', { name: /Pedir sugestões/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Gravar estas 1' }));
    expect(await screen.findByText(/Nada se perdeu/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Gravar estas 1' })).toBeInTheDocument();
  });
});
