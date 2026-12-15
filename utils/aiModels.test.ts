import { describe, expect, it } from 'vitest';
import {
  AI_MODELS, COMPARISON_COMBOS, DEFAULT_AI_MODELS, addUsage, estimateCostUsd, findAiModel, parseAiModelsConfig,
} from './aiModels';

describe('parseAiModelsConfig', () => {
  it('usa Haiku + Sonnet + Opus quando não há nada salvo', () => {
    expect(parseAiModelsConfig(null)).toEqual({ patient: 'claude-haiku-5-5', preceptor: 'claude-sonnet-5-5', feedback: 'claude-opus-5-5' });
    expect(DEFAULT_AI_MODELS).toEqual(parseAiModelsConfig(undefined));
  });

  it('mantém o que foi salvo quando está na lista', () => {
    expect(parseAiModelsConfig({ patient: 'gemini-3.5-flash-lite', preceptor: 'gemini-3.8-flash', feedback: 'claude-opus-5-5' })).toEqual({
      patient: 'gemini-3.5-flash-lite',
      preceptor: 'gemini-3.8-flash',
      feedback: 'claude-opus-5-5',
    });
  });

  it('troca pelo padrão um id fora da lista, sem afetar o outro papel', () => {
    // Config salva antes de existir o papel feedback cai no padrão só nesse papel.
    expect(parseAiModelsConfig({ patient: 'gpt-qualquer', preceptor: 'claude-opus-5-5' })).toEqual({
      patient: 'claude-haiku-5-5',
      preceptor: 'claude-opus-5-5',
      feedback: 'claude-opus-5-5',
    });
    expect(parseAiModelsConfig({ patient: 42 }).patient).toBe('claude-haiku-5-5');
  });
});

describe('combinações de comparação', () => {
  it('são as 3 pedidas e só usam modelos da lista', () => {
    expect(COMPARISON_COMBOS.map((c) => [c.patient, c.preceptor, c.feedback])).toEqual([
      ['claude-haiku-5-5', 'claude-sonnet-5-5', 'claude-opus-5-5'],
      ['claude-haiku-5-5', 'claude-sonnet-5-5', 'claude-sonnet-5-5'],
      ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3.8-flash'],
    ]);
    for (const c of COMPARISON_COMBOS) {
      expect(findAiModel(c.patient)).toBeDefined();
      expect(findAiModel(c.preceptor)).toBeDefined();
      expect(findAiModel(c.feedback)).toBeDefined();
    }
  });

  it('põem o modelo mais barato no paciente', () => {
    for (const c of COMPARISON_COMBOS) {
      expect(findAiModel(c.patient)!.priceOut).toBeLessThan(findAiModel(c.preceptor)!.priceOut);
    }
  });
});

describe('estimateCostUsd', () => {
  it('soma entrada, cache e saída pelo preço do modelo', () => {
    // Opus: 4 / 0,20 / 20 US$ por milhão
    expect(estimateCostUsd('claude-opus-5-5', { input: 1_000_000, cacheRead: 1_000_000, output: 1_000_000 })).toBeCloseTo(24.2);
    expect(estimateCostUsd('claude-haiku-5-5', { input: 120_000, cacheRead: 200_000, output: 6_000 })).toBeCloseTo(0.017);
  });

  it('modelo desconhecido custa 0 em vez de quebrar a tela', () => {
    expect(estimateCostUsd('nao-existe', { input: 10, cacheRead: 0, output: 10 })).toBe(0);
  });

  it('addUsage soma campo a campo', () => {
    expect(addUsage({ input: 1, cacheRead: 2, output: 3 }, { input: 10, cacheRead: 20, output: 30 })).toEqual({ input: 11, cacheRead: 22, output: 33 });
  });

  it('ids são únicos', () => {
    expect(new Set(AI_MODELS.map((m) => m.id)).size).toBe(AI_MODELS.length);
  });
});
