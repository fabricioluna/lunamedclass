import { describe, expect, it, vi } from 'vitest';
import { COMPARISON_STUDENT_SCRIPT, averageMs, runComparison, type SimCaller } from './simComparison';

const models = { patient: 'claude-haiku-5-5', preceptor: 'claude-opus-5-5' };
const usage = { input: 1000, cacheRead: 0, output: 100 };

describe('runComparison', () => {
  it('manda o histórico inteiro a cada fala e termina com o feedback', async () => {
    const seen: number[] = [];
    const call: SimCaller = vi.fn(async (action, history) => {
      if (action === 'patient') {
        seen.push(history.length);
        expect(history[history.length - 1].role).toBe('student');
        return { text: `resposta ${history.length}`, usage, ms: 1000 };
      }
      return { text: 'bom trabalho', usage, ms: 5000 };
    });

    const result = await runComparison(models, call);

    const n = COMPARISON_STUDENT_SCRIPT.length;
    expect(seen).toEqual(Array.from({ length: n }, (_, i) => 2 * i + 1));
    expect(result.turns).toHaveLength(n);
    expect(result.feedback).toBe('bom trabalho');
    expect(result.feedbackMs).toBe(5000);
    expect(result.patientUsage.input).toBe(1000 * n);
    expect(result.costUsd).toBeGreaterThan(0);
    expect(result.error).toBeUndefined();
  });

  it('erro no meio devolve o parcial com a mensagem', async () => {
    let calls = 0;
    const call: SimCaller = async () => {
      calls += 1;
      if (calls === 3) throw new Error('Chave da Anthropic não configurada');
      return { text: 'ok', usage, ms: 500 };
    };
    const progress = vi.fn();

    const result = await runComparison(models, call, progress);

    expect(result.turns).toHaveLength(2);
    expect(result.feedback).toBe('');
    expect(result.error).toContain('Anthropic');
    expect(progress).toHaveBeenCalledTimes(2);
  });
});

describe('averageMs', () => {
  it('média arredondada, 0 sem falas', () => {
    expect(averageMs([])).toBe(0);
    expect(averageMs([{ student: '', patient: '', ms: 1000 }, { student: '', patient: '', ms: 2001 }])).toBe(1501);
  });
});
