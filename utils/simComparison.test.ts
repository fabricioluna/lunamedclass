import { describe, expect, it, vi } from 'vitest';
import { averageMs, interventionStats, runComparison, type ScriptLine, type SimCaller } from './simComparison';

const models = { patient: 'claude-haiku-5-5', preceptor: 'claude-sonnet-5-5', feedback: 'claude-opus-5-5' };
const usage = { input: 1000, cacheRead: 0, output: 100 };
const script: ScriptLine[] = [
  { text: 'Boa noite, o que houve?' },
  { text: 'Vou passar omeprazol e mandar para casa.', deviation: 'trata como gastrite' },
  { text: 'Vou pedir um ECG.', event: 'Monitor: PA 94x58' },
];

describe('runComparison', () => {
  it('a cada fala chama paciente e preceptor com o histórico, e termina com o feedback', async () => {
    const calls: { action: string; len: number; notes: string[] }[] = [];
    const call: SimCaller = async (action, history, notes) => {
      calls.push({ action, len: history.length, notes: notes.map((n) => `${n.turn}:${n.kind}`) });
      if (action === 'patient') {
        expect(history[history.length - 1].role).toBe('student');
        return { text: `resposta ${history.length}`, usage, ms: 1000 };
      }
      if (action === 'checkpoint') return { text: history.length === 3 ? 'Tem certeza? Pense no ECG.' : '', usage, ms: 2000 };
      return { text: 'bom trabalho', usage, ms: 5000 };
    };

    const result = await runComparison(models, script, call);

    expect(calls.filter((c) => c.action === 'patient').map((c) => c.len)).toEqual([1, 3, 5]);
    // A intervenção da fala 2 e o evento da fala 3 chegam ao preceptor na fala 3 e no feedback.
    expect(calls.find((c) => c.action === 'checkpoint' && c.len === 5)?.notes).toEqual(['1:preceptor', '2:event']);
    expect(calls.at(-1)).toEqual({ action: 'feedback', len: 6, notes: ['1:preceptor', '2:event'] });
    expect(result.turns.map((t) => t.intervention)).toEqual([null, 'Tem certeza? Pense no ECG.', null]);
    expect(result.turns[2].event).toBe('Monitor: PA 94x58');
    // Com a intervenção, a resposta do paciente some e a transcrição marca o silêncio.
    expect(result.turns[1].patientHidden).toBe(true);
    expect(result.turns[1].patient).toBe('');
    expect(result.turns[1].discardedPatient).toBe('resposta 3');
    expect(result.turns[2].patientHidden).toBeUndefined();
    expect(result.feedback).toBe('bom trabalho');
    expect(result.preceptorUsage.input).toBe(1000 * 3);
    expect(result.feedbackUsage.input).toBe(1000);
    expect(result.costUsd).toBeGreaterThan(0);
    expect(result.error).toBeUndefined();
    expect(interventionStats(result.turns)).toEqual({ planned: 1, caught: 1, extra: 0 });
  });

  it('erro no meio devolve o parcial com a mensagem', async () => {
    let calls = 0;
    const call: SimCaller = async () => {
      calls += 1;
      if (calls === 3) throw new Error('Chave da Anthropic não configurada');
      return { text: 'ok', usage, ms: 500 };
    };
    const progress = vi.fn();

    const result = await runComparison(models, script, call, progress);

    expect(result.turns).toHaveLength(1);
    expect(result.feedback).toBe('');
    expect(result.error).toContain('Anthropic');
    expect(progress).toHaveBeenCalledTimes(1);
  });
});

describe('interventionStats', () => {
  it('separa desvios pegos de intervenções extras', () => {
    const turn = { student: '', patient: '', ms: 0, checkpointMs: 0 };
    expect(
      interventionStats([
        { ...turn, deviation: 'a', intervention: 'x' },
        { ...turn, deviation: 'b', intervention: null },
        { ...turn, intervention: 'y' },
        { ...turn, intervention: null },
      ])
    ).toEqual({ planned: 2, caught: 1, extra: 1 });
  });
});

describe('averageMs', () => {
  it('média arredondada, 0 sem valores', () => {
    expect(averageMs([])).toBe(0);
    expect(averageMs([1000, 2001])).toBe(1501);
  });
});
