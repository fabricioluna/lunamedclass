import { describe, expect, it } from 'vitest';
import {
  applyFreeFeedback, applyFreeHelp, applyFreeTurn, budgetState, BUDGET_END_NOTE, closeForFeedback, FEEDBACK_RESERVE_BRL, FREE_BUDGET_BRL, freeSessionResult,
  countHelpNotes, helpCount, helpRequest, isHelpEvent, newFreeSession, pendingRequest,
} from './freeSim';
import { USD_TO_BRL } from './aiModels';
import { PATIENT_SILENT } from './simComparison';

const models = { patient: 'claude-haiku-5-5', preceptor: 'claude-sonnet-5-5', feedback: 'claude-opus-5-5' };
const usage = { input: 1000, cacheRead: 0, output: 100 };
const ok = { text: '', usage, ms: 800 };

describe('atendimento livre', () => {
  it('exame pedido entra como [Sistema] antes da próxima fala e só nela', () => {
    let s = { ...newFreeSession(), pendingEvents: ['ECG: supra em DII, DIII e aVF'] };
    expect(pendingRequest(s, 'É um infarto').notes).toEqual([{ turn: 0, kind: 'event', text: 'ECG: supra em DII, DIII e aVF' }]);
    s = applyFreeTurn(s, 'É um infarto', { text: 'Meu Deus', usage, ms: 900 }, ok);
    expect(s.turns[0].event).toBe('ECG: supra em DII, DIII e aVF');
    expect(s.pendingEvents).toEqual([]);
    s = applyFreeTurn(s, 'Alergia?', { text: 'Não', usage, ms: 900 }, ok);
    expect(s.turns[1].event).toBeUndefined();
    expect(s.history.map((t) => t.role)).toEqual(['student', 'patient', 'student', 'patient']);
  });

  it('com intervenção, a resposta do paciente é descartada e vira silêncio no histórico', () => {
    const s = applyFreeTurn(newFreeSession(), 'Vou dar isordil', { text: 'Pode fazer, doutor', usage, ms: 900 }, { text: 'Pare: e a PA?', usage, ms: 700 });
    expect(s.history[1].text).toBe(PATIENT_SILENT);
    expect(s.turns[0]).toMatchObject({ patient: '', patientHidden: true, discardedPatient: 'Pode fazer, doutor', intervention: 'Pare: e a PA?' });
    expect(s.notes).toEqual([{ turn: 0, kind: 'preceptor', text: 'Pare: e a PA?' }]);
  });

  it('soma o custo de paciente, preceptor e feedback', () => {
    let s = applyFreeTurn(newFreeSession(), 'Bom dia', { text: 'Bom dia', usage, ms: 900 }, ok);
    s = applyFreeFeedback(s, { text: 'Bom trabalho', usage, ms: 9000 });
    const r = freeSessionResult(s, models);
    expect(r.feedback).toBe('Bom trabalho');
    expect(r.costUsd).toBeGreaterThan(0);
    expect(r.turns).toHaveLength(1);
  });
});

describe('pedir ajuda ao preceptor', () => {
  const reply = { text: ' Pergunte sobre os remédios. ', usage: { input: 100, cacheRead: 0, output: 20 }, ms: 500 };

  it('vira evento pendente, conta como ajuda e soma o custo no preceptor', () => {
    const s = applyFreeHelp(newFreeSession(), reply);
    expect(s.pendingEvents).toEqual(['Ajuda do preceptor (pedida pelo aluno): Pergunte sobre os remédios.']);
    expect(isHelpEvent(s.pendingEvents[0])).toBe(true);
    expect(helpCount(s)).toBe(1);
    expect(s.preceptorUsage.output).toBe(20);
  });

  it('manda os eventos pendentes no turno seguinte, sem fala nova', () => {
    const s = { ...newFreeSession(), pendingEvents: ['ECG: ok'] };
    expect(helpRequest(s)).toEqual({ history: [], notes: [{ turn: 0, kind: 'event', text: 'ECG: ok' }] });
  });
});

describe('teto de custo por atendimento', () => {
  it('avisa perto do limite e encerra guardando a reserva do feedback', () => {
    const brl = (v: number) => v / USD_TO_BRL;
    expect(budgetState(brl(0.3))).toBe('ok');
    expect(budgetState(brl(0.55))).toBe('perto');
    expect(budgetState(brl(FREE_BUDGET_BRL - FEEDBACK_RESERVE_BRL))).toBe('esgotado');
  });

  it('ao encerrar, leva exames pendentes e o aviso do teto para o feedback', () => {
    const s = { ...newFreeSession(), turns: [{} as never, {} as never], pendingEvents: ['ECG: normal'] };
    const closed = closeForFeedback(s, true);
    expect(closed.pendingEvents).toEqual([]);
    expect(closed.notes.map((n) => n.text)).toEqual(['ECG: normal', BUDGET_END_NOTE]);
    expect(closed.notes.every((n) => n.turn === 2 && n.kind === 'event')).toBe(true);
    expect(closeForFeedback(s, false).notes).toHaveLength(1);
  });
});

describe('contador de ajudas (erro relatado em 2026-12-16)', () => {
  const reply = (text: string) => ({ text, usage, ms: 0 });
  it('não zera depois de uma fala nem ao encerrar com ajuda pendente', () => {
    let s = applyFreeTurn(newFreeSession(), 'oi', reply('olá'), reply(''));
    s = applyFreeHelp(s, reply('dica 1'));
    expect(helpCount(s)).toBe(1);
    const closed = closeForFeedback(s, false);
    expect(helpCount(closed)).toBe(1);
    s = applyFreeTurn(s, 'próxima', reply('ok'), reply(''));
    expect(helpCount(s)).toBe(1);
    s = applyFreeHelp(applyFreeHelp(s, reply('dica 2')), reply('dica 3'));
    expect(helpCount(s)).toBe(3);
    expect(helpCount(closeForFeedback(s, true))).toBe(3);
  });
  it('o servidor conta as ajudas pelas anotações', () => {
    let s = applyFreeHelp(newFreeSession(), reply('dica'));
    s = applyFreeTurn(s, 'oi', reply('olá'), reply(''));
    expect(countHelpNotes(s.notes)).toBe(1);
    expect(countHelpNotes(helpRequest(applyFreeHelp(s, reply('dica 2'))).notes)).toBe(2);
  });
});
